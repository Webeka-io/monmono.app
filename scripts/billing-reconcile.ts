import { randomUUID } from "node:crypto";
import { pathToFileURL } from "node:url";
import { admin } from "@/lib/server";
import { processChange } from "@/lib/billing/cancel";
import {
  billingConfig,
  billingScope,
  type BillingConfig,
} from "@/lib/billing/policy";
import { dispatchReceipt, mailReady } from "@/lib/billing/receipt-mail";
import { stripeProvider } from "@/lib/billing/stripe";
import { billingDiagnostics, syncEvent } from "@/lib/billing/sync";

type Db = ReturnType<typeof admin>;
type Mode = BillingConfig["mode"];
type Provider = Pick<
  ReturnType<typeof stripeProvider>,
  "current" | "setRenewal"
>;

// A changed or missed period can be recovered even when no webhook was
// received. Re-use failed event IDs so a concurrent retry still deduplicates.
export async function reconcileAccount(
  db: Db,
  mode: Mode,
  provider: Provider,
  account: { user_id: string; customer_id: string },
) {
  const { data, error } = await db
    .from("billing_failures")
    .select("id,event_type")
    .eq("mode", mode)
    .eq("user_id", account.user_id)
    .order("failed_at")
    .limit(25);
  if (error) throw Error("billing_failures");
  const events = data.length
    ? data
    : [{ id: "reconcile:" + randomUUID(), event_type: "billing.reconcile" }];
  for (const row of events) {
    const event = {
      id: row.id,
      type: row.event_type,
      customerId: account.customer_id,
      mode,
    };
    const result = await syncEvent(db, event, async (customer, user) => {
      if (account.user_id !== user || account.customer_id !== customer)
        throw Error("billing_owner");
      return provider.current(customer, user);
    });
    if (result === "unknown") throw Error("billing_unknown");
  }
  return events.length;
}

// Keyset pagination never skips an entry when earlier requests leave the
// queue. Each invocation attempts an entry at most once.
async function processQueue(
  db: Db,
  mode: Mode,
  action: "sync" | "mail" | "simulate-mail",
  provider: Provider | null,
) {
  const counts = { checked: 0, failed: 0, simulated: 0, accepted: 0 };
  let cursor: string | undefined;
  for (;;) {
    let query = db
      .from("billing_requests")
      .select("*")
      .eq("mode", mode)
      .order("id")
      .limit(100);
    query =
      action === "sync"
        ? query.eq("status", "pending")
        : query.in("email_state", ["queued", "sending"]);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error) throw Error("billing_queue");
    for (const row of data) {
      cursor = row.id;
      counts.checked++;
      try {
        if (action === "sync") {
          if (
            (await processChange(db, mode, row, provider))?.status !==
            "confirmed"
          )
            counts.failed++;
        } else {
          const state = await dispatchReceipt(db, row.id, action);
          if (state === "accepted" || state === "simulated") counts[state]++;
          if (state === "disabled" || state === "queued") counts.failed++;
        }
      } catch {
        counts.failed++;
      }
    }
    if (data.length < 100) break;
  }
  return counts;
}

export async function reconcile(db: Db, mode: Mode, provider: Provider) {
  const pending = await processQueue(db, mode, "sync", provider);
  let cursor: string | undefined;
  const accounts = { checked: 0, failed: 0, events: 0 };
  for (;;) {
    let query = db
      .from("entitlements")
      .select("user_id,customer_id")
      .eq("stripe_mode", mode)
      .not("customer_id", "is", null)
      .order("user_id")
      .limit(100);
    if (cursor) query = query.gt("user_id", cursor);
    const { data, error } = await query;
    if (error) throw Error("billing_accounts");
    for (const { user_id, customer_id } of data) {
      cursor = user_id;
      if (!customer_id) continue;
      accounts.checked++;
      try {
        accounts.events += await reconcileAccount(db, mode, provider, {
          user_id,
          customer_id,
        });
      } catch {
        accounts.failed++;
      }
    }
    if (data.length < 100) break;
  }
  return { pending, accounts };
}

export async function main(args: string[]) {
  const action = args[0] ?? "status";
  if (
    args.length > 1 ||
    !["status", "sync", "mail", "simulate-mail"].includes(action)
  )
    throw Error("billing_usage");
  const mode = billingScope();
  const config = billingConfig();
  if (!mode) throw Error("billing_scope");
  const db = admin();
  const safe = {
    mode,
    configured: !!config,
    sales: !!config?.sales,
    mail: mailReady("mail"),
    simulation: mailReady("simulate-mail"),
  };
  let failed = false;
  if (action === "sync") {
    if (!config || config.mode !== mode)
      throw Error("billing_provider_disabled");
    const result = await reconcile(db, mode, stripeProvider(config));
    failed = !!(result.accounts.failed || result.pending.failed);
    console.log(JSON.stringify(result));
  } else if (action === "mail" || action === "simulate-mail") {
    if (!mailReady(action)) throw Error("billing_sender_disabled");
    const result = await processQueue(db, mode, action, null);
    failed = !!result.failed;
    console.log(JSON.stringify(result));
  }
  const status = await billingDiagnostics(db, mode);
  console.log(JSON.stringify({ ...safe, ...status }));
  if (status.urgent) console.error("BILLING_RENEWAL_URGENT", status.urgent);
  if (status.unknown) console.error("BILLING_MAIL_UNKNOWN", status.unknown);
  return failed || status.urgent || status.unknown || status.failures ? 2 : 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main(process.argv.slice(2))
    .then((code) => {
      process.exitCode = code;
    })
    .catch(() => {
      console.error(
        "Commande de facturation impossible. Vérifier le mode, les accès et la configuration. Actions disponibles · status, sync, mail, simulate-mail.",
      );
      process.exitCode = 1;
    });
}
