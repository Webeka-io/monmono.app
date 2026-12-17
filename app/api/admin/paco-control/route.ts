import { z } from "zod";
import { StudioError } from "@/lib/studio/db";
import { authorize, fail } from "@/lib/studio/admin";
import { readJson } from "@/lib/ai/request";

import { replyUsage } from "@/lib/ai/reply-usage";
import { opaque } from "@/lib/ai/ledger-approval";
import { approvePrice, ledgerDashboard } from "@/lib/ai/ledger-dashboard";
import { reconcileAI } from "@/lib/ai/reconcile";
import { privateHeaders } from "@/app/auth/config";

export const runtime = "nodejs";
const cmd = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("dashboard") }),
  z.strictObject({ action: z.literal("usage") }),
  // The modality-specific price schema in approvePrice checks all other
  // columns strictly and rejects irrelevant units or additional fields.
  z.looseObject({ action: z.literal("price"), preview: opaque.optional() }),
  z.strictObject({
    action: z.literal("reconcile"),
    cursor: opaque.optional(),
    preview: opaque.optional(),
  }),
]);
const reply = (body: unknown) =>
  Response.json(body, { headers: privateHeaders });

export async function POST(req: Request) {
  try {
    const { userId: user } = await authorize(req, true);
    if (req.headers.get("x-studio-user") !== user || new URL(req.url).search)
      throw new StudioError("Session modifiée.", 403);
    const body = cmd.parse(await readJson(req, 16384));
    if (body.action === "usage") return reply(await replyUsage(user));
    if (body.action === "reconcile")
      return reply(await reconcileAI(user, body, req.signal));
    if (body.action === "price") {
      const { action, preview, ...price } = body;
      const check = await approvePrice(user, price, preview);
      if (check) return reply({ ...check, action });
    }
    return reply(await ledgerDashboard(user));
  } catch (error) {
    return fail(error);
  }
}
