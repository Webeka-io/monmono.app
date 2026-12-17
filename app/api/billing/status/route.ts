import { randomUUID } from "node:crypto";
import { z } from "zod";
import { admin } from "@/lib/server";
import { post, reply } from "@/lib/student-server";
import { studentAccess, permissions } from "@/lib/access";
import { limitBilling } from "@/lib/billing/limit";
import { billingConfig } from "@/lib/billing/policy";
import { currentIntent, activityFor } from "@/lib/billing/intent";
import { stripeProvider } from "@/lib/billing/stripe";
import { syncEvent } from "@/lib/billing/sync";

export async function POST(req: Request) {
  const me = await post(
    req,
    z.strictObject({ local: z.literal(true).optional() }),
    256,
    { reportAuthOutage: true },
  ).catch(() => undefined);
  if (me === undefined) return reply({}, 503);
  if (!me) return reply({}, 403);
  const { userId } = me;
  if (!(await limitBilling(userId, "status"))) return reply({}, 429);
  const config = billingConfig();
  let verified = false;
  try {
    if (!me.body.local && config) {
      const db = admin();
      const { data: row, error } = await db
        .from("entitlements")
        .select("customer_id")
        .eq("user_id", userId)
        .eq("stripe_mode", config.mode)
        .maybeSingle();
      if (error) return reply({}, 503);
      if (row?.customer_id) {
        // No customer/session IDs are accepted from the browser. Refresh the
        // entire verified customer through the exact same CAS as the webhook.
        verified = await syncEvent(
          db,
          {
            id: "refresh_" + randomUUID(),
            type: "billing.refresh",
            customerId: row.customer_id,
            mode: config.mode,
          },
          stripeProvider(config).current,
        )
          .then((v) => v !== "unknown")
          .catch(() => {
            console.error("BILLING_REFRESH");
            return false;
          });
      }
    }
    const [{ billing, plan }, intent] = await Promise.all([
      studentAccess(me),
      currentIntent(userId),
    ]);
    return reply({
      billing,
      verified,
      plan,
      rights: permissions(plan),
      activity: activityFor(intent, plan !== "free"),
    });
  } catch {
    return reply({}, 503);
  }
}
