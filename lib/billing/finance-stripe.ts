import type Stripe from "stripe";
import type { Adjustment, Invoice } from "@/lib/profit/contracts";
import { offerForPrice, type BillingConfig } from "./policy";
import { matchesPrice, ref } from "./stripe-subscription";

export type Capture = { fact: Invoice; charge: string; alert: boolean };
export type CustomerScope = { customer: string; owner: string; marker: string };

function check(v: unknown): asserts v {
  if (!v) throw Error("unverified_financial_fact");
}
function iso(seconds: number) {
  check(Number.isSafeInteger(seconds) && seconds > 0);
  return new Date(seconds * 1000).toISOString();
}
function cents(value: number) {
  check(Number.isSafeInteger(value) && value >= 0);
  return value;
}
// A missing tax is not necessarily a zero-rate supply. Stripe may return the
// gross as total_excluding_tax when the merchant has configured no tax at all.
function tax(value: Stripe.Invoice | Stripe.CreditNote) {
  const net = value.total_excluding_tax;
  const taxes = value.total_taxes?.reduce((n, t) => n + cents(t.amount), 0);
  if (
    net === null ||
    !Number.isSafeInteger(net) ||
    net < 0 ||
    net > value.total
  )
    return null;
  const delta = value.total - net;
  if (taxes !== undefined && taxes !== delta) return null;
  if (
    !delta &&
    !value.total_taxes?.length &&
    !(
      "customer_tax_exempt" in value &&
      ["exempt", "reverse"].includes(value.customer_tax_exempt ?? "")
    )
  )
    return null;
  return delta;
}

// No funding transfers, bank payouts or net amounts are booked as sales.
// Billing is left pending unless a distinct fee line is actually identified.
function fees(charge: Stripe.Charge) {
  const balance = charge.balance_transaction;
  if (!balance || typeof balance === "string")
    return { fee: null, billing: null, feesAt: null };
  check(
    ref(balance.source) === charge.id &&
      balance.currency === "eur" &&
      balance.amount === charge.amount_captured &&
      balance.net + balance.fee === balance.amount,
  );
  const fees = cents(balance.fee);
  const billing = balance.fee_details.filter(
    (f) =>
      f.currency === "eur" &&
      f.type === "stripe_fee" &&
      /^stripe billing(?: fee| fees)?$/i.test(f.description?.trim() ?? ""),
  );
  const separate = billing.reduce((n, f) => n + cents(f.amount), 0);
  check(separate <= fees);
  return {
    fee: fees - separate,
    billing: billing.length ? separate : null,
    feesAt: iso(balance.created),
  };
}

// Iterate the complete history of a SINGLE associated Stripe customer. Never
// rely on the current price or latest invoice to reconstruct earlier periods.
async function pages<T extends { id: string }>(
  read: (page: {
    limit: 100;
    starting_after?: string;
  }) => Promise<Stripe.ApiList<T>>,
) {
  const all: T[] = [];
  const seen = new Set<string>();
  let cursor: string | undefined;
  for (;;) {
    const page = await read({
      limit: 100,
      ...(cursor && { starting_after: cursor }),
    });
    for (const entry of page.data) {
      check(entry.id && !seen.has(entry.id));
      all.push(entry);
      seen.add(entry.id);
    }
    if (page.has_more === false) return all;
    check(page.has_more === true && page.data.length && all.length < 10000);
    cursor = page.data.at(-1)!.id;
  }
}

