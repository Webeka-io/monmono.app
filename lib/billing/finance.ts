import { isDeepStrictEqual } from "node:util";
import type Stripe from "stripe";
import type { Invoice } from "@/lib/profit/contracts";
import { admin } from "@/lib/server";
import type { Json } from "@/lib/database.types";
import { billingConfig, billingScope, type BillingConfig } from "./policy";
import { stripeProvider, type EventRef } from "./stripe";
import { customerSales } from "./finance-stripe";

type Mode = BillingConfig["mode"];
type Store = <T>(
  action: "facts" | "targets" | "load" | "peek" | "save",
  input: Record<string, unknown>,
) => Promise<T>;
const ledger: Store = async <T>(
  action: Parameters<Store>[0],
  input: Record<string, unknown>,
) => {
  const { data, error } = await admin()
    .rpc("invoice_book", { p_action: action, p_input: input as Json })
    .abortSignal(AbortSignal.timeout(10000));
  if (error || !data) throw Error("finance_store");
  return data as T;
};

type LedgerPage = {
  invoices: Invoice[];
  coverageStart: string | null;
  lastSync: string | null;
  pending: number;
  alerts: number;
  next: string | null;
};
export async function invoiceFacts(
  mode: Mode,
  store: Store = ledger,
): Promise<Omit<LedgerPage, "next">> {
  const account = process.env.STRIPE_ACCOUNT_ID;
  if (!account || billingScope() !== mode)
    return {
      invoices: [],
      coverageStart: null,
      lastSync: null,
      pending: 0,
      alerts: 0,
    };
  const invoices: Invoice[] = [];
  let after: string | undefined;
  for (;;) {
    const data: LedgerPage = await store("facts", { mode, account, after });
    invoices.push(...data.invoices);
    if (!data.next)
      return {
        invoices,
        lastSync: data.lastSync,
        coverageStart: data.pending ? null : data.coverageStart,
        pending: data.pending,
        alerts: data.alerts,
      };
    if (after === data.next) throw Error("finance_cursor");
    after = data.next;
  }
}

type ReadState = {
  owner: string;
  marker: string;
  revision: number;
  at: string;
  existing: Invoice[];
  duplicate?: boolean;
  pending?: boolean;
};
type Reconciliation = {
  invoices: number;
  pending: number;
  changes: number;
  alerts: number;
};
const blank = () => ({ invoices: 0, pending: 0, changes: 0, alerts: 0 });

// Reading Stripe between short transactions allows another instance to apply
// newer data. An obsolete read never wins. On conflict, read every fact again.
async function update(
  config: BillingConfig,
  stripe: Stripe,
  customer: string,
  store: Store,
  dry: boolean,
  event?: EventRef,
): Promise<Reconciliation> {
  const envelope = {
    customer,
    event: event?.id,
    account: config.account,
    mode: config.mode,
  };
  for (let n = 0; n < 3; n++) {
    const prior = await store<ReadState>(dry ? "peek" : "load", envelope);
    if (prior.duplicate) return blank();
    if (prior.pending) return { ...blank(), pending: 1 };
    const invoice =
      event &&
      ["invoice.paid", "invoice.payment_succeeded"].includes(event.type)
        ? event.objectId
        : undefined;
    const sales = await customerSales(
      stripe,
      config,
      { customer, ...prior },
      invoice,
    );

    const old = new Map(prior.existing.map((s) => [s.id, s]));
    // Account erasure must not remove historical payments. Missing history
    // remains an unresolved discrepancy instead of silently reporting zero.
    const counts = blank();
    for (const entry of sales) {
      counts.invoices++;
      if (entry.alert) counts.alerts++;
      const previous = old.get(entry.fact.id);
      // A balance transaction already verified for this immutable capture
      // can be temporarily unexpanded in a later response.
      if (previous?.fee != null && entry.fact.fee === null) {
        entry.fact.fee = previous.fee;
        entry.fact.billing = previous.billing;
        entry.fact.feesAt = previous.feesAt;
      }
      if (!isDeepStrictEqual(entry.fact, previous)) counts.changes++;
      old.delete(entry.fact.id);
    }
    counts.pending += old.size;
    if (dry) return counts;
    if (old.size) throw Error("finance_history_missing");
    const result = await store<{
      conflict?: boolean;
      count?: number;
      duplicate?: boolean;
    }>("save", {
      ...envelope,
      revision: prior.revision,
      at: prior.at,
      sales,
    });
    if (result.duplicate) return blank();
    if (!result.conflict) {
      if (result.count !== sales.length) throw Error("finance_incomplete");
      return counts;
    }
  }
  throw Error("finance_busy");
}

function financeAccount(config: BillingConfig, event: EventRef) {
  if (event.account !== config.account || event.mode !== config.mode)
    throw Error("finance_account");
  if (!config.account && (config.mode !== "test" || config.prices))
    throw Error("finance_account");
  return config.account;
}

// A signed event can belong to another application on the same Stripe account.
// Unlike load, peek never writes. It checks finance_sync after account erasure.
export async function knownBillingCustomer(
  config: BillingConfig,
  event: EventRef,
) {
  const account = financeAccount(config, event);
  if (!account) return true; // Legacy monthly sandbox without an invoice book.
  const row = await ledger<ReadState>("peek", {
    account,
    mode: config.mode,
    customer: event.customerId,
  });
  if (isDeepStrictEqual(row, { pending: true })) return false;
  const digest = /^[0-9a-f]{64}$/;
  if (
    row.pending !== undefined ||
    typeof row.owner !== "string" ||
    !digest.test(row.owner) ||
    typeof row.marker !== "string" ||
    !digest.test(row.marker)
  )
    throw Error("finance_scope");
  return true;
}

// Called after the signature check and account resolution. Checkout and
// entitlement sync proceed independently of optional ad measurement.
export async function recordFinance(
  config: BillingConfig,
  event: EventRef,
  stripe: Stripe,
  store: Store = ledger,
) {
  if (!financeAccount(config, event)) return; // old monthly sandbox
  await update(config, stripe, event.customerId, store, false, event);
}

export async function reconcilePage(
  action: "dry-run" | "sync",
  cursor?: string,
  config = billingConfig(),
  store: Store = ledger,
  provider = config ? stripeProvider(config) : null,
) {
  if (
    !config?.account ||
    !provider ||
    (cursor && !/^[a-f0-9]{64}$/.test(cursor))
  )
    throw Error("finance_config");
  await provider.checkAccount();
  const targets = await store<{ customer: string; token: string }[]>(
    "targets",
    {
      mode: config.mode,
      account: config.account,
      after: cursor,
    },
  );
  const result = { ...blank(), customers: 0, next: null as null | string };
  for (const { customer, token } of targets.slice(0, 5)) {
    if (!/^[a-f0-9]{64}$/.test(token) || token <= (cursor ?? ""))
      throw Error("finance_cursor");
    try {
      const row = await update(
        config,
        provider.stripe,
        customer,
        store,
        action === "dry-run",
      );
      for (const field of ["invoices", "pending", "changes", "alerts"] as const)
        result[field] += row[field];
    } catch {
      // Do not advance beyond an error. Re-run the same page after recovery.
      throw Error("finance_page_pending");
    }
    result.customers++;
    cursor = token;
  }
  if (targets.length > 5) result.next = cursor!;
  return result;
}
