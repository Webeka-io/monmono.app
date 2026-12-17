import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import type Stripe from "stripe";
import { createStudioDatabase } from "./studio-database";
import { stripeFixture } from "./stripe-fixture";
import {
  invoiceFacts,
  reconcilePage,
  recordFinance,
} from "@/lib/billing/finance";
import { customerSales } from "@/lib/billing/finance-stripe";
import type { BillingConfig } from "@/lib/billing/policy";

test("Registre · reprises, mode, compte Stripe, révision, frais, TVA, avoir et oubli du compte", async (t) => {
  await createStudioDatabase(t);
  const db = new Pool({ connectionString: process.env.PACO_DATABASE_URL });
  try {
    const q = async (sql: string, args: unknown[] = []) =>
      (await db.query(sql, args)).rows;
    const run = async <T>(action: string, input: Record<string, unknown>) =>
      (
        await q("select public.invoice_book($1,$2) as result", [action, input])
      )[0].result as T;
    await q(
      "create function auth.uid() returns uuid language sql as 'select null::uuid';alter table auth.users add column created_at timestamptz not null default now(),add column email_confirmed_at timestamptz",
    );
    for (const name of [
      "20260702000100_coach",
      "20260702000200_billing_sync",
      "20261216000800_premium",
      "20261216001200_meta",
      "20261217000100_stripe_terms",
      "20261217000300_invoices",
    ])
      await q(readFileSync("supabase/migrations/" + name + ".sql", "utf-8"));
    const roles = await q(
      "select role,has_function_privilege(role,'public.invoice_book(text,jsonb)','EXECUTE') rpc,has_schema_privilege(role,'billing_private','USAGE') raw,has_table_privilege(role,'billing_private.sales','SELECT') read from unnest(array['anon','authenticated','service_role']) role",
    );
    for (const r of roles) {
      assert.equal(r.rpc, r.role === "service_role");
      assert.equal(r.raw, false);
      assert.equal(r.read, false);
    }
    const owner = randomUUID(),
      customer = "cus_fixture",
      account = "acct_fixture",
      mode = "test" as const;
    const initial = process.env.STRIPE_ACCOUNT_ID;
    process.env.STRIPE_ACCOUNT_ID = account;
    t.after(() => {
      if (initial) process.env.STRIPE_ACCOUNT_ID = initial;
      else delete process.env.STRIPE_ACCOUNT_ID;
    });
    const config: BillingConfig = {
      mode,
      account,
      price: "price_month",
      product: "prod_plan",
      key: "unusable",
      secret: "",
      origin: "http://127.0.0.1:3000",
      sales: false,
      previousPrices: [],
    };
    const sample = stripeFixture(config, owner, customer);
    const now = Math.floor(Date.now() / 1000);
    const invoice = sample.subscription.latest_invoice;
    const charge = sample.intent.latest_charge;
    Object.assign(charge, {
      payment_intent: sample.intent.id,
      amount_captured: 999,
      captured: true,
    });
    Object.assign(invoice, {
      status_transitions: { paid_at: now - 600 },
      total_excluding_tax: null,
      total_taxes: [],
    });
    let lookups = 0;
    const list = <T>(data: T[]) => ({
      list: async () => ({ data, has_more: false }),
    });
    const refund = {
      charge: charge.id,
      id: "re_one",
      created: now - 200,
      amount: 200,
      currency: "eur",
      status: "succeeded",
    };
    const note = {
      invoice: invoice.id,
      id: "cn_note",
      customer,
      livemode: false,
      amount: 200,
      total: 200,
      post_payment_amount: 200,
      total_excluding_tax: 167,
      total_taxes: [{ amount: 33 }],
      created: now - 100,
      currency: "eur",
      status: "issued",
      type: "post_payment",
      refunds: [{ amount_refunded: 200, refund: refund.id }],
    };
    const stripe = {
      customers: {
        retrieve: async () => {
          lookups++;
          return sample.customer;
        },
      },
      subscriptions: list([sample.subscription]),
      invoices: list([invoice]),
      paymentIntents: { retrieve: async () => sample.intent },
      refunds: list([refund]),
      creditNotes: list([note]),
      disputes: list([]),
    } as unknown as Stripe;
    const provider = { stripe, checkAccount: async () => {} } as ReturnType<
      typeof import("@/lib/billing/stripe").stripeProvider
    >;
    const event = {
      id: "evt_first",
      mode,
      account,
      type: "invoice.paid",
      customerId: customer,
    };
    const dump = () => invoiceFacts(mode, run);
    await recordFinance(config, event, stripe, run);
    assert.equal(lookups, 0); // No Stripe request for an unattached customer.
    assert.equal((await dump()).pending, 1);
    await q("insert into auth.users(id) values($1)", [owner]);
    await q(
      "insert into public.entitlements(user_id,customer_id,stripe_mode,stripe_account) values ($1,$2,$3,$4)",
      [owner, customer, mode, account],
    );
    const dry = await reconcilePage(
      "dry-run",
      undefined,
      config,
      run,
      provider,
    );
    assert.deepEqual(dry, {
      customers: 1,
      invoices: 1,
      changes: 1,
      pending: 0,
      alerts: 0,
      next: null,
    });
    assert.equal((await dump()).invoices.length, 0);
    const send = (id: string) =>
      recordFinance(config, { ...event, id }, stripe, run);
    await Promise.all([
      send("evt_first"),
      send("evt_distinct"),
      send("evt_first"),
    ]);
    const missing = { ...event, objectId: "in_late", id: "evt_delay" };
    await assert.rejects(recordFinance(config, missing, stripe, run));
    assert.equal((await dump()).pending, 1);
    // A retry can reconcile a now visible invoice. A foreign product on the
    // same customer never enters the Mon Mono register.
    const other = structuredClone(invoice);
    other.id = missing.objectId;
    other.lines.data[0].pricing.price_details.product = "prod_other";
    const paged = new Array<string>();
    stripe.invoices = {
      list: async ({ starting_after }: { starting_after?: string }) => {
        paged.push(starting_after ?? "");
        return starting_after
          ? { data: [other], has_more: false }
          : { data: [invoice], has_more: true };
      },
    } as unknown as Stripe["invoices"];
    await recordFinance(config, missing, stripe, run);
    assert.deepEqual(paged, ["", invoice.id]);
    const first = await dump();
    assert.equal(first.invoices.length, 1);
    assert.equal(first.pending, 0);
    assert.equal(first.invoices[0].tax, null);
    assert.equal(first.invoices[0].fee, null);
    assert.equal(first.invoices[0].gross, 999);
    assert.equal(
      first.invoices[0].account,
      createHash("sha256")
        .update("monmono:finance:v1:" + owner)
        .digest("hex"),
    );
    assert(!JSON.stringify(first).includes(owner));
    for (const override of [{ mode: "live" }, { account: "acct_another" }]) {
      assert.deepEqual(
        (
          await run<{ invoices: unknown[] }>("facts", {
            mode,
            account,
            ...override,
          })
        ).invoices,
        [],
      );
    }
    const snapshot = await run<Record<string, unknown>>("peek", {
      mode,
      account,
      customer,
    });
    Object.assign(charge, {
      balance_transaction: {
        source: charge.id,
        currency: "eur",
        amount: 999,
        net: 952,
        fee: 47,
        created: now - 550,
        fee_details: [
          {
            type: "stripe_fee",
            currency: "eur",
            description: "Stripe Billing",
            amount: 7,
          },
        ],
      },
    });
    Object.assign(invoice, {
      total_excluding_tax: 832,
      total_taxes: [{ amount: 167 }],
    });
    await send("evt_fee");
    const [updated] = (await dump()).invoices;
    assert.deepEqual(
      [updated.fee, updated.billing, updated.tax, updated.recurringNet],
      [40, 7, 167, 832],
    );
    assert.deepEqual(
      await run("save", { ...snapshot, mode, account, customer, sales: [] }),
      { conflict: true },
    );
    Object.assign(charge, { balance_transaction: null });
    await send("evt_delayed");
    assert.equal((await dump()).invoices[0].fee, 40);
    charge.amount_refunded = 200;
    Object.assign(invoice, { post_payment_credit_notes_amount: 200 });
    await send("evt_note");
    assert.deepEqual((await dump()).invoices[0].adjustments, [
      {
        id: "re_one",
        gross: 200,
        tax: 33,
        at: new Date(refund.created * 1000).toISOString(),
        kind: "refund",
      },
    ]);
    assert.equal(
      (await reconcilePage("sync", undefined, config, run, provider)).changes,
      0,
    );
    note.amount = 99; // an inconsistent read stays retryable after rights sync.
    await assert.rejects(send("evt_recover"));
    assert.equal((await dump()).pending, 1);
    note.amount = 200;
    await send("evt_recover");
    assert.equal((await dump()).pending, 0);
    charge.amount_refunded = 999;
    refund.amount = 999;
    await send("evt_total");
    assert.equal((await dump()).alerts, 1);
    const context = {
      customer,
      owner: first.invoices[0].account,
      marker: sample.customer.metadata.owner,
    };
    await assert.rejects(
      customerSales(stripe, config, { ...context, marker: "other" }),
    );
    await q("delete from auth.users where id=$1", [owner]);
    assert.equal((await dump()).invoices.length, 1);
    assert.equal(
      (await reconcilePage("sync", undefined, config, run, provider)).invoices,
      1,
    );
    for (let n = 0; n < 6; n++) {
      await q(
        "insert into billing_private.finance_sync(mode,account,customer,owner,marker) values($1,$2,$3,$4,$5)",
        [mode, account, "cus_page" + n, context.owner, context.marker],
      );
    }
    const pageProvider = {
      ...provider,
      stripe: {
        customers: {
          retrieve: async (id: string) => ({ ...sample.customer, id }),
        },
        subscriptions: list([]),
        invoices: list([]),
      },
    } as unknown as typeof provider;
    const firstPage = await reconcilePage(
      "dry-run",
      undefined,
      config,
      run,
      pageProvider,
    );
    assert.equal(firstPage.customers, 5);
    assert.match(firstPage.next!, /^[a-f0-9]{64}$/);
    const lastPage = await reconcilePage(
      "dry-run",
      firstPage.next!,
      config,
      run,
      pageProvider,
    );
    assert.equal(lastPage.customers, 2);
    assert.equal(lastPage.next, null);
    assert.equal(firstPage.pending + lastPage.pending, 1);
    await assert.rejects(
      reconcilePage("sync", undefined, config, run, pageProvider),
    );
    assert.equal((await dump()).invoices.length, 1);
  } finally {
    await db.end();
  }
});
