import { provision, inOperation, availability } from "./costs";
export { withUsageBudget } from "./costs";
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { transaction } from "../studio/db";
import { ProviderIssue } from "./issues";

type Env = Record<string, string | undefined>;
const voice = new AsyncLocalStorage<boolean>();
// Inclusive through 13 January, Paris time. Neither a redeployment nor the
// change of calendar month grants a fresh allocation. Raising the approved
// ceilings or extending the grant requires a reviewed change.
const lastDay = "2027-01-13";
const cutoff = Date.parse(lastDay + "T23:00:00Z");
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
export function coachBudgetReady(env: Env = process.env) {
  const local =
    !env.VERCEL &&
    !env.VERCEL_ENV &&
    env.SUPABASE_ENV === "local" &&
    env.NEXT_PUBLIC_SUPABASE_URL === "http://127.0.0.1:54321" &&
    /@127\.0\.0\.1:54322\/test_[a-f0-9]{32}$/.test(env.PACO_DATABASE_URL ?? "");
  const production =
    env.VERCEL_ENV === "production" &&
    env.SUPABASE_ENV === "production" &&
    env.APP_URL?.replace(/\/$/, "") === "https://www.monmono.app" &&
    env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") ===
      "https://rnlcflixvukjyrkcpqof.supabase.co";
  return !!(
    (production || local) &&
    env.PACO_DATABASE_URL &&
    env.PACO_COACH_PROVIDER === "openai" &&
    limits(env).openai &&
    env.PACO_COACH_CREDITS_UNTIL === lastDay &&
    Date.now() + 60000 < cutoff
  );
}

export function voiceBudgetReady(env: Env = process.env) {
  const cap = limits(env);
  return !!(
    coachBudgetReady(env) &&
    cap.eleven &&
    cap.voice &&
    env.PACO_VOICE_TRANSPORT === "direct"
  );
}

export function withVoiceBudget<T>(fn: () => Promise<T>) {
  return voice.run(true, fn);
}

function stop(): never {
  throw new ProviderIssue("budget");
}

// No provider request inside the transaction. An unknown result keeps its
// full provision, including on an abort. The table already has RLS and a
// unique key. All Studio minute buckets use hex digests, never this namespace.
async function debit(amounts: Partial<Amounts>) {
  const cap = limits(process.env);
  if (
    !coachBudgetReady() ||
    (amounts.voice !== undefined && !voiceBudgetReady())
  )
    stop();
  // For a real student request, debit both the fixed grant and monthly
  // budgets atomically inside paco_cost_action. The standalone harness
  // below exercises only the grant on a disposable local database.
  if (inOperation()) return;
  if (process.env.SUPABASE_ENV !== "local") stop();
  await transaction(async (db) => {
    for (const meter of meters) {
      const n = amounts[meter];
      if (n === undefined) continue;
      if (!Number.isSafeInteger(n) || n <= 0 || n > cap[meter]) stop();
      const res = await db.query(
        `insert into studio.paco_limits as l (key,stamp,hits)
         select $1,clock_timestamp(),$2::int where clock_timestamp()+interval '60 seconds'<$4::timestamptz
         on conflict(key) do update set hits=l.hits+excluded.hits, stamp=clock_timestamp()
         where l.hits<=$3::int-excluded.hits and clock_timestamp()+interval '60 seconds'<$4::timestamptz
         returning hits`,
        [prefix + meter, n, cap[meter], new Date(cutoff)],
      );
      if (res.rowCount !== 1) stop();
    }
  }).catch(stop);
}

// Independent, conservative platform valuation in addition to the provider
// caps. These internal units are not a bill or a currency quote.
const euroPerUsd = 2,
  microEuroPerCredit = 1000;
const voiceMax = { text: 10000, transcription: 60000, credits: 240 };
export async function reserveOpenAI(
  kind: "text" | "transcription",
  maxMicros: number,
  seconds?: number,
) {
  const vocal = voice.getStore();
  if (maxMicros > (vocal || kind === "transcription" ? voiceMax[kind] : 50000))
    stop();
  await debit({
    openai: maxMicros,
    ...(vocal && { voice: maxMicros * euroPerUsd }),
  });
  return provision(kind, maxMicros, limits(process.env), seconds);
}

export async function reserveEleven(credits: number) {
  if (!voice.getStore() || credits > voiceMax.credits) stop();
  await debit({ eleven: credits, voice: credits * microEuroPerCredit });
  return provision("speech", credits, limits(process.env));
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

export async function voiceBudgetAvailable() {
  if (!voiceBudgetReady()) return false;
  try {
    if (process.env.SUPABASE_ENV !== "local" && !(await availability()).voice)
      return false;
    const { used, cap } = await coachCounters();
    const openai = voiceMax.text + voiceMax.transcription;
    return (
      used.openai + openai <= cap.openai &&
      used.eleven + voiceMax.credits <= cap.eleven &&
      used.voice +
        openai * euroPerUsd +
        voiceMax.credits * microEuroPerCredit <=
        cap.voice
    );
  } catch {
    return false;
  }
}

// No user id, content or microphone data. Only a server-verified call may
// claim a turn. Throttle parallel tabs and replayed multipart requests.
export async function claimTurn(id: string, key: string) {
  if (!voiceBudgetReady() || !id || !key) stop();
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
