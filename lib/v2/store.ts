import "server-only";
import { z } from "zod";
import { admin } from "@/lib/server";
import type { Json, Tables } from "@/lib/database.types";

const kind = z.enum(["oral", "programme", "manoeuvre", "examen", "settings"]);
export type PracticeKind = z.infer<typeof kind>;
const id = z.uuid();
const label = z.string().min(1).max(128);
const attributes = z.record(z.string(), z.unknown());

const session = z.strictObject({
  id,
  kind,
  revision: z.int().nonnegative(),
  state: attributes,
  complete: z.boolean(),
});
export type PracticeSession = z.infer<typeof session> & { updatedAt: string };

const attempt = z.strictObject({
  id,
  kind,
  sessionId: id.nullable(),
  itemId: label,
  version: label,
  objectiveId: label.nullable(),
  correct: z.boolean().nullable(),
  assisted: z.boolean(),
  details: attributes,
});
export type PracticeAttempt = z.infer<typeof attempt> & { createdAt: string };

export type Reminder = {
  itemId: string;
  kind: PracticeKind;
  objectiveId: string | null;
  due: string;
  level: number;
};

export type Practice = {
  sessions: PracticeSession[];
  attempts: PracticeAttempt[];
  reminders: Reminder[];
};

const command = z.strictObject({
  requestId: id,
  session: session.optional(),
  attempt: attempt.optional(),
  review: z.boolean().optional(),
  recommended: z.boolean().optional(),
  lease: id.optional(),
});
export type PracticeInput = z.infer<typeof command>;

export class PracticeError extends Error {
  constructor(public readonly status: number) {
    super(
      status === 409
        ? "Cet entraînement a changé. Recharge-le avant de continuer."
        : status === 503
          ? "Entraînement temporairement indisponible."
          : "Vérifie les informations de ton entraînement.",
    );
  }
}

class MissingMigration extends PracticeError {}

// Les route handlers fournissent uniquement l'identité authentifiée, jamais
// un propriétaire extrait d'une charge JSON, et vérifient l'offre au préalable.
function check(error: { code: string } | null) {
  if (!error) return;
  if (["PGRST205", "42P01"].includes(error.code))
    throw new MissingMigration(503);
  if (["PT409", "23505", "23503", "40001"].includes(error.code))
    throw new PracticeError(409);
  if (["PT400", "23514", "23502", "22P02"].includes(error.code))
    throw new PracticeError(400);
  throw new PracticeError(503);
}

function asSession(row: Tables<"practice_sessions">): PracticeSession {
  return {
    id: row.id,
    kind: kind.parse(row.kind),
    revision: row.revision,
    complete: row.complete,
    updatedAt: row.updated_at,
    state: attributes.parse(row.state),
  };
}
function asAttempt(row: Tables<"practice_attempts">): PracticeAttempt {
  return {
    id: row.id,
    kind: kind.parse(row.kind),
    sessionId: row.session_id,
    itemId: row.item_id,
    version: row.version,
    objectiveId: row.objective_id,
    correct: row.correct,
    assisted: row.assisted,
    createdAt: row.created_at,
    details: attributes.parse(row.details),
  };
}

// Une route de reprise a besoin de l'état réel. La route construit elle-même
// la vue de l'élève selon la phase et le statut éditorial de la version.
export async function getSession(userId: string, sessionId: string) {
  if (!id.safeParse(sessionId).success) return null;
  const { data, error } = await admin()
    .from("practice_sessions")
    .select("*")
    .eq("user_id", userId)
    .eq("id", sessionId)
    .maybeSingle();
  check(error);
  return data ? asSession(data) : null;
}

export async function getAttempt(userId: string, attemptId: string) {
  if (!id.safeParse(attemptId).success) return null;
  const { data, error } = await admin()
    .from("practice_attempts")
    .select("*")
    .eq("user_id", userId)
    .eq("id", attemptId)
    .maybeSingle();
  check(error);
  return data ? asAttempt(data) : null;
}

const pageSize = 500;
async function pages<T>(
  read: (
    first: number,
    last: number,
  ) => PromiseLike<{
    data: T[] | null;
    error: { code: string } | null;
  }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let first = 0; ; first += pageSize) {
    const { data, error } = await read(first, first + pageSize - 1);
    check(error);
    if (!data) throw new PracticeError(503);
    rows.push(...data);
    if (data.length < pageSize) return rows;
  }
}

