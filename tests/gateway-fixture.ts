import { createHash } from "node:crypto";
import voice from "../config/paco-vocal-v1.json";

// Non-credential. Only the local, intercepted SDK transports accept this label.
export function gatewayEnv(
  context: "app" | "worker" = "app",
): Record<string, string> {
  const scope = context === "app" ? "monmono-test" : "monmono-worker-test";
  const key = "simulated-monmono-" + context;
  return {
    SUPABASE_ENV: "local",
    APP_URL: "http://127.0.0.1:3000",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-only",
    SUPABASE_SECRET_KEY: "local-only",
    PACO_WORKER_ENV: "local",
    PACO_AI_MODE: "gateway",
    PACO_GATEWAY_AUTH: "key",
    PACO_GATEWAY_SCOPE: scope,
    PACO_GATEWAY_ENV: "test",
    AI_GATEWAY_API_KEY: key,
    PACO_GATEWAY_KEY_SHA256: createHash("sha256").update(key).digest("hex"),
    PACO_GATEWAY_BILLING_VERIFIED: "true",
    PACO_GATEWAY_PRIVACY_VERIFIED: "true",
    PACO_GATEWAY_VERIFIED_CHAT: "true",
    PACO_GATEWAY_VERIFIED_ANALYSIS: "true",
    PACO_GATEWAY_VERIFIED_TRANSCRIPTION: "true",
    PACO_GATEWAY_VERIFIED_SPEECH: "true",
    PACO_GATEWAY_VERIFIED_STUDIO: "true",
    PACO_GATEWAY_VERIFIED_STUDIO_SEARCH: "true",
    PACO_GATEWAY_VERIFIED_ALIGNMENT: "true",
    PACO_GATEWAY_PRIVATE_VOICE_ID: voice.conversation_config.tts.voice_id,
    PACO_GATEWAY_VOICE_RIGHTS_VERIFIED: "true",
    PACO_CHAT_MODEL: "openai/gpt-4.1-mini",
    PACO_ANALYSIS_MODEL: "openai/gpt-4.1-mini",
    PACO_TRANSCRIPTION_MODEL: "openai/gpt-transcribe",
    PACO_SPEECH_MODEL: "elevenlabs/eleven-flash-v2.5",
    PACO_STUDIO_MODEL: "openai/gpt-6.3-astra",
    PACO_STUDIO_SPEECH_MODEL: "elevenlabs/eleven-multilingual-v2",
    PACO_AI_GLOBAL_MONTHLY_CENTS: "100",
    PACO_AI_TEXT_MONTHLY_CENTS: "50",
    PACO_AI_TRANSCRIPTION_MONTHLY_CENTS: "50",
    PACO_VOICE_MONTHLY_BUDGET_CENTS: "50",
  };
}
export function gatewayPreviewEnv(): Record<string, string> {
  const key = "preview-unit-test-placeholder";
  const ref = "abcdefghijabcdefghij";
  return {
    ...gatewayEnv(),
    VERCEL: "1",
    VERCEL_ENV: "preview",
    SUPABASE_ENV: "preview",
    VERCEL_PROJECT_ID: "prj_9tuKqqlpeH1I0bbouWCSYdLs9cPo",
    VERCEL_TEAM_ID: "team_4Amaao8JxWAfbtYoAF3jVLog",
    APP_URL: "https://monmono-abcdef123-webeka.vercel.app",
    NEXT_PUBLIC_SUPABASE_URL: "https://" + ref + ".supabase.co",
    SUPABASE_PREVIEW_PROJECT_REF: ref,
    AI_GATEWAY_API_KEY: key,
    PACO_GATEWAY_KEY_SHA256: createHash("sha256").update(key).digest("hex"),
  };
}
