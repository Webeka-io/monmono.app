import { capture } from "@/lib/marketing/proof";
import { z } from "zod";
import { privateHeaders } from "@/app/auth/config";
import { admin, identity, readData, sameOrigin } from "@/lib/server";
import { boundedBody } from "@/lib/ai/request";
import { billingOptions } from "@/lib/access";
import { limitBilling } from "./limit";
import { saveIntent, currentIntent } from "./intent";
import { contexts, offer, type PremiumContext } from "./offer";
import { billingConfig } from "./policy";
import { stripeProvider } from "./stripe";
import { reserveCheckout, attachCustomer, releaseCheckout } from "./sync";
import { recordPremium } from "./metrics";

function redirect(url: string) {
  return new Response(null, {
    status: 303,
    headers: { ...privateHeaders, Location: url },
  });
}
const deny = (status: number) =>
  new Response(null, { status, headers: privateHeaders });
const fields = z.strictObject({
  student: z.uuid().optional(),
  context: z
    .enum(Object.keys(contexts) as [PremiumContext, ...PremiumContext[]])
    .optional(),
  video: z.uuid().optional(),
  confirm: z.literal(offer.cents + "-monthly").optional(),
});
async function form(req: Request) {
  try {
    const body = await boundedBody(
      req,
      1024,
      "application/x-www-form-urlencoded",
    );
    const params = new URLSearchParams(await body.text());
    if (new Set(params.keys()).size !== params.size) return null;
    return fields.parse(Object.fromEntries(params));
  } catch {
    return null;
  }
}
export async function billingRedirect(
  req: Request,
  action: "checkout" | "portal" | "intent",
) {
  if (!sameOrigin(req)) return deny(403);
  const config = billingConfig();
  if (!config || (action !== "portal" && !config.sales)) return deny(404);
  const fields = await form(req);
  if (!fields) return deny(400);
  const session = await identity();
  if (
    action === "intent" &&
    !session &&
    fields.context === "home" &&
    !fields.student &&
    !fields.video
  ) {
    await saveIntent({ context: "home" }, null);
    return redirect("/connexion?next=%2Fpremium");
  }
  if (!session) return deny(401);
  const { userId } = session;
  if (fields.student !== userId) return deny(403);
  if (!(await limitBilling(userId, action))) return deny(429);
  const failed =
    action === "portal"
      ? "/app/parametres?billing=error#mon-abonnement"
      : "/premium?billing=error";
  try {
    const { mode, origin } = config;
    const db = admin();
    const billing = await billingOptions(userId);
    const provider = stripeProvider(config);
    if (action === "portal") {
      if (!billing.portal) return redirect(failed);
      const { data: row, error } = await db
        .from("entitlements")
        .select("customer_id")
        .eq("user_id", userId)
        .eq("stripe_mode", mode)
        .single();
      if (error || !row?.customer_id) return redirect(failed);
      return redirect(await provider.portal(row.customer_id, userId));
    }
    if (!billing.checkout) return redirect("/app/parametres#mon-abonnement");
    const {
      data: { profile },
    } = await readData(userId, session.db);
    if (action === "intent") {
      const { context, video } = fields;
      if (!context || (context === "video") !== !!video || fields.confirm)
        return deny(400);
      if (video) {
        const { availablePreview } = await import("./preview");
        if (!(await availablePreview(profile, video))) return deny(404);
      }
      await saveIntent({ context, video }, userId);
      return redirect(
        profile.ready ? "/premium" : "/bienvenue?next=%2Fpremium",
      );
    }
    if (!fields.confirm || fields.context || fields.video || !profile.ready)
      return deny(400);
    const intent = await currentIntent(userId);
    const lock = await reserveCheckout(
      db,
      userId,
      mode,
      "checkout",
      profile.analytics && process.env.PILOT_ANALYTICS !== "false"
        ? intent.context
        : undefined,
    );
    if (!lock) return redirect("/premium?billing=returned");
    try {
      const customer =
        lock.customerId ?? (await provider.createCustomer(userId));
      if (!lock.customerId)
        await attachCustomer(db, userId, mode, lock.lease, customer);
      const session = await provider.checkout(customer, userId, {
        success: origin + "/premium?billing=returned",
        cancel: origin + "/premium?billing=cancelled",
        key: lock.key,
      });
      await recordPremium(userId, "checkout", intent.context, lock.key);
      // Reusing a session never transfers attribution to another device.
      if (mode === "live" && !session.reused && session.id && session.created)
        await capture(req, userId, {
          action: "checkout",
          id: session.id,
          created: session.created,
        });
      return redirect(session.url);
    } finally {
      await releaseCheckout(db, userId, mode, lock.lease);
    }
  } catch {
    console.error("BILLING_REDIRECT", action);
    return redirect(failed);
  }
}