// L'export est aussi filtré par RLS. Ajouter les références des examens en
// cours sans extraire leur état, ni les réponses, ni les critères de correction.
export async function pendingOrals(userId: string) {
  const db = admin();
  return pages((first, last) =>
    db
      .from("practice_sessions")
      .select("id,kind,revision,complete,updated_at")
      .eq("user_id", userId)
      .eq("kind", "oral")
      .eq("complete", false)
      .order("id")
      .range(first, last),
  );
}

export async function readPractice(userId: string): Promise<Practice> {
  const db = admin();
  try {
    const [sessions, attempts, reminders] = await Promise.all([
      pages((first, last) =>
        db
          .from("practice_sessions")
          .select("*")
          .eq("user_id", userId)
          .order("updated_at", { ascending: false })
          .order("id")
          .range(first, last),
      ),
      pages((first, last) =>
        db
          .from("practice_attempts")
          .select("*,practice_sessions(complete)")
          .eq("user_id", userId)
          .order("created_at", { ascending: false })
          .order("id")
          .range(first, last),
      ),
      pages((first, last) =>
        db
          .from("practice_reminders")
          .select("*")
          .eq("user_id", userId)
          .order("due")
          .order("item_id")
          .range(first, last),
      ),
    ]);
    return {
      sessions: sessions.map((s) =>
        asSession(s.kind === "oral" && !s.complete ? { ...s, state: {} } : s),
      ),
      attempts: attempts
        .filter((a) => a.kind !== "oral" || a.practice_sessions?.complete)
        .map(asAttempt),
      reminders: reminders.map((r) => ({
        itemId: r.item_id,
        kind: kind.parse(r.kind),
        objectiveId: r.objective_id,
        due: r.due,
        level: r.level,
      })),
    };
  } catch (error) {
    // Une mise à niveau V2 manquante n'empêche pas de relire le suivi V1.
    if (error instanceof MissingMigration)
      return { sessions: [], attempts: [], reminders: [] };
    throw error;
  }
}

const receipt = z.strictObject({
  duplicate: z.boolean(),
  revision: z.int().positive().nullable(),
});
export async function writePractice(userId: string, input: PracticeInput) {
  const parsed = command.safeParse(input);
  if (!parsed.success) throw new PracticeError(400);
  const { data, error } = await admin().rpc("write_practice", {
    p_user: userId,
    p_command: parsed.data as Json,
    p_measure:
      process.env.PILOT_ANALYTICS !== "false" &&
      process.env.PILOT_ENABLED === "true",
  });
  check(error);
  const result = receipt.safeParse(data);
  if (!result.success) throw new PracticeError(503);
  return result.data;
}

export async function lockOral(
  userId: string,
  sessionId: string,
  revision: number,
  requestId: string,
): Promise<string> {
  const { data, error } = await admin().rpc("lock_practice_oral", {
    p_user: userId,
    p_session: sessionId,
    p_revision: revision,
    p_request: requestId,
  });
  check(error);
  if (!data) throw new PracticeError(409);
  return data;
}

export async function unlockOral(userId: string, lease: string): Promise<void> {
  const { error } = await admin()
    .from("practice_oral_locks")
    .update({ expires_at: "1970-01-01T00:00:00Z" })
    .eq("user_id", userId)
    .eq("lease", lease);
  check(error);
}

const daysSchema = z
  .array(z.int().min(1).max(365))
  .max(4)
  .refine((days) => days.every((n, i) => !i || n > days[i - 1]));
export async function setReviewDays(
  userId: string,
  days: number[],
): Promise<void> {
  if (!daysSchema.safeParse(days).success) throw new PracticeError(400);
  const { error } = await admin().rpc("set_practice_days", {
    p_user: userId,
    p_days: days,
  });
  check(error);
}

export async function getReviewDays(userId: string): Promise<number[]> {
  const { data, error } = await admin()
    .from("practice_preferences")
    .select("days")
    .eq("user_id", userId)
    .maybeSingle();
  if (error && !["PGRST205", "42P01"].includes(error.code)) check(error);
  return data?.days ?? [1, 3, 7, 14];
}

export async function forgetPractice(userId: string): Promise<void> {
  const { error } = await admin().rpc("forget_practice", { p_user: userId });
  check(error);
}
