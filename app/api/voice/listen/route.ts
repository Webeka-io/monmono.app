import { z } from "zod";
import { post, reply } from "@/lib/student-server";
import { privateHeaders } from "@/lib/ai/server";
import { listenVoice } from "@/lib/voice-offer";

export const runtime = "nodejs";
export const maxDuration = 30;

const body = z.strictObject({ id: z.uuid() });
const unavailable = () =>
  reply({ message: "L’audio est indisponible. Tu peux lire la réponse." }, 409);

export async function POST(req: Request) {
  try {
    const me = await post(req, body, 256);
    if (!me || new URL(req.url).search) return unavailable();
    const audio = await listenVoice(me.userId, me.body.id);
    return audio
      ? new Response(audio, {
          headers: { ...privateHeaders, "Content-Type": "audio/mpeg" },
        })
      : unavailable();
  } catch {
    return unavailable();
  }
}
