import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { createStudioDatabase } from "./studio-database";

test("Stripe · trimestre, reprise après timeout, double onglet et période précédente", async (t) => {
  await createStudioDatabase(t);
  const db = new Pool({ connectionString: process.env.PACO_DATABASE_URL });
  try {
    const query = async (q: string, args: unknown[] = []) =>
      (await db.query(q, args)).rows;
    const one = async (q: string, args: unknown[] = []) =>
      (await query(q, args))[0]?.value;
    const migrate = (file: string) =>
      db.query(readFileSync("supabase/migrations/" + file + ".sql", "utf-8"));
    await query(
      "create function auth.uid() returns uuid language sql as 'select null::uuid'",
    );
    for (const migration of [
      "20260702000100_coach",
      "20260702000200_billing_sync",
      "20261216000600_push",
      "20261216000800_premium",
    ])
      await migrate(migration);
    const [buyer, legacy] = [randomUUID(), randomUUID()];
    await query("insert into auth.users(id) values($1),($2)", [buyer, legacy]);
    await query(
      `insert into public.entitlements(user_id,pilot,customer_id,subscription_id,current_period_end,status)
      values($1,true,'cus_old','sub_old',now()+interval '2 days','active')`,
      [legacy],
    );
    await migrate("20261217000100_stripe_terms");
    assert.equal(
      await one(
        "select pilot and stripe_mode='test' and offer_code='premium_1m' as value from public.entitlements where user_id=$1",
        [legacy],
      ),
      true,
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      assert.equal(
        await one(
          "select has_table_privilege($1,'billing_private.acceptances','select') as value",
          [role],
        ),
        false,
      );
    }

    const lease = (action: string, input: object, mode = "test") =>
      one("select public.billing_checkout($1,$2,$3,$4) as value", [
        buyer,
        mode,
        action,
        input,
      ]);
    const term = { account: "acct_demo", terms: "v1", offer: "premium_3m" };
    await assert.rejects(
      lease("checkout", { ...term, terms: null }, "live"),
      /billing_contract/,
    );
    const [a, b] = await Promise.all([
      lease("checkout", term),
      lease("checkout", term),
    ]);
    const lock = a ?? b;
    assert.equal([a, b].filter(Boolean).length, 1);
    assert.equal(
      await lease("checkout", { ...term, offer: "premium_6m" }),
      null,
    );
    await lease("attach", { lease: lock.lease, customer: "cus_buyer" });
    await lease("release", { lease: lock.lease });
    await assert.rejects(
      lease("checkout", { ...term, offer: "premium_6m" }),
      /billing_offer_pending/,
    );
    await assert.rejects(
      lease("checkout", { ...term, terms: "v2" }),
      /billing_terms_changed/,
    );
    const retry = await lease("checkout", term);
    assert.equal(lock.key, retry.key);
    assert.equal(retry.customerId, "cus_buyer");
    assert.equal(
      await one(
        "select count(*)::int as value from billing_private.acceptances",
      ),
      1,
    );
    await lease("release", { lease: retry.lease });

    const apply = (id: string, revision: number, data: object) =>
      one(
        "select public.sync_billing_state($1,'invoice.paid','cus_buyer',$2,'test',$3) as value",
        [id, revision, data],
      );
    const paid = {
      status: "active",
      subscription_id: "sub_paid",
      invoice_id: "in_one",
      price_id: "price_quarter",
      offer_code: term.offer,
      mode: "test",
      stripe_account: term.account,
      billing_anchor: "2027-01-31T12:00:00Z",
      current_period_start: "2027-01-31T12:00:00Z",
      current_period_end: "2027-04-30T12:00:00Z",
    };
    await assert.rejects(
      apply("evt0", 0, { ...paid, stripe_account: "acct_wrong" }),
      /billing_mode/,
    );
    await assert.rejects(
      apply("evt0", 0, { ...paid, offer_code: "premium_1m" }),
      /billing_unpaid/,
    );
    assert.equal((await apply("evt0", 0, paid)).result, "saved");
    assert.equal((await apply("evt0", 0, paid)).result, "duplicate");
    const renewal = {
      ...paid,
      invoice_id: "in_two",
      current_period_start: paid.current_period_end,
      current_period_end: "2027-07-31T12:00:00Z",
    };
    assert.equal((await apply("evt1", 0, renewal)).result, "conflict");
    assert.equal(
      (
        await apply("evt1", 1, {
          ...renewal,
          status: "past_due",
          invoice_id: null,
        })
      ).result,
      "saved",
    );
    assert.equal(
      await one(
        "select paid_until=$1 and invoice_id='in_one' as value from public.entitlements where user_id=$2",
        [paid.current_period_end, buyer],
      ),
      true,
    );
    assert.equal((await apply("evt2", 2, renewal)).result, "saved");
    await assert.rejects(apply("evt3", 3, paid), /billing_stale/);
    assert.equal(
      await one(
        "select billing_anchor=$1 and offer_code='premium_3m' and invoice_id='in_two' as value from public.entitlements where user_id=$2",
        [paid.billing_anchor, buyer],
      ),
      true,
    );
    assert.equal(
      (
        await apply("evt4", 3, {
          ...renewal,
          status: "past_due",
          invoice_id: null,
          reversed: true,
        })
      ).result,
      "saved",
    );
    assert.equal(
      await one(
        "select paid_until is null as value from public.entitlements where user_id=$1",
        [buyer],
      ),
      true,
    );
    assert.equal(
      (
        await apply("evt5", 4, {
          status: "canceled",
          mode: "test",
          stripe_account: term.account,
          customer_deleted: true,
        })
      ).result,
      "saved",
    );
    assert.equal(
      await one(
        "select customer_id is null and paid_until is null as value from public.entitlements where user_id=$1",
        [buyer],
      ),
      true,
    );
    assert.equal(
      await one("select count(*)::int as value from billing_private.periods"),
      2,
    );
  } finally {
    await db.end();
  }
});
