import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { createStudioDatabase } from "./studio-database";

test("Premium · verrous, facture, demande durable et courriel unique sur base isolée", async (t) => {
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
    await migrate("20260702000100_coach");
    await migrate("20260702000200_billing_sync");
    await migrate("20261216000600_push");
    const [a, b, c, legacy] = [
      randomUUID(),
      randomUUID(),
      randomUUID(),
      randomUUID(),
    ];
    await query("insert into auth.users(id) select unnest($1::uuid[])", [
      [a, b, c, legacy],
    ]);
    await query(
      `insert into public.entitlements(user_id,customer_id,subscription_id,current_period_end,status)
      values($1,'cus_old','sub_old',now()+interval '2 days','active')`,
      [legacy],
    );
    await migrate("20261216000800_premium");
    assert.equal(
      await one(
        "select stripe_mode='test' and paid_until=current_period_end and paid_from is null as value from public.entitlements where user_id=$1",
        [legacy],
      ),
      true,
    );
    for (const role of ["anon", "authenticated"]) {
      assert.equal(
        await one(
          "select has_table_privilege($1,'public.billing_requests','select') as value",
          [role],
        ),
        false,
      );
      assert.equal(
        await one(
          "select has_table_privilege($1,'public.billing_failures','select') as value",
          [role],
        ),
        false,
      );
      assert.equal(
        await one(
          "select has_table_privilege($1,'public.entitlements','update') as value",
          [role],
        ),
        false,
      );
      assert.equal(
        await one(
          "select bool_or(has_function_privilege($1,oid,'execute')) as value from pg_proc where pronamespace='public'::regnamespace and proname ~ '^(billing_|sync_billing)'",
          [role],
        ),
        false,
      );
    }
    const checkout = (
      user: string,
      action: string,
      input: object = {},
      mode = "test",
    ) =>
      one("select public.billing_checkout($1,$2,$3,$4) as value", [
        user,
        mode,
        action,
        input,
      ]);
    const [x, y] = await Promise.all(
      [0, 1].map(() => checkout(a, "checkout", { context: "voice" })),
    );
    assert.equal([x, y].filter(Boolean).length, 1);
    const lease = (x ?? y).lease;
    assert.equal(await checkout(a, "delete"), null);
    await assert.rejects(
      checkout(a, "attach", { customer: "cus_A", lease: randomUUID() }),
    );
    await checkout(a, "attach", { lease, customer: "cus_A" });
    await assert.rejects(checkout(a, "attach", { lease, customer: "cus_B" }));
    await checkout(a, "release", { lease });
    await assert.rejects(checkout(a, "checkout", {}, "live"));
    const next = await checkout(a, "checkout", { context: "voice" });
    assert.equal(next.key, (x ?? y).key);
    await checkout(a, "release", { lease });
    assert.equal(await checkout(a, "checkout"), null);
    await checkout(a, "release", next);
    for (const user of [b, c]) {
      const hold = await checkout(user, "checkout");
      await assert.rejects(
        checkout(user, "attach", { ...hold, customer: "cus_A" }),
      );
      await checkout(user, "attach", {
        ...hold,
        customer: user === b ? "cus_B" : "cus_C",
      });
      await checkout(user, "release", hold);
    }
    const limit = () =>
      one("select public.billing_limit($1,'checkout',1) as value", [a]);
    assert.deepEqual((await Promise.all([limit(), limit()])).sort(), [
      false,
      true,
    ]);
    const paid = {
      subscription_id: "sub_A",
      status: "active",
      invoice_id: "in_A",
      price_id: "price_A",
      mode: "test",
      current_period_start: "2031-02-17T00:00:00Z",
      current_period_end: "2031-03-17T00:00:00Z",
    };
    const sync = (
      revision: number,
      input: object = paid,
      id: string = randomUUID(),
      customer = "cus_A",
    ) =>
      one(
        "select public.sync_billing_state($1,'invoice.paid',$2,$3,'test',$4) as value",
        [id, customer, revision, input],
      );
    const event = randomUUID();
    const results = await Promise.all([
      sync(0, paid, event),
      sync(0, paid, event),
    ]);
    assert.deepEqual(results.map((r) => r.result).sort(), [
      "duplicate",
      "saved",
    ]);
    assert.equal(results.find((r) => r.result === "saved").activation, "voice");
    assert.equal((await sync(0)).result, "conflict");
    await assert.rejects(sync(1, { ...paid, mode: "live" }));
    await assert.rejects(sync(1, { ...paid, invoice_id: null }));
    await assert.rejects(
      sync(0, { ...paid, subscription_id: "sub_B" }, randomUUID(), "cus_B"),
    );
    assert.equal(await checkout(a, "checkout"), null);
    const deletion = await checkout(a, "delete");
    assert.equal(deletion.customerId, "cus_A");
    await checkout(a, "release", deletion);
    assert.equal((await sync(1)).activation, null);
    const select = async () =>
      (
        await query("select * from public.entitlements where user_id=$1", [a])
      )[0];
    const grace = {
      ...paid,
      status: "past_due",
      invoice_id: null,
      current_period_start: paid.current_period_end,
      current_period_end: "2031-04-17T00:00:00Z",
    };
    await sync(2, grace);
    assert.equal(
      (await select()).paid_until.getTime(),
      Date.parse(paid.current_period_end),
    );
    assert.equal((await select()).invoice_id, "in_A");
    await sync(3, paid);
    const change = (kind = "cancel") =>
      one("select public.billing_request($1,'test',$2,'sub_A',$3) as value", [
        a,
        kind,
        paid.current_period_end,
      ]);
    const [request, replay] = await Promise.all([change(), change()]);
    assert.equal(request.id, replay.id);
    assert.equal(request.status, "pending");
    await assert.rejects(change("reactivate"));
    const check = (action: string, state?: string, attempt?: number) =>
      one("select public.billing_followup($1,$2,$3,$4) as value", [
        request.id,
        action,
        state,
        attempt,
      ]);
    await check("check", "retry");
    assert.equal((await change()).status, "pending");
    assert.equal(await check("claim"), null);
    const scheduled = {
      ...paid,
      cancel_at_period_end: true,
      cancel_at: paid.current_period_end,
    };
    await sync(4, scheduled);
    await sync(5, scheduled);
    assert.equal((await change()).status, "confirmed");
    const claims = await Promise.all([check("claim"), check("claim")]);
    assert.equal(claims.filter(Boolean).length, 1);
    await check("finish", "queued", 1);
    assert.equal((await check("claim")).email_attempts, 2);
    await check("finish", "unknown", 1);
    await check("finish", "simulated", 2);
    assert.equal(await check("claim"), null);
    assert.equal((await change()).email_state, "simulated");
    await change("reactivate");
    await sync(6, paid);
    assert.equal((await change("reactivate")).status, "confirmed");
    assert.equal(
      (await select()).paid_until.getTime(),
      Date.parse(paid.current_period_end),
    );
    await sync(7, scheduled);
    assert.equal(
      (await one("select public.billing_diagnostics('test') as value")).emails,
      1,
    );
    await query(
      "select public.billing_failure('evt_error','invoice.paid','cus_A','test')",
    );
    assert.equal(
      (await one("select public.billing_diagnostics('test') as value"))
        .failures,
      1,
    );
    await sync(8, scheduled, "evt_error");
    assert.equal(
      (await one("select public.billing_diagnostics('test') as value"))
        .failures,
      0,
    );
    await query("delete from auth.users where id=$1", [a]);
    assert.equal(
      await one(
        "select count(*)::int as value from public.billing_requests where user_id=$1",
        [a],
      ),
      0,
    );
  } finally {
    await db.end();
  }
});
