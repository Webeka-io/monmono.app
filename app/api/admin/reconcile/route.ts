import { z } from "zod";
import { authorize, fail } from "@/lib/studio/admin";
import { privateHeaders } from "@/app/auth/config";
import { readJson } from "@/lib/ai/request";
import { reconcilePage } from "@/lib/billing/finance";

export const runtime = "nodejs";
export const maxDuration = 60;
const input = z.strictObject({
  action: z.enum(["dry-run", "sync"]),
  cursor: z
    .string()
    .regex(/^[0-9a-f]{64}$/)
    .optional(),
});

export async function POST(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    if (req.headers.get("x-studio-user") !== userId || new URL(req.url).search)
      return Response.json(
        { error: "Session incorrecte." },
        { status: 403, headers: privateHeaders },
      );
    const { action, cursor } = input.parse(await readJson(req, 512));
    const summary = await reconcilePage(action, cursor);
    return Response.json(summary, { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
