import { after } from "next/server";
import { z } from "zod";
import { post, reply } from "@/lib/student-server";
import { privateHeaders } from "@/lib/ai/server";
import { listenVoice } from "@/lib/voice-offer";

export const runtime = "nodejs";
export const maxDuration = 60;

const body = z.strictObject({ id: z.uuid() });
const unavailable = () =>
  reply({ message: "L’audio est indisponible. Tu peux lire la réponse." }, 409);

export async function POST(req: Request) {
  try {
    const me = await post(req, body, 256);
    if (!me || new URL(req.url).search) return unavailable();
    // Keep the *same* promise alive after a browser disconnect. A process
    // crash is covered separately by SQL expiry and ledger reconciliation.
    const task = listenVoice(me.userId, me.body.id).catch(() => null);
    after(async () => {
      await task;
    });
    const result = await task;
    if (!result) return unavailable();
    if (result === "quota") return reply({ code: "quota" }, 429);
    if (result === "cached")
      return new Response(null, { status: 204, headers: privateHeaders });
    return new Response(result.audio, {
      headers: {
        ...privateHeaders,
        "Content-Type": "audio/mpeg",
        "X-Paco-Retention": result.persistent ? "private" : "session",
      },
    });
  } catch {
    return unavailable();
  }
}
