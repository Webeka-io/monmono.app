import "server-only";
import { isDeepStrictEqual } from "node:util";
import { admin, readData } from "../server";
import {
  goalHistory,
  isRetraction,
  retractUndated,
  type GoalEdit,
  type GoalEvent,
} from "./goals";
import { getPlan, permissions } from "../access";
import type { Data } from "../model";
import type { Account } from "../ai/server";
import type { Json } from "../database.types";
import {
  dateResponse,
  correctionDates,
  type JournalMessage,
  daySchema,
  reconcile,
  clarify,
  review,
  type Day,
} from "./facts";
import { excerptFits } from "../ai/schema";

export async function preferences({ db, userId }: Account) {
  const { data, error } = await db
    .from("paco_preferences")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw Error("journal_preferences");
  return (
    data ?? {
      epoch: 0,
      journal: false,
      written_only: false,
      memory_since: null,
    }
  );
}

export async function apply(
  userId: string,
  action: "forget" | "process" | "edit" | "settings" | "failed",
  input: Json,
) {
  const { data, error } = await admin().rpc("paco_journal", {
    p_user: userId,
    p_action: action,
    p_input: input,
  });
  if (error) throw Error("journal_write");
  return data;
}

export async function readDays(
  { db, userId }: Account,
  {
    before,
    dates,
    limit = 9,
    latestUpdate = false,
  }: {
    before?: string;
    dates?: string[];
    limit?: number;
    latestUpdate?: boolean;
  } = {},
) {
  const q = db
    .from("paco_days")
    .select("date,version,facts")
    .eq("user_id", userId)
    .order(latestUpdate ? "version" : "date", { ascending: false })
    .limit(limit);
  if (before) q.lt("date", before);
  if (dates) q.in("date", dates);
  const { data, error } = await q;
  if (error) throw Error("journal_read");
  return data.map((d) => daySchema.parse(d));
}

function delta(before: Day[], after: Day[]) {
  const put = after.filter(
    (d) =>
      !isDeepStrictEqual(
        d,
        before.find((b) => b.date === d.date),
      ),
  );
  const remove = before
    .filter((d) => !after.some((a) => a.date === d.date))
    .map((d) => d.date);
  const invalidate =
    remove.length > 0 ||
    before.some((day) =>
      day.facts.some(
        (f) =>
          !after
            .find((d) => d.date === day.date)
            ?.facts.some((item) => isDeepStrictEqual(item, f)),
      ),
    );
  // Pure date corrections preserve the gesture and the student’s account.
  // Never reuse a previous proposal for a rewritten observation.
  const moved = put.flatMap((day) =>
    day.facts.flatMap((fact) => {
      if (!fact.replaces || !fact.turn) return [];
      const source = before.find(
        (d) =>
          d.date !== day.date &&
          d.facts.some(
            (f) =>
              f.turn === fact.replaces &&
              f.gesture === fact.gesture &&
              f.result === fact.result &&
              f.help === fact.help &&
              f.context === fact.context &&
              f.feeling === fact.feeling &&
              f.session === fact.session &&
              f.objectiveId === fact.objectiveId,
          ),
      );
      return source ? [fact.replaces] : [];
    }),
  );
  return { put, remove, invalidate, moved };
}

export async function pending({ db, userId }: Account, retry = false) {
  const q = db.from("paco_pending").select("id,attempts").eq("user_id", userId);
  if (retry) q.lt("attempts", 3);
  const { data, error } = await q.order("seq").limit(1).maybeSingle();
  if (error) throw Error("journal_pending");
  return data;
}

