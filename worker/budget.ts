import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { libraryLimits } from "../lib/library/limits";
import { StudioError, transaction } from "../lib/studio/db";

type Provider = "astra" | "search" | "voice";
type Guard = (db: PoolClient) => Promise<void>;
type Usage = {
  model: string;
  inputTokens: number;
  outputTokens: number;
  costUSD?: number;
};
const cost = (input: number, output: number) =>
  Math.ceil(8 * input + 40 * output) / 1e6;
const positive = (key: string) => {
  const v = Number(process.env[key]);
  return Number.isFinite(v) && v > 0 ? v : null;
};
export function creditWindow(
  env: Record<string, string | undefined> = process.env,
  now = new Date(),
) {
  const limit = Number(env.PACO_OPENAI_INCLUDED_USD);
  const until = env.PACO_OPENAI_INCLUDED_UNTIL ?? "";
  return Number.isFinite(limit) &&
    limit > 0 &&
    /^\d{4}-\d{2}-\d{2}$/.test(until) &&
    Date.parse(until) > now.getTime() + 120000
    ? limit
    : null;
}
export function limits(provider: Provider) {
  const prefix =
    provider === "voice" ? "PACO_" : "PACO_" + provider.toUpperCase() + "_";
  return {
    dailyLimit: positive(prefix + "DAILY_BUDGET"),
    monthlyLimit: positive(prefix + "MONTHLY_BUDGET"),
  };
}
export function allowance(phase: string) {
  // Tarifs standard gpt-6.3-astra. Une recherche au maximum par appel, marge
  // pour le contenu récupéré et les métadonnées. Aucun rabais cache anticipé.
  return cost(
    49024 + (phase === "research" ? 128000 : 0),
    phase === "script" ? 8000 : phase === "research" ? 3500 : 2500,
  );
}
export async function reserveCost(
  provider: Provider,
  key: string,
  amount: number,
  now = new Date(),
  options: {
    label?: string;
    characters?: number;
    usd?: number;
    manual?: boolean;
    beforeReserve?: Guard;
  } = {},
) {
  const { dailyLimit, monthlyLimit } = limits(provider);
  const daily = positive("PACO_OPENAI_DAILY_USD"),
    monthly = positive("PACO_OPENAI_MONTHLY_USD");
  const characters = options.characters ?? 0,
    cap = positive("PACO_ELEVENLABS_CHARACTER_LIMIT");
  const usd = options.usd ?? 0;
  if (
    !dailyLimit ||
    !monthlyLimit ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !key ||
    (provider !== "voice" &&
      (!daily || !monthly || usd <= 0 || !Number.isSafeInteger(amount))) ||
    (provider === "voice" && !characters) ||
    (characters &&
      (!cap || !Number.isSafeInteger(characters) || characters < 0))
  )
    throw new StudioError("Plafonds de génération absents ou incomplets.");
  const id = createHash("sha256").update(key).digest("hex");
  const role = options.manual ? "admin" : "worker";
  await transaction(async (db) => {
    await db.query("select pg_advisory_xact_lock(9240027,41)");
    await options.beforeReserve?.(db);
    const {
      rows: [r],
    } = await db.query(
      `select
 coalesce(sum(coalesce(actual,reserved)) filter(where provider=$1 and created_at>=date_trunc('day',$2::timestamptz,'Europe/Paris')),0)+$3::numeric <= $4::numeric
 and coalesce(sum(coalesce(actual,reserved)) filter(where provider=$1),0)+$3::numeric <= $5::numeric
 and ($6::numeric=0 or (
 coalesce(sum(estimate_usd) filter(where created_at>=date_trunc('day',$2::timestamptz,'Europe/Paris')),0)+$6::numeric <= $7::numeric
 and coalesce(sum(estimate_usd),0)+$6::numeric <= $8::numeric))
 and ($9::int=0 or coalesce(sum(greatest(characters,(details->>'voiceCredits')::int)),0)+$9::int<=$10::numeric) as allowed
 from studio.paco_costs where created_at>=date_trunc('month',$2::timestamptz,'Europe/Paris')`,
      [
        provider,
        now,
        amount,
        dailyLimit,
        monthlyLimit,
        usd,
        daily,
        monthly,
        characters,
        cap,
      ],
    );
    if (!r.allowed)
      throw new StudioError(
        "Budget atteint. Génération suspendue avant facturation.",
      );
    if (provider !== "voice") {
      const included = creditWindow(process.env, now);
      if (
        !included ||
        !(
          await db.query(
            "select coalesce(sum(estimate_usd),0)+$1::numeric<=$2::numeric as ok from studio.paco_costs",
            [usd, included],
          )
        ).rows[0].ok
      )
        throw new StudioError(
          "Crédits inclus non confirmés, insuffisants ou expirés. Consultez le solde de l’organisation.",
        );
    }
    if (options.label?.startsWith("library/")) {
      const {
        rows: [total],
      } = await db.query(
        `select
 coalesce(sum(estimate_usd),0)+$1::numeric<=$2::numeric and
 coalesce(sum(greatest(characters,(details->>'voiceCredits')::int)),0)+$3::int<=$4::int as allowed
 from studio.paco_costs where label like 'library/%'`,
        [usd, libraryLimits.usd, characters, libraryLimits.credits],
      );
      if (!total.allowed)
        throw new StudioError(
          "Plafond cumulé des 30 épisodes atteint. Génération suspendue.",
        );
    }
    const result = await db.query(
      `insert into studio.paco_costs(provider,request_key,created_at,reserved,label,characters,estimate_usd)
 values ($1,$2,$3,$4,$5,$6,$7) on conflict do nothing`,
      [provider, id, now, amount, options.label ?? "", characters, usd],
    );
    if (!result.rowCount)
      throw new StudioError(
        "Appel déjà réservé. Contrôlez le relevé fournisseur avant toute reprise.",
      );
  }, role);
  return async (actual?: number, usage?: Usage, voiceCredits?: number) => {
    const estimate =
      actual === 0
        ? 0
        : usage && provider === "astra"
          ? (usage.costUSD ?? cost(usage.inputTokens, usage.outputTokens))
          : usd;
    await transaction(async (db) => {
      await db.query(
        `update studio.paco_costs set actual=$3,details=$4,settled_at=clock_timestamp(),estimate_usd=$5 where provider=$1 and request_key=$2 and settled_at is null`,
        [
          provider,
          id,
          actual ?? null,
          provider === "voice" && voiceCredits !== undefined
            ? { voiceCredits }
            : (usage ?? null),
          estimate,
        ],
      );
    }, role);
  };
}
export function billing(scope: string, now?: Date, beforeReserve?: Guard) {
  const pending = new Map<string, Awaited<ReturnType<typeof reserveCost>>>();
  return {
    async reserve(kind: "astra" | "search", phase: string, units: number) {
      const key = scope + "/" + kind + "/" + phase;
      pending.set(
        key,
        await reserveCost(kind, key, units, now, {
          label: scope.split("/").slice(0, 2).join("/"),
          manual: scope.startsWith("manual/"),
          beforeReserve,
          usd: units * (kind === "search" ? 0.01 : allowance(phase)),
        }),
      );
    },
    async settle(
      kind: "astra" | "search",
      phase: string,
      units: number,
      usage?: Usage,
    ) {
      const key = scope + "/" + kind + "/" + phase;
      const finish = pending.get(key);
      if (!finish) throw new StudioError("Réservation de coût introuvable.");
      await finish(units, usage);
      pending.delete(key);
    },
  };
}