// A Stripe refund linked to a credit note represents ONE deduction. Preserve
// the cash date and use the note's tax evidence only when the amounts match.
export async function adjustments(
  stripe: Stripe,
  charge: Stripe.Charge,
  invoice: Stripe.Invoice,
) {
  const entries: Adjustment[] = [];
  const refunds = new Map<string, Adjustment>();
  let alert = false;
  if (charge.amount_refunded > 0) {
    const data = await pages<Stripe.Refund>((p) =>
      stripe.refunds.list({ charge: charge.id, ...p }),
    );
    for (const r of data) {
      check(
        ref(r.charge) === charge.id &&
          r.currency === "eur" &&
          /^re_/.test(r.id),
      );
      if (r.status !== "succeeded") continue;
      const item: Adjustment = {
        id: r.id,
        at: iso(r.created),
        kind: "refund",
        gross: cents(r.amount),
        tax: null,
      };
      refunds.set(r.id, item);
      entries.push(item);
    }
    check(entries.reduce((n, r) => n + r.gross, 0) === charge.amount_refunded);
  }
  if (invoice.post_payment_credit_notes_amount) {
    const notes = await pages<Stripe.CreditNote>((p) =>
      stripe.creditNotes.list({ invoice: invoice.id, ...p }),
    );
    let total = 0;
    const matched = new Map<string, number>();
    for (const note of notes) {
      if (note.status === "void") continue;
      check(
        note.status === "issued" &&
          note.livemode === charge.livemode &&
          ref(note.invoice) === invoice.id &&
          ref(note.customer) === ref(charge.customer) &&
          note.currency === "eur" &&
          note.type === "post_payment" &&
          note.amount === note.post_payment_amount,
      );
      total += cents(note.amount);
      let residual = note.amount;
      for (const row of note.refunds) {
        const id = ref(row.refund);
        const item = id && refunds.get(id);
        check(id && item);
        const linked = cents(row.amount_refunded);
        const allocated = (matched.get(id) ?? 0) + linked;
        check(allocated <= item.gross);
        matched.set(id, allocated);
        residual -= linked;
        if (linked === item.gross && note.total === linked)
          item.tax = tax(note);
      }
      check(residual >= 0);
      if (residual)
        entries.push({
          id: note.id,
          at: iso(note.created),
          gross: residual,
          tax: residual === note.total ? tax(note) : null,
          kind: "credit",
        });
    }
    check(total === invoice.post_payment_credit_notes_amount);
  }
  const deducted = entries.reduce((n, a) => n + a.gross, 0);
  check(deducted <= charge.amount_captured);
  if (charge.disputed) {
    const disputes = await pages<Stripe.Dispute>((p) =>
      stripe.disputes.list({ charge: charge.id, ...p }),
    );
    check(disputes.length);
    for (const d of disputes) {
      check(
        d.livemode === charge.livemode &&
          ref(d.charge) === charge.id &&
          d.currency === "eur",
      );
      entries.push({
        kind: "dispute",
        id: d.id,
        gross: cents(d.amount),
        tax: null,
        at: iso(d.created),
      });
      // Disputes stay distinct from sales refunds. Never infer a refund
      // or its VAT from a provisional hold or an issuer's decision.
      if (d.status !== "won" && d.status !== "warning_closed") alert = true;
    }
  }
  return { entries, alert, deducted };
}

async function verifiedCharge(stripe: Stripe, invoice: Stripe.Invoice) {
  const txs = invoice.payments?.data.filter((p) => p.status === "paid");
  const tx = txs?.[0];
  const id = ref(tx?.payment.payment_intent);
  check(
    invoice.payments?.has_more === false &&
      txs?.length === 1 &&
      tx &&
      tx.payment.type === "payment_intent" &&
      id &&
      /^pi_/.test(id) &&
      tx.currency === "eur" &&
      tx.amount_paid === invoice.amount_paid &&
      tx.livemode === invoice.livemode,
  );
  const payment = await stripe.paymentIntents.retrieve(id, {
    expand: ["latest_charge.balance_transaction"],
  });
  const charge = payment.latest_charge;
  check(
    payment.id === id &&
      payment.status === "succeeded" &&
      payment.currency === "eur" &&
      payment.amount_received === invoice.amount_paid &&
      payment.livemode === invoice.livemode &&
      ref(payment.customer) === ref(invoice.customer) &&
      charge &&
      typeof charge !== "string" &&
      ref(charge.customer) === ref(invoice.customer) &&
      ref(charge.payment_intent) === payment.id &&
      /^ch_/.test(charge.id) &&
      charge.status === "succeeded" &&
      charge.paid &&
      charge.captured === true &&
      charge.livemode === invoice.livemode &&
      charge.amount_captured === invoice.amount_paid &&
      charge.currency === "eur" &&
      cents(charge.amount_refunded) <= invoice.amount_paid,
  );
  return charge;
}

