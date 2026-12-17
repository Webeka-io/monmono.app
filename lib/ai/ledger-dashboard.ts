import { randomUUID } from "node:crypto";
import { z } from "zod";
import { billingScope, legacySchema } from "@/lib/billing/policy";
import { StudioError } from "@/lib/studio/db";
import { availability, costAction, monthlyCaps, stressRates } from "./costs";
import { voiceMode } from "../vocal/policy";
import { replySettings } from "../vocal/reply-policy";
import { gatewayIdentity, gatewayRoute, gatewayScope } from "./gateway";
import { protect, reveal } from "./ledger-approval";
import type {
  GatewayDiagnostic,
  GatewayPrice,
  PricePreview,
} from "./ledger-contracts";
import { priceSchema, publicRate } from "./ledger-rates";

const time = z.iso.datetime({ offset: true });
const units = z.int().nonnegative();
const bucket = z.enum(["text", "audio", "voice", "global"]);
const status = z.object({
  at: time,
  since: time,
  end: time,
  subscribers: units,
  rates: z.array(z.unknown()).transform((rows) => rows.map(publicRate)),
  activeRate: z
    .unknown()
    .transform((row) => (row == null ? null : publicRate(row))),
  lastSuccess: z.object({
    text: time.nullable(),
    transcription: time.nullable(),
    speech: time.nullable(),
    reply: time.nullable().optional(),
    chat: time.nullable().optional(),
    analysis: time.nullable().optional(),
  }),
  alerts: z.array(z.object({ bucket, level: z.literal([80, 90, 100]) })),
  unresolved: z.array(
    z.object({
      at: time,
      model: z.string(),
      amount: units,
      reason: z.string(),
      tries: units,
    }),
  ),
  totals: z.array(
    z.object({
      bucket,
      spent: units,
      pending: units,
      unpaid: units.nullable().transform((v) => v ?? 0),
    }),
  ),
});
const history = z.array(
  z.object({
    at: time,
    action: z.enum(["retry", "reconcile", "correction"]),
    reason: z.string(),
    prior: units.nullable(),
    actual: units.nullable(),
  }),
);

function diagnostics(
  report: z.infer<typeof status>,
  flags: Awaited<ReturnType<typeof availability>>,
): GatewayDiagnostic[] {
  const caps = monthlyCaps(),
    scope = gatewayScope();
  const identity = gatewayIdentity();
  // Never echo arbitrary environment values into a browser.
  const allowed = {
    chat: ["PACO_CHAT_MODEL", "openai/gpt-4.1-mini"],
    analysis: ["PACO_ANALYSIS_MODEL", "openai/gpt-4.1-mini"],
    transcription: ["PACO_TRANSCRIPTION_MODEL", "openai/gpt-transcribe"],
    speech: ["PACO_SPEECH_MODEL", "elevenlabs/eleven-flash-v2.5"],
    reply: ["PACO_REPLY_MODEL", "elevenlabs/eleven-v4"],
  };
  const services = [
    "chat",
    "analysis",
    "transcription",
    "speech",
    "reply",
  ] as const;
  const params = {
    text: "PACO_AI_TEXT_MONTHLY_CENTS",
    audio: "PACO_AI_TRANSCRIPTION_MONTHLY_CENTS",
    voice: "PACO_VOICE_MONTHLY_BUDGET_CENTS",
  };
  return services.map((task) => {
    const route = gatewayRoute(task);
    const [variable, expected] = allowed[task];
    const step =
      task === "reply"
        ? "speech"
        : task === "chat" || task === "analysis"
          ? "text"
          : task;
    const bucket =
      step === "text" ? "text" : step === "transcription" ? "audio" : "voice";
    const tariff = report.rates.some(
      (r) => r.step === step && route.ok && r.model === route.model,
    );
    const budget =
      task === "reply"
        ? !!flags.reply && !!replySettings().monthly
        : flags[bucket];
    let reason: string | null = null;
    if (legacySchema())
      reason = "MONMONO_BILLING_SCHEMA conserve le mode historique.";
    else if (!route.ok) reason = route.reason;
    else if (
      task === "reply" &&
      (!["test", "live"].includes(voiceMode()) ||
        process.env.PACO_VOICE_TRANSPORT !== "direct")
    )
      reason =
        "Vérifie PACO_VOICE_MODE et PACO_VOICE_TRANSPORT pour cet environnement.";
    else if (task === "reply" && !replySettings().verified)
      reason =
        "PACO_REPLY_V4_TIMBRE_VERIFIED doit être vérifié avec la voix privée.";
    else if (task === "reply" && !replySettings().monthly)
      reason = "PACO_REPLY_MONTHLY_CENTS absent ou nul.";
    else if (!caps.global)
      reason = "PACO_AI_GLOBAL_MONTHLY_CENTS absent ou invalide.";
    else if (!caps[bucket]) reason = params[bucket] + " absent ou invalide.";
    else if (!tariff)
      reason = "Tarif ou change manquant. Vérifie les tarifs datés.";
    else if (
      task === "speech" &&
      (report.rates.length < 3 ||
        !gatewayRoute("chat").ok ||
        !gatewayRoute("transcription").ok)
    )
      reason =
        "Vérifie le texte, la transcription et les trois tarifs nécessaires à un appel.";
    else if (!budget)
      reason =
        "Crédits applicatifs insuffisants ou registre indisponible. Vérifie " +
        params[bucket] +
        " et le plafond global.";
    return {
      task,
      identity,
      model: process.env[variable] === expected ? expected : null,
      modelVerified: route.ok,
      scope,
      budget,
      reason,
      lastSuccess: report.lastSuccess[task] ?? null,
    };
  });
}
export async function ledgerDashboard(user: string) {
  const [report, changes, tickets, rates, flags] = await Promise.all([
    costAction("dashboard", { user }).then((data) => status.parse(data)),
    costAction("history", { user }).then((data) => history.parse(data)),
    costAction("list", { user }, true),
    stressRates(),
    availability(),
  ]);
  return {
    status: { ...report, history: changes },
    tickets,
    rates,
    caps: monthlyCaps(),
    mode: billingScope(),
    diagnostics: diagnostics(report, flags),
  };
}

export async function approvePrice(
  user: string,
  input: unknown,
  preview?: string,
): Promise<PricePreview | null> {
  const price: GatewayPrice = priceSchema.parse(input);
  const scope = gatewayScope();
  if (!scope || !billingScope())
    throw new StudioError(
      "Vérifie le périmètre Gateway avant de saisir le tarif.",
      503,
    );
  if (price.source === "simulation" && billingScope() !== "test")
    throw new StudioError("Les tarifs simulés sont réservés au test.");
  if (Date.parse(price.effective) < Date.now() - 120_000)
    throw new StudioError("La date d’effet du tarif est passée.");
  if (!preview)
    return {
      price,
      preview: protect(user, "price", { price, version: randomUUID() }),
    };
  const reviewed = z
    .object({ price: priceSchema, version: z.uuid() })
    .parse(reveal(user, "price", preview));
  if (JSON.stringify(price) !== JSON.stringify(reviewed.price))
    throw new StudioError("Tarif modifié. Recommence l’aperçu.", 409);
  z.object({ ok: z.literal(true), id: z.uuid() }).parse(
    await costAction("price", { ...price, user, version: reviewed.version }),
  );
  return null;
}
