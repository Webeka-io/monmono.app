import { z } from "zod";
import { StudioError } from "@/lib/studio/db";
import { authorize, fail } from "@/lib/studio/admin";
import { readJson } from "@/lib/ai/request";
import { costAction, monthlyCaps, stressRates } from "@/lib/ai/costs";
import { privateHeaders } from "@/app/auth/config";
import { billingScope } from "@/lib/billing/policy";
const cents = z.int().nonnegative();
const cmd = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("dashboard") }),
  z.strictObject({
    action: z.literal("price"),
    effective: z.iso.datetime(),
    source: z.enum(["simulation", "contract", "provider"]),
    fx: cents.min(1).max(2000000),
    input: cents.min(1).max(400000),
    cached: cents.max(400000),
    output: cents.min(1).max(1600000),
    audio: cents.min(1).max(3000000),
    transcript: cents.min(1).max(5000000),
    credit: cents.max(1000),
    covered: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("reconcile"),
    id: z.uuid(),
    actual: cents.max(1000000000),
    confirm: z.literal(true),
  }),
  z.strictObject({
    action: z.literal("decide"),
    id: z.uuid(),
    decision: z.enum(["review", "refund_due", "refunded", "closed"]),
    proof: z.string().regex(/^[A-Za-z0-9_-]{3,90}$/),
    confirm: z.literal(true),
  }),
]);
export async function POST(req: Request) {
  try {
    const { userId: user } = await authorize(req, true);
    if (req.headers.get("x-studio-user") !== user || new URL(req.url).search)
      throw new StudioError("Session modifiée.", 403);
    const body = cmd.parse(await readJson(req, 1536));
    if (
      body.action === "price" &&
      (body.cached > body.input ||
        body.covered !== (body.credit === 0) ||
        (body.source === "simulation" && billingScope() !== "test"))
    )
      throw new StudioError("Tarif incohérent.");
    if (body.action !== "dashboard")
      await costAction(
        body.action,
        { ...body, user },
        body.action === "decide",
      );
    const [status, tickets, rates] = await Promise.all([
      costAction("dashboard", { user }),
      costAction("list", { user }, true),
      stressRates(),
    ]);
    return Response.json(
      { status, tickets, rates, caps: monthlyCaps(), mode: billingScope() },
      { headers: privateHeaders },
    );
  } catch (error) {
    return fail(error);
  }
}
