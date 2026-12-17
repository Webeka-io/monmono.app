import { createHash } from "node:crypto";
import { z } from "zod";
import { transaction } from "../studio/db";
import { billingScope, legacySchema } from "../billing/policy";
import { ProviderIssue } from "./issues";
import { gatewayRoute } from "./gateway";
import { availability, monthlyCaps } from "./costs";
export { withUsageBudget } from "./costs";

type Env = Record<string, string | undefined>;
export function coachBudgetReady(env: Env = process.env) {
  const cap = monthlyCaps(env);
  return !!(
    billingScope(env) &&
    !legacySchema(env) &&
    cap.global &&
    cap.text &&
    (gatewayRoute("chat", env).ok || gatewayRoute("analysis", env).ok)
  );
}
export function voiceBudgetReady(env: Env = process.env) {
  const cap = monthlyCaps(env);
  return !!(
    billingScope(env) &&
    !legacySchema(env) &&
    env.PACO_DATABASE_URL &&
    cap.global &&
    cap.voice &&
    gatewayRoute("chat", env).ok &&
    gatewayRoute("transcription", env).ok &&
    gatewayRoute("speech", env).ok
  );
}

export async function voiceBudgetAvailable() {
  return voiceBudgetReady() && (await availability()).voice;
}

function stop(): never {
  throw new ProviderIssue("budget");
}

// The old nonrenewable grant is read-only. Its expiration and meters must
// never authorize or reject a Gateway attempt or be converted into credits.
const lastDay = "2027-01-13";
const prefix = "coach:v1:";
const meters = ["openai", "eleven", "voice"] as const;
type Meter = (typeof meters)[number];
type Amounts = Record<Meter, number>;
function amount(raw: string | undefined, max: number) {
  return raw && /^[1-9]\d{0,6}$/.test(raw) && Number(raw) <= max
    ? Number(raw)
    : 0;
}
function limits(env: Env): Amounts {
  return {
    openai: amount(env.PACO_COACH_MAX_USD_CENTS, 1500) * 10000,
    eleven: amount(env.PACO_VOICE_MAX_CREDITS, 3000),
    voice: amount(env.PACO_VOICE_MONTHLY_BUDGET_CENTS, 1000) * 10000,
  };
}
export async function coachCounters() {
  const cap = limits(process.env);
  const used: Amounts = { openai: 0, eleven: 0, voice: 0 };
  const rows = await transaction(
    async (db) =>
      (
        await db.query<{ key: string; hits: number }>(
          "select key,hits from studio.paco_limits where key=any($1::text[])",
          [meters.map((m) => prefix + m)],
        )
      ).rows,
  );
  for (const meter of meters)
    used[meter] = rows.find((r) => r.key === prefix + meter)?.hits ?? 0;
  return { cap, used, until: lastDay };
}

// No user id, content or microphone data. Only a server-verified call may
// claim a turn. Throttle parallel tabs and replayed multipart requests.
export async function claimTurn(id: string, key: string) {
  if (
    !voiceBudgetReady() ||
    !z.uuid().safeParse(id).success ||
    !z.uuid().safeParse(key).success
  )
    stop();
  const hash = (s: string) =>
    prefix + createHash("sha256").update(s.toLowerCase()).digest("hex");
  await transaction(async (db) => {
    const gate = await db.query(
      `insert into studio.paco_limits as l (key,stamp,hits)
       values ($1,clock_timestamp(),1) on conflict(key)
       do update set stamp=clock_timestamp(), hits=l.hits+1
       where l.stamp<=clock_timestamp()-interval '3 seconds' returning hits`,
      [hash(id)],
    );
    if (gate.rowCount !== 1) stop();
    const proof = await db.query(
      "insert into studio.paco_limits (key,stamp,hits) values ($1,clock_timestamp(),1) on conflict do nothing returning hits",
      [hash(id + ":" + key)],
    );
    if (proof.rowCount !== 1) stop();
  }).catch(stop);
}
