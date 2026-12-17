import { z } from "zod";
import { authorize, fail } from "@/lib/studio/admin";
import { privateHeaders } from "@/app/auth/config";
import { StudioError, production, rateLimit } from "@/lib/studio/db";
import { pairMake } from "@/lib/studio/make-pairing";
import { readJson } from "@/lib/ai/request";

export const runtime = "nodejs";
const form = z.strictObject({ digest: z.string().regex(/^[a-f0-9]{64}$/) });

export async function POST(request: Request) {
  try {
    const actor = await authorize(request, true);
    if (
      !production() ||
      new URL(request.url).search ||
      request.headers.get("x-studio-user") !== actor.userId
    )
      throw new StudioError("Session invalide. Recharge le Studio.", 403);
    await rateLimit("pair:" + actor.userId, 5, "admin");
    const { digest } = form.parse(await readJson(request, 128));
    await pairMake(actor.userId, digest);
    return Response.json({ paired: true }, { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