// Process only this learner's outstanding IDs, in database insertion order.
// A lost CAS just reloads the next snapshot. No model or detached task.
export async function processJournal(account: Account, current?: string) {
  const { db, userId } = account;
  for (let n = 0; n < 5; n++) {
    const job = await pending(account, true);
    if (!job || job.attempts >= 3) break;
    const { epoch, journal, memory_since } = await preferences(account);
    if (!journal) break;
    const key = { epoch, turn: job.id };
    try {
      const row = await db
        .from("messages")
        .select("id,revision,content,created_at")
        .match({
          user_id: userId,
          conversation_id: userId,
          id: job.id,
          role: "user",
          status: "complete",
        })
        .single();
      if (row.error) throw Error("journal_source");
      const message: JournalMessage = { ...row.data, text: row.data.content };
      if (dateResponse(message.text) || isRetraction(message.text)) {
        const prior = db
          .from("messages")
          .select("id,revision,content,created_at")
          .match({
            user_id: userId,
            conversation_id: userId,
            role: "user",
            status: "complete",
            revision: message.revision,
          })
          .lt("created_at", message.created_at)
          .order("created_at", { ascending: false })
          .limit(1);
        if (memory_since) prior.gt("created_at", memory_since);
        const { data, error } = await prior.maybeSingle();
        if (error) throw Error("journal_previous");
        if (data) message.previous = { ...data, text: data.content };
      }
      let days = await readDays(account, { latestUpdate: true, limit: 16 });
      const named = correctionDates(message).filter(
        (date) => !days.some((d) => d.date === date),
      );
      if (named.length)
        days.push(...(await readDays(account, { dates: named, limit: 16 })));
      const retract = retractUndated(message, days);
      let next = retract ? days : reconcile(days, message);
      // A retrospective account may refer to a day outside the recent window.
      // Load every destination before merging. Never replace an unseen day.
      const dates = next
        .filter((d) => !days.some((prev) => prev.date === d.date))
        .map((d) => d.date);
      if (dates.length) {
        const older = await readDays(account, { dates, limit: 16 });
        if (older.length) {
          days = [...days, ...older];
          next = reconcile(days, message);
        }
      }
      const question = retract ? null : clarify(days, message);
      const change = delta(days, next);
      if (retract) change.invalidate = true;
      for (const day of change.put)
        for (const fact of day.facts) {
          if (fact.turn === job.id && !excerptFits(fact.excerpt, message.text))
            throw Error("journal_quote");
        }
      if (
        (await apply(userId, "process", {
          ...key,
          ...change,
          ...(retract && { retract }),
        })) &&
        job.id === current
      )
        return {
          question,
          changed: !!retract || !!change.put.length || !!change.remove.length,
          removed: change.invalidate,
          day: change.put.find((d) => d.facts.some((f) => f.turn === job.id)),
        };
    } catch {
      await apply(userId, "failed", key);
      break;
    }
  }
  return null;
}

export async function editDay(
  account: Account,
  date: string,
  version: number,
  changes: { date: string; text?: string } | null,
) {
  const { epoch, journal } = await preferences(account);
  if (!journal) return false;
  const before = await readDays(account, {
    dates: changes ? [date, changes.date] : [date],
  });
  if (!before.some((d) => d.date === date && d.version === version))
    return false;
  const after = changes
    ? review(before, date, changes.date, changes.text ?? null, new Date())
    : [];
  return apply(account.userId, "edit", {
    epoch,
    date,
    version,
    ...delta(before, after),
  });
}

// Use owner-scoped reads even though publishing a decision needs the service
// role. Keyset paging keeps historical outcomes beyond PostgREST’s page size.
export async function readGoals(
  account: Account,
  data: Data,
  prefs?: Awaited<ReturnType<typeof preferences>>,
) {
  const { journal, epoch } = prefs ?? (await preferences(account));
  const events: GoalEvent[] = [];
  if (journal && data.profile.ai) {
    for (;;) {
      const first = events.at(-1)?.id ?? 0;
      const { data: page, error } = await account.db
        .from("paco_goal_events")
        .select("*")
        .eq("user_id", account.userId)
        .gt("id", first)
        .order("id")
        .limit(500);
      if (error) throw Error("goals_read");
      events.push(...page);
      if (page.length < 500) break;
    }
  }
  const date = events.find((e) => e.legacy)?.lesson_date;
  const legacy = date
    ? (await readDays(account, { dates: [date] }))[0]
    : undefined;
  return goalHistory(data, events, epoch, legacy);
}

// Keep the detailed legacy lesson history behind its original entitlement.
// Owners still see their current priority and Paco’s journal suggestions.
export async function visibleGoals(
  account: Account,
  data: Data,
  prefs: Awaited<ReturnType<typeof preferences>>,
) {
  const goals = await readGoals(account, data, prefs);
  if (
    !goals.some((g) => !g.turn && !g.active) ||
    permissions(await getPlan(account.userId)).fullHistory
  )
    return goals;
  return goals.filter((g) => g.active || g.turn !== null);
}

export async function editGoal(account: Account, input: GoalEdit) {
  const { userId, db } = account;
  const prefs = await preferences(account);
  if (!prefs.journal || prefs.epoch !== input.version) return false;
  const { data, revision } = await readData(userId, db);
  const record = (await visibleGoals(account, data, prefs)).find(
    (g) => g.id === input.goalId,
  );
  if (
    !record ||
    (input.action === "missed" && (!record.active || record.missed))
  )
    return false;
  const event =
    input.action === "missed"
      ? { target: record.id, outcome: "missed" }
      : {
          target: record.id,
          goalId: record.id,
          goal: input.goal,
          criterion: input.criterion,
          chosen: true,
        };
  const { data: ok, error } = await admin().rpc("paco_goal_action", {
    p_user: userId,
    p_action: "edit",
    p_input: { event, epoch: prefs.epoch, revision },
  });
  if (error) throw Error("goal_write");
  return ok;
}
