// DTOs visible to administrators. No Gateway generation or internal row ID.
// All amounts are integer micro-euros except native USD and EUR/USD strings.
export type LedgerStep = "text" | "transcription" | "speech";
export type GatewayPrice = {
  model: string;
  step: LedgerStep;
  source: "provider" | "contract" | "simulation";
  effective: string;
  fx: string;
  fxSource: string;
  serviceTier: "standard";
  maxUsd: string;
  input?: string;
  cached?: string;
  output?: string;
  second?: string;
  minimumMs?: number;
  incrementMs?: number;
  character?: string;
};
export type PricePreview = { preview: string; price: GatewayPrice };
export type Reconciliation = {
  preview: string | null;
  cursor: string | null;
  items: {
    at: string;
    model: string;
    step: LedgerStep;
    status:
      | "ready"
      | "confirmed"
      | "byok"
      | "missing"
      | "rate_limit"
      | "transient"
      | "invalid"
      | "unauthorized"
      | "write_error";
    estimated: number | null;
    provision: number;
    amountEUR: number | null;
    usd: string | null;
    upstreamUsd?: string;
    byok: boolean | null;
  }[];
};
export type GatewayHistory = {
  at: string;
  action: "retry" | "reconcile" | "correction";
  reason: string;
  prior: number | null;
  actual: number | null;
};
export type GatewayDiagnostic = {
  task: "chat" | "analysis" | "transcription" | "speech" | "reply";
  identity: "key" | "oidc" | null;
  modelVerified: boolean;
  model: string | null;
  scope: string | null;
  budget: boolean;
  reason: string | null;
  lastSuccess: string | null;
};
