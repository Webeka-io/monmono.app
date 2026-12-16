import { privateHeaders } from "@/app/auth/config";
import { admin, identity, origin, sameOrigin } from "@/lib/server";
import { billingOptions } from "@/lib/access";
import { billingConfig } from "./policy";
import { stripeProvider } from "./stripe";

function redirect(url: string) {
  return new Response(null, {
    status: 303,
    headers: { ...privateHeaders, Location: url },
  });
}

async function linkCustomer(userId: string, customerId: string) {
  const db = admin();
  const added = await db
    .from("entitlements")
    .upsert(
      { user_id: userId },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  if (added.error) throw new Error("entitlement_create");
  const linked = await db
    .from("entitlements")
    .update({ customer_id: customerId })
    .eq("user_id", userId)
    .is("customer_id", null);
  if (linked.error) throw new Error("customer_link");
  const verified = await db
    .from("entitlements")
    .select("customer_id")
    .eq("user_id", userId)
    .single();
  if (verified.data?.customer_id !== customerId)
    throw new Error("customer_mismatch");
}

export async function billingRedirect(
  req: Request,
  action: "checkout" | "portal",
) {
  const config = billingConfig();
  if (!config)
    return new Response(null, { status: 404, headers: privateHeaders });
  if (!sameOrigin(req))
    return new Response(null, { status: 403, headers: privateHeaders });
  const session = await identity();
  if (!session)
    return new Response(null, { status: 401, headers: privateHeaders });

  const settings = origin() + "/app/parametres";
  try {
    const { userId, db } = session;
    if (!(await billingOptions(userId))[action])
      return redirect(settings + "?billing=error");
    const provider = stripeProvider(config);
    const row = await db
      .from("entitlements")
      .select("customer_id")
      .eq("user_id", userId)
      .maybeSingle();
    if (row.error) throw new Error("customer_read");
    let customer = row.data?.customer_id;
    if (!customer) {
      if (action !== "checkout") return redirect(settings + "?billing=error");
      customer = await provider.createCustomer(userId);
      await linkCustomer(userId, customer);
    }
    return redirect(await provider[action](customer, settings));
  } catch {
    console.error("BILLING_REDIRECT", action);
    return redirect(settings + "?billing=error");
  }
}
