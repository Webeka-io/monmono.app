import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { gatewayRoute } from "../lib/ai/gateway";
import { libraryLimits } from "../lib/library/limits";
import { StudioError, transaction } from "../lib/studio/db";
import {
  allowance,
  positive,
  textRates,
  textUSD,
  voiceQuote,
  type Phase,
} from "./studio-rates";

type Provider = "astra" | "search" | "voice";
type Guard = (db: PoolClient, amount: number) => Promise<void>;
export type Usage = {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens?: number | null;
  reasoningTokens?: number | null;
};
export function limits(
  provider: Provider,
  env: Record<string, string | undefined> = process.env,
) {
  const prefix =
    provider === "voice" ? "PACO_" : "PACO_" + provider.toUpperCase() + "_";
  const get = (name: string) => {
    const n = positive(env, prefix + name + "_BUDGET");
    return provider === "voice" || Number.isSafeInteger(n) ? n : null;
  };
  return { dailyLimit: get("DAILY"), monthlyLimit: get("MONTHLY") };
}

export async function reserveCost(
  provider: "astra" | "voice",
  key: string,
  now = new Date(),
  options: {
    label?: string;
    phase?: Phase;
    characters?: number;
    beforeReserve?: Guard;
  } = {},
) {
  const voice = provider === "voice";
  const phase = options.phase ?? "voice";
  const search = phase === "research";
  const context = phase === "manual" ? "app" : "worker";
  const role = context === "app" ? "admin" : "worker";
  const route = gatewayRoute(
    voice ? "alignment" : search ? "studioSearch" : "studio",
    process.env,
    context,
  );
  if (!route.ok) throw new StudioError(route.reason, 503);
  const { model, scope } = route;
  const { dailyLimit, monthlyLimit } = limits(provider);
  const searches = limits("search");
  const daily = positive(process.env, "PACO_STUDIO_DAILY_USD");
  const monthly = positive(process.env, "PACO_STUDIO_MONTHLY_USD");
  const characters = options.characters ?? 0;
  const cap = positive(process.env, "PACO_ELEVENLABS_CHARACTER_LIMIT");
  if (
    !key ||
    voice !== (phase === "voice") ||
    !dailyLimit ||
    !monthlyLimit ||
    !daily ||
    !monthly ||
    (search && (!searches.dailyLimit || !searches.monthlyLimit)) ||
    (voice && (!cap || !Number.isSafeInteger(cap))) ||
    (!voice && characters !== 0)
  )
    throw new StudioError("Plafonds de génération absents ou incomplets.");
  const quote = voice ? voiceQuote(characters, process.env, now) : null;
  const rates = voice ? null : textRates(search, process.env, now);
  const amount = quote?.eur ?? 1;
  const usd =
    phase === "voice"
      ? quote!.provisionUSD
      : allowance(phase, process.env, now);
  const id = createHash("sha256").update(key).digest("hex");
  const details = {
    gateway: true,
    context,
    phase,
    search,
    scope: route.scope,
    environment: process.env.PACO_GATEWAY_ENV,
    identity: route.identity,
    model: route.model,
    provider: route.provider,
    tier: route.serviceTier,
    status: "reserved",
    provisionUSD: usd,
    rates: rates ?? quote,
    eurPerUSD: quote?.eurPerUSD,
  };
  await transaction(async (db) => {
    await db.query("select pg_advisory_xact_lock(9240027,41)");
    await options.beforeReserve?.(db, amount);
    if (
      (
        await db.query(
          "select from studio.paco_costs where details->>'scope'=$1 and details->>'status'='byok' and settled_at is null limit 1",
          [route.scope],
        )
      ).rowCount
    )
      throw new StudioError(
        "Facturation BYOK détectée. Vérifiez le périmètre Gateway avant reprise.",
        503,
      );
    // Keep the full commitment until settlement. Old direct calls still count
    // against the established local call / character / EUR ceilings.
    const {
      rows: [r],
    } = await db.query(
      `with costs as (
       select provider, coalesce(actual,reserved) as units,
        created_at>=date_trunc('day',$2::timestamptz,'Europe/Paris') as today,
        provider='search' or details->>'search'='true' as searched,
        case when details->>'status'='cancelled' then 0 else greatest(characters,(details->>'voiceCredits')::int) end as chars,
        case when details->>'gateway'='true' then
          case when details->>'status'='cancelled' then 0 when details->>'status'='confirmed' then (details->>'totalUSD')::numeric
          else greatest((details->>'provisionUSD')::numeric,(details->>'estimateUSD')::numeric) end end as committed
       from studio.paco_costs where created_at>=date_trunc('month',$2::timestamptz,'Europe/Paris'))
       select coalesce(sum(units) filter(where provider=$1 and today),0)+$3::numeric <= $4::numeric
        and coalesce(sum(units) filter(where provider=$1),0)+$3::numeric <= $5::numeric
        and coalesce(sum(committed) filter(where today),0)+$6::numeric <= $7::numeric
        and coalesce(sum(committed),0)+$6::numeric <= $8::numeric
        and ($9::int=0 or coalesce(sum(chars),0)+$9::int<=$10::numeric)
        and (not $11::boolean or (
          coalesce(sum(units) filter(where searched and today),0)+1 <= $12::numeric and
          coalesce(sum(units) filter(where searched),0)+1 <= $13::numeric)) as allowed
       from costs`,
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
        search,
        searches.dailyLimit,
        searches.monthlyLimit,
      ],
    );
    if (!r.allowed)
      throw new StudioError(
        "Budget atteint. Génération suspendue avant facturation.",
      );
    if (options.label?.startsWith("library/")) {
      const {
        rows: [total],
      } = await db.query(
        `select coalesce(sum(case when provider='voice' then 0 when settled_at is null then greatest(estimate_usd,(details->>'provisionUSD')::numeric) else estimate_usd end),0)
            +$1::numeric<=$2::numeric and
          coalesce(sum(case when details->>'status'='cancelled' then 0 else greatest(characters,(details->>'voiceCredits')::int) end),0)+$3::int<=$4::int as allowed
         from studio.paco_costs where label like 'library/%'`,
        [voice ? 0 : usd, libraryLimits.usd, characters, libraryLimits.credits],
      );
      if (!total.allowed)
        throw new StudioError(
          "Plafond cumulé des 30 épisodes atteint. Génération suspendue.",
        );
    }
    const result = await db.query(
      `insert into studio.paco_costs(provider,request_key,created_at,reserved,label,characters,estimate_usd,details)
       values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing`,
      [
        provider,
        id,
        now,
        amount,
        options.label ?? "",
        characters,
        voice ? 0 : usd,
        details,
      ],
    );
    if (!result.rowCount)
      throw new StudioError(
        "Appel déjà réservé. Contrôlez le relevé Gateway avant toute reprise.",
      );
  }, role);

  async function observe(generationId: string) {
    if (!/^[A-Za-z0-9][A-Za-z0-9_.:-]{3,159}$/.test(generationId))
      throw new StudioError("Identifiant de génération Gateway invalide.");
    await transaction(async (db) => {
      await db.query("select pg_advisory_xact_lock(9240027,41)");
      const result = await db.query(
        `update studio.paco_costs set details=details||jsonb_build_object('generationId',$3::text)
         where provider=$1 and request_key=$2 and settled_at is null
           and coalesce(details->>'generationId',$3)=$3
           and not exists(select from studio.paco_costs where details->>'gateway'='true'
             and details ? 'generationId' and details->>'scope'=$4 and details->>'generationId'=$3
             and (provider,request_key)<>($1,$2))`,
        [provider, id, generationId, scope],
      );
      if (!result.rowCount)
        throw new StudioError(
          "Justificatif Gateway incohérent ou déjà utilisé.",
        );
    }, role);
  }
  async function finish(units: 0 | 1, usage?: Usage) {
    // A successful delivery is billable before any script/alignment validation.
    // No HTTP status alone proves a free attempt. 0 is only used before dispatch.
    const estimated =
      units === 0
        ? 0
        : voice
          ? usd
          : usage &&
              rates &&
              usage.model === model &&
              (usage.inputTokens || usage.outputTokens)
            ? textUSD(rates, usage.inputTokens, usage.outputTokens)
            : null;
    const metadata = {
      ...usage,
      model,
      actualModel: usage?.model,
      status:
        units === 0
          ? "cancelled"
          : estimated === null
            ? "reserved"
            : "estimated",
      estimateUSD: estimated,
    };
    await transaction(async (db) => {
      await db.query(
        `update studio.paco_costs set actual=$3,details=details||$4::jsonb,
           settled_at=case when $6::boolean then clock_timestamp() end,estimate_usd=$5
         where provider=$1 and request_key=$2 and settled_at is null and details->>'status'='reserved'`,
        [
          provider,
          id,
          units === 0 ? 0 : voice ? amount : 1,
          metadata,
          voice ? 0 : (estimated ?? usd),
          units === 0,
        ],
      );
    }, role);
  }
  async function valid() {
    await transaction(async (db) => {
      await db.query(
        `update studio.paco_costs set details=details||jsonb_build_object('validatedAt',clock_timestamp())
         where provider=$1 and request_key=$2 and not (details ? 'validatedAt')`,
        [provider, id],
      );
    }, role);
  }
  return { amount, observe, finish, valid };
}

export type VoiceReservation = Awaited<ReturnType<typeof reserveCost>>;
export function billing(scope: string, now?: Date, beforeReserve?: Guard) {
  const pending = new Map<string, VoiceReservation>();
  const get = (phase: string) => {
    const reservation = pending.get(phase);
    if (!reservation) throw new StudioError("Réservation de coût introuvable.");
    return reservation;
  };
  return {
    async reserve(kind: "astra", phase: Phase, units: number) {
      if (units !== 1 || (phase === "manual") !== scope.startsWith("manual/"))
        throw new StudioError("Portée de génération incorrecte.");
      pending.set(
        phase,
        await reserveCost(kind, scope + "/" + kind + "/" + phase, now, {
          label: scope.split("/").slice(0, 2).join("/"),
          phase,
          beforeReserve,
        }),
      );
    },
    observe: (phase: Phase, id: string) => get(phase).observe(id),
    async settle(kind: "astra", phase: Phase, units: 0 | 1, usage?: Usage) {
      await get(phase).finish(units, usage);
      if (!units) pending.delete(phase);
    },
    async valid(phase: Phase) {
      await get(phase).valid();
      pending.delete(phase);
    },
  };
}
