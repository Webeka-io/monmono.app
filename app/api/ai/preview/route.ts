import { gatewayRoute } from "@/lib/ai/gateway";
import { monthlyCaps } from "@/lib/ai/costs";
import { authConfig, privateHeaders } from "@/app/auth/config";
import { previewTarget, previewFingerprint } from "@/lib/ai/preview";

// Attestation préalable, sans aucun appel facturable ou accès à la base.
// L’hôte de déploiement provient de Vercel, jamais de l’en-tête Host seul.
export function GET(req: Request) {
  const env = process.env;
  const id = env.VERCEL_DEPLOYMENT_ID ?? "";
  const origin = "https://" + env.VERCEL_URL;
  if (
    env.VERCEL !== "1" ||
    env.VERCEL_ENV !== "preview" ||
    env.SUPABASE_ENV !== "preview" ||
    !previewTarget(origin, id) ||
    req.headers.get("x-paco-deployment") !== id ||
    req.headers.get("host") !== env.VERCEL_URL ||
    env.BILLING_ENABLED !== "false" ||
    env.BILLING_SALES_ENABLED !== "false" ||
    env.BILLING_LIVE_AUTHORIZED === "true" ||
    env.PACO_PUBLISH_ENABLED !== "false" ||
    env.PILOT_ENABLED !== "true"
  )
    return new Response(null, { status: 404, headers: privateHeaders });
  const config = authConfig();
  const ref = previewFingerprint(config?.SUPABASE_PREVIEW_PROJECT_REF ?? "");
  const compatible = (model?: string) =>
    !model || model === "openai/gpt-4.1-mini";
  if (!config || config.APP_URL !== origin || !ref)
    return Response.json(
      { code: "database" },
      { status: 503, headers: privateHeaders },
    );
  if (
    !compatible(env.PACO_CHAT_MODEL) ||
    !compatible(env.PACO_ANALYSIS_MODEL) ||
    (env.PACO_TRANSCRIPTION_MODEL &&
      env.PACO_TRANSCRIPTION_MODEL !== "openai/gpt-transcribe")
  )
    return Response.json(
      { code: "model" },
      { status: 409, headers: privateHeaders },
    );
  return Response.json(
    {
      id,
      ref,
      environment: "preview",
      cap: monthlyCaps().global,
      gateway: {
        chat: gatewayRoute("chat").ok,
        analysis: gatewayRoute("analysis").ok,
        oral: gatewayRoute("analysis").ok,
        transcribe: gatewayRoute("transcription").ok,
      },
    },
    { headers: privateHeaders },
  );
}
