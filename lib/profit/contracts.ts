import type { Tier, UnitPrices } from "./learners";
import type { quotaRules } from "@/lib/billing/quotas";
import type { OfferCode } from "@/lib/billing/catalogue";

// Each dataset is isolated by Stripe account and environment upstream.
// Dates are UTC ISO strings, identifiers never leave the server.
export type Adjustment = {
  id: string;
  at: string;
  gross: number;
  tax: number | null;
  kind: "refund" | "credit" | "dispute" | "reversal";
};
// Stripe amounts are EUR cents. Only captured payments qualify.
export type Invoice = {
  id: string;
  at: string;
  account: string;
  subscription: string;
  offer: OfferCode;
  gross: number;
  tax: number | null;
  fee: number | null;
  billing: number | null;
  start: string;
  end: string;
  channel?: string | null;
  adjustments?: Adjustment[];
  cancelRequested?: string | null;
  canceled?: string | null;
  failed?: string | null;
  recurringNet?: number | null;
  feesAt?: string | null;
};
export type Evidence = "actual" | "estimated" | "incomplete";
export type AICost = {
  id: string;
  at: string;
  account?: string;
  plan: "free" | "pilot" | "premium";
  feature: string;
  micros: number | null;
  state: Evidence;
  units?: number;
  capped?: boolean | null;
  tier?: Tier;
  operation?: string;
  session?: string | null;
  sessionSeconds?: number | null;
  bucket?: "voice" | "audio" | "text";
  step?: "text" | "transcription" | "speech" | null;
  attempt?: number;
  transport?: "gateway" | "direct";
  scope?: string | null;
  model?: string | null;
  provider?: string | null;
  servedModel?: string | null;
  serviceTier?: string | null;
  technical?:
    "success" | "failed" | "aborted" | "unknown" | "unsent" | "reserved";
  outcome?: "accepted" | "rejected" | "aborted" | "unknown";
  provision?: number;
  estimated?: number | null;
  actual?: number | null;
  pending?: number;
  usd?: string | null;
  byok?: boolean | null;
  upstreamUsd?: string | null;
  reconciledAt?: string | null;
  input?: number | null;
  cached?: number | null;
  output?: number | null;
  reasoning?: number | null;
  durationMs?: number | null;
  billedMs?: number | null;
  characters?: number | null;
  credits?: number | null;
  tools?: number | null;
  rate?: (UnitPrices & { id?: string; maxUsd?: string | null }) | null;
  offer?: OfferCode | null;
  subscriptionStatus?: string | null;
};
export type Expense = {
  // A verified, server-resolved attribution only. Journal entries have none.
  account?: string;
  id: string;
  at: string;
  micros: number | null;
  category: "studio" | "hosting" | "fixed" | "variable" | "advertising";
  channel?: string | null;
  source: string;
  state: Evidence;
  until?: string | null;
  covered?: boolean;
};
type AccountFact = { account: string; at: string };
export type Facts = {
  invoices: Invoice[];
  expenses: Expense[];
  ai: AICost[];
  activity?: AccountFact[];
  registrations?: AccountFact[];
  coverageStart?: string | null;
  costCoverageStart?: string | null;
  costLoadedFrom?: string;
  lastReconciliation?: string | null;
};
export type Period = {
  start: string;
  end: string;
  offer?: OfferCode | null;
  channel?: string | null;
};
export type StressRates = {
  trialOpen?: boolean;
  quotas?: Record<"free" | "premium", ReturnType<typeof quotaRules>>;
  chat?: number;
  analysis?: number;
  audio?: number;
  voice?: number;
  textCap?: number;
  audioCap?: number;
  voiceCap?: number;
  globalCap?: number;
};

// Report outputs are integer micro-euros. Rates are percentages (0…100).
export type Line = {
  key: string;
  label: string;
  amount: number | null;
  source: string;
  state: Evidence;
  info: boolean;
  details: string[];
};
export type OfferSummary = {
  code: OfferCode;
  active: number;
  first: number;
  renewals: number;
  scheduled: number;
  canceled: number;
  failed: number;
  cash: number;
  mrr: number | null;
  costs: number | null;
  margin: number | null;
};
export type Report = {
  result: number | null;
  active: number;
  mrr: number | null;
  threshold: number | null;
  gap: number | null;
  decision: string;
  contribution: number | null;
  margin: number | null;
  marginRate: number | null;
  incomplete: string[];
  cash: number;
  netCash: number;
  scheduledMrr: number | null;
  atRiskMrr: number | null;
  lines: Line[];
  offers: OfferSummary[];
  usage: {
    feature: string;
    micros: number | null;
    users: number;
    mean: number | null;
    p95: number | null;
    cappedPct: number | null;
  }[];
  acquisition: {
    first: number;
    meta: number;
    unattributed: number;
    cac: number | null;
    metaCac: number | null;
    paybackMonths: number | null;
    learners: number | null;
    payingLearners: number | null;
    paidPct: number | null;
    registrations: number | null;
    mature: number | null;
    converted: number | null;
    conversionPct: number | null;
    starting: number;
    lost: number;
    churnPct: number | null;
    reactivations: number;
    expired: number;
    ended: number;
    meanDays: number | null;
    activeDays: number | null;
  };
  cohorts: {
    month: string;
    size: number;
    retained: number;
    retentionPct: number | null;
    observedMargin: number | null;
  }[];
};