export async function customerSales(
  stripe: Stripe,
  cfg: BillingConfig,
  scope: CustomerScope,
  paidInvoice?: string,
): Promise<Capture[]> {
  const { customer, owner, marker } = scope;
  const live = cfg.mode === "live";
  const app = "monmono-" + cfg.mode + "-v2";
  const holder = await stripe.customers.retrieve(customer);
  check(holder.id === customer);
  const legacy =
    !holder.deleted &&
    !live &&
    holder.metadata.app === "monmono-test-v1" &&
    !holder.metadata.owner;
  check(
    holder.deleted ||
      (holder.livemode === live &&
        (legacy ||
          (holder.metadata.app === app && holder.metadata.owner === marker))),
  );
  const subscriptions = await pages<Stripe.Subscription>((p) =>
    stripe.subscriptions.list({ customer, status: "all", ...p }),
  );
  const invoices = await pages<Stripe.Invoice>((p) =>
    stripe.invoices.list({ customer, expand: ["data.payments"], ...p }),
  );
  // Do not acknowledge a payment that is still absent from the customer
  // history. A later delivery will retry independently from Premium access.
  if (paidInvoice)
    check(invoices.some((i) => i.id === paidInvoice && i.status === "paid"));
  const captures: Capture[] = [];
  for (const invoice of invoices) {
    if (invoice.status !== "paid" || !invoice.amount_paid) continue;
    const id = ref(invoice.parent?.subscription_details?.subscription);
    const line = invoice.lines.data[0];
    const pricing = line?.pricing?.price_details;
    const price = ref(pricing?.price);
    // Keep an unrelated product on the same Stripe account out of Mon Mono.
    if (!price || pricing?.product !== cfg.product) continue;
    const code = offerForPrice(cfg, price);
    const sub = subscriptions.find((s) => s.id === id);
    const item = sub?.items.data[0];
    check(
      id &&
        sub &&
        code &&
        item &&
        ref(sub.customer) === customer &&
        sub.livemode === live &&
        sub.items.has_more === false &&
        sub.items.data.length === 1 &&
        item.quantity === 1 &&
        item.price.id === price &&
        matchesPrice(item.price, cfg) &&
        ((legacy && !sub.metadata.app && !sub.metadata.owner) ||
          (sub.metadata.app === app &&
            sub.metadata.owner === marker &&
            sub.metadata.price === price)),
    );
    check(
      invoice.livemode === live &&
        ref(invoice.customer) === customer &&
        invoice.currency === "eur" &&
        invoice.amount_paid === invoice.total &&
        !invoice.amount_paid_off_stripe &&
        invoice.amount_remaining === 0 &&
        invoice.lines.has_more === false &&
        invoice.lines.data.length === 1 &&
        line.quantity === 1 &&
        line.parent?.subscription_item_details?.subscription_item === item.id &&
        line.parent.subscription_item_details.proration === false &&
        line.period.start < line.period.end,
    );
    const charge = await verifiedCharge(stripe, invoice);
    const { entries, alert, deducted } = await adjustments(
      stripe,
      charge,
      invoice,
    );
    const latest = ref(sub.latest_invoice) === invoice.id;
    const pending =
      !latest && ["past_due", "unpaid"].includes(sub.status)
        ? invoices.find(
            (i) =>
              i.id === ref(sub.latest_invoice) &&
              i.attempted &&
              i.status !== "paid",
          )
        : null;
    const taxAmount = tax(invoice);
    const fact: Invoice = {
      id: invoice.id,
      subscription: id,
      account: owner,
      offer: code,
      gross: cents(invoice.amount_paid),
      tax: taxAmount,
      // There are no voluntary one-off discounts in launch Checkout.
      recurringNet:
        taxAmount === null || invoice.total_discount_amounts?.length
          ? null
          : invoice.total - taxAmount,
      at: iso(invoice.status_transitions.paid_at!),
      start: iso(line.period.start),
      end: iso(line.period.end),
      adjustments: entries,
      ...fees(charge),
      cancelRequested: sub.canceled_at ? iso(sub.canceled_at) : null,
      canceled: sub.ended_at ? iso(sub.ended_at) : null,
      failed: pending?.status_transitions.finalized_at
        ? iso(pending.status_transitions.finalized_at)
        : null,
    };
    captures.push({
      fact,
      charge: charge.id,
      alert:
        alert ||
        (deducted === invoice.amount_paid &&
          sub.status === "active" &&
          !sub.cancel_at &&
          !sub.cancel_at_period_end),
    });
  }
  return captures;
}
