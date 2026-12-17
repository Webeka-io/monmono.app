import "server-only";
import { z } from "zod";
import { realVoiceReady } from "./policy";

const credentials = z.object({
  PACO_VOICE_ELEVENLABS_KEY: z.string().regex(/^[!-~]{20,300}$/),
  PACO_VOICE_AGENT_ID: z.string().regex(/^agent_[a-zA-Z0-9_-]{8,100}$/),
  PACO_VOICE_AGENT_VERSION: z.string().regex(/^[a-zA-Z0-9_-]{8,128}$/),
});
const receipt = z.object({
  token: z.string().regex(/^[a-zA-Z0-9_.-]{40,8192}$/),
  conversation_id: z.string().regex(/^conv_[a-zA-Z0-9_-]{8,128}$/),
});

// Ne jamais relancer un GET dont l’issue est inconnue. Le demandeur doit
// lier conversationId à la réservation avant de remettre le seul jeton au client.
export async function conversationToken(): Promise<{
  token: string;
  conversationId: string;
}> {
  // Enabling bounded voice turns must never issue an unbounded Agents token.
  if (process.env.PACO_VOICE_TRANSPORT !== "agent" || !realVoiceReady())
    throw Error("VOICE_CLOSED");
  const parsed = credentials.safeParse(process.env);
  if (
    !parsed.success ||
    !["test", "live"].includes(process.env.PACO_VOICE_MODE ?? "")
  )
    throw Error("VOICE_CLOSED");
  const cfg = parsed.data;
  if (cfg.PACO_VOICE_ELEVENLABS_KEY === process.env.ELEVENLABS_API_KEY)
    throw Error("VOICE_CLOSED");
  const url = new URL("https://api.elevenlabs.io/v1/convai/conversation/token");
  url.searchParams.set("agent_id", cfg.PACO_VOICE_AGENT_ID);
  url.searchParams.set("version_id", cfg.PACO_VOICE_AGENT_VERSION);
  url.searchParams.set(
    "environment",
    process.env.PACO_VOICE_MODE === "test" ? "staging" : "production",
  );
  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      redirect: "error",
      headers: {
        "xi-api-key": cfg.PACO_VOICE_ELEVENLABS_KEY,
        accept: "application/json",
      },
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) throw Error();
    const data = receipt.parse(await response.json());
    return { token: data.token, conversationId: data.conversation_id };
  } catch {
    // Ne jamais propager une URL signée, l’en-tête ou la réponse du service.
    throw Error("VOICE_PROVIDER_UNKNOWN");
  }
}
