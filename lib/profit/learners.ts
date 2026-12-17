import type { OfferCode } from "@/lib/billing/catalogue";
import type { Evidence } from "./contracts";

// Public, admin-only DTO. No join keys, operation IDs or provider references.
// Amounts in integer micro-euros except native prices (exact USD strings).
export type Tier = "free" | "trial" | "pilot" | "premium";
export type Feature = "chat" | "analysis" | "transcribe" | "oral" | "voice";
export type CostFilter = Evidence | "pending";
export type LearnerSort =
  "cost" | "reference" | "revenue" | "margin" | "rate" | "fees";
export type LearnerFilters = {
  tier?: Tier;
  feature?: Feature;
  model?: string;
  state?: CostFilter;
  search?: string;
  sort?: LearnerSort;
  order?: "asc" | "desc";
  page?: number;
};

export type CostTotals = {
  cost: number | null; // known subtotal, null when no priced attempt and incomplete
  confirmed: number;
  estimated: number;
  pending: number;
  missing: number; // number of attempts with missing cost or BYOK remainder
  attempts: number;
  state: Evidence;
};

export type LearnerRow = CostTotals & {
  reference: string; // MM-XXXXXXXXXXXXXXXX or "SANS-COMPTE"
  tiers: Tier[];
  offers: OfferCode[];
  amountForMargin: number | null; // all AI charged to this account in the date/offer/channel scope
  revenue: number | null;
  fees: number | null; // payment + billing
  direct: number | null; // other attributable direct costs
  margin: number | null;
  rate: number | null; // %
  // Extra aggregate units for CSV only. Never include a list of operations.
  volumes?: Record<Feature, number> & {
    seconds: number | null;
    billedFailures: number;
    byok: number;
  };
};

export type LearnerSummary = CostTotals & {
  active: number | null; // active learners in the period, offer and channel
  users: number; // distinct accounts consuming AI in the selection
  sample: number; // accounts with complete observed totals
  mean: number | null;
  median: number | null;
  p95: number | null;
  byTier: Record<Tier, CostTotals>;
};
export type LearnerReport = {
  mode: "test" | "live";
  updatedAt: string;
  costCoverageStart: string | null;
  lastReconciliation: string | null;
  warnings: string[];
  models: string[];
  features: Feature[];
  current: LearnerSummary;
  previous: LearnerSummary;
  rows: LearnerRow[];
  unassigned: LearnerRow | null; // separate, not included in total or rows
  page: number;
  pageSize: number;
  total: number;
  bridge: {
    learners: number | null; // sum of all filtered rows, across pages
    excluded: number | null; // net margin of other accounts, if filtered
    unassignedAI: number | null; // cost, deducted
    unassignedDirect: number | null; // cost, deducted
    margin: number | null; // global within dates, offer, channel
    common: number | null; // costs after margin, including Studio
    result: number | null;
  };
};
export type UnitPrices = {
  source: string | null;
  effective: string | null;
  fx: string | null;
  fxSource: string | null;
  input: string | null;
  cached: string | null;
  output: string | null;
  second: string | null;
  character: string | null;
  audio?: string | null;
  transcript?: string | null;
  creditEur?: string | null;
  minimumMs: number | null;
  incrementMs: number | null;
};
export type LearnerAttempt = {
  at: string;
  feature: Feature;
  tier: Tier;
  offer: OfferCode | null;
  subscriptionStatus?: string | null;
  transport: "gateway" | "direct";
  scope: string | null;
  provider: string | null;
  model: string | null;
  servedModel: string | null;
  serviceTier: string | null;
  step: "text" | "transcription" | "speech" | null;
  attempt: number | null;
  technical: string | null;
  outcome: string | null;
  actual: number | null;
  estimated: number | null;
  pending: number;
  delta: number | null; // confirmed less estimated
  cost: number | null;
  state: Evidence;
  usd: string | null;
  byok: boolean | null;
  upstreamUsd: string | null;
  input: number | null;
  cached: number | null;
  output: number | null;
  reasoning: number | null;
  durationMs: number | null;
  billedMs: number | null;
  characters: number | null;
  credits: number | null;
  tools: number | null;
  rate: UnitPrices | null;
};
export type LearnerDetail = {
  row: LearnerRow;
  daily: { day: string; cost: number | null; state: Evidence }[];
  functions: (CostTotals & {
    feature: Feature;
    operations: number; // turns for voice
    seconds: number | null; // unique voice session duration
    billedFailures: number;
    capped: boolean | null;
  })[];
  attempts: LearnerAttempt[];
  page: number;
  pageSize: number;
  total: number;
};
