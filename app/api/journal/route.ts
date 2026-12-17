import { z } from "zod";
import { authorized, failure, json } from "@/lib/ai/server";
import { readJson, InvalidInput } from "@/lib/ai/request";
import {
  preferences,
  readDays,
  apply,
  editDay,
  editGoal,
  visibleGoals,
  pending,
  processJournal,
} from "@/lib/journal/server";
import { today } from "@/lib/model";
import { readData } from "@/lib/server";
import { goalEditSchema } from "@/lib/journal/goals";

const date = z.iso.date().refine((d) => d >= "0001-01-01" && d <= today());
const request = z.union([
  goalEditSchema,
  z
    .strictObject({
      journal: z.boolean().optional(),
      written_only: z.boolean().optional(),
    })
    .refine((v) => Object.keys(v).length > 0),
  z.strictObject({
    date,
    version: z.int().positive(),
    changes: z
      .strictObject({
        date,
        text: z
          .string()
          .trim()
          .min(1)
          .max(1200)
          .refine((t) => t.split(/\n+/).length <= 12)
          .optional(),
      })
      .nullable(),
  }),
]);
export function GET(req: Request) {
  return authorized(req, async (account) => {
    if (req.headers.get("x-student") !== account.userId)
      return failure("Compte à vérifier.", 403);
    const query = z
      .strictObject({ before: date.optional(), date: date.optional() })
      .safeParse(Object.fromEntries(new URL(req.url).searchParams));
    if (!query.success) throw new InvalidInput();
    const { before, date: target } = query.data;
    const job = await pending(account);
    if (job) await processJournal(account);
    const prefs = await preferences(account);
    const { journal, written_only } = prefs;
    const { data } = await readData(account.userId, account.db);
    const goals = await visibleGoals(account, data, prefs);
    const rows = journal ? await readDays(account, { before }) : [];
    const days = rows.slice(0, 8);
    const cursor = days.at(-1)?.date;
    if (journal && target && !before && !days.some((d) => d.date === target)) {
      days.push(...(await readDays(account, { dates: [target] })));
      days.sort((a, b) => b.date.localeCompare(a.date));
    }
    return json({
      goals,
      days,
      more: rows.length > 8,
      cursor,
      pending: !!job && !!(await pending(account)),
      preferences: { journal, written_only },
    });
  });
}
export function POST(req: Request) {
  return authorized(req, async (account) => {
    if (req.headers.get("x-student") !== account.userId)
      return failure("Compte à vérifier.", 403);
    const parsed = request.safeParse(await readJson(req, 8000));
    if (!parsed.success) throw new InvalidInput();
    const body = parsed.data;
    const ok =
      "action" in body
        ? await editGoal(account, body)
        : "changes" in body
          ? await editDay(account, body.date, body.version, body.changes)
          : await apply(account.userId, "settings", body);
    return ok
      ? json({ ok })
      : failure("Ton suivi a changé. Vérifie la dernière version.", 409);
  });
}
