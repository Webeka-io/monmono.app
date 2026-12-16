import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import type { EventRef, Snapshot } from "./stripe";

// A signature authenticates the notification, not its freshness. Re-read the
// provider's state before each compare-and-swap, including after a conflict.
export async function syncEvent(
  db: SupabaseClient<Database>,
  event: EventRef,
  current: (customerId: string) => Promise<Snapshot>,
) {
  const prior = await db
    .from("stripe_events")
    .select("id")
    .eq("id", event.id)
    .maybeSingle();
  if (prior.error) throw new Error("event_read");
  if (prior.data) return "duplicate";

  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await db
      .from("entitlements")
      .select("sync_revision")
      .eq("customer_id", event.customerId)
      .maybeSingle();
    if (row.error) throw new Error("entitlement_read");
    if (!row.data) return "unknown";
    const state = await current(event.customerId);
    const result = await db.rpc("sync_billing", {
      p_id: event.id,
      p_type: event.type,
      p_customer: event.customerId,
      p_revision: row.data.sync_revision,
      p_subscription: state.subscription_id ?? undefined,
      p_status: state.status ?? undefined,
      p_end: state.current_period_end ?? undefined,
    });
    if (result.error) throw new Error("event_store");
    if (result.data !== "conflict") return result.data;
  }
  throw new Error("sync_conflict");
}
