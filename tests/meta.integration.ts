import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Pool } from "pg";
import { createStudioDatabase } from "./studio-database";

const digest = () => randomBytes(32).toString("hex");
const context = {
  url: "/premium",
  amount: 2499,
  ua: "Mozilla/5.0 (Fixture)",
  fbp: "fb.1.1780000000000.1234567890",
  fbc: "fb.1.1780000000000.Real_Click-Fixture",
};

test("Meta · consentement, actions confirmées, historique Premium et file privée sans appel réseau", async (t) => {
  await createStudioDatabase(t);
  const db = new Pool({ connectionString: process.env.PACO_DATABASE_URL });
  const run = async (q: string, args: unknown[] = []) =>
    (await db.query(q, args)).rows;
  const action = async (name: string, input: Record<string, unknown> = {}) =>
    (
      await run("select public.marketing_action($1,$2) as result", [
        name,
        input,
      ])
    )[0].result;
  const migrate = async (name: string) =>
    db.query(readFileSync("supabase/migrations/" + name + ".sql", "utf-8"));
  try {
    await run(
      "create function auth.uid() returns uuid language sql as 'select null::uuid'",
    );
    await run(
      "alter table auth.users add column created_at timestamptz not null default clock_timestamp(), add column email_confirmed_at timestamptz",
    );
    await migrate("20260702000100_coach");
    await migrate("20260702000200_billing_sync");
    await migrate("20261216000800_premium");
    await migrate("20261216001200_meta");
    await run("alter table public.entitlements add column stripe_account text");
    await migrate("20261217000300_invoices");
    const roles = await run(`select role,
       has_function_privilege(role,'public.marketing_action(text,jsonb)','execute') as rpc,
       has_schema_privilege(role,'marketing_private','usage') as internal,
       has_table_privilege(role,'marketing_private.contexts','select') as identifiers
       from unnest(array['anon','authenticated','service_role']) role`);
    for (const row of roles) {
      assert.equal(row.rpc, row.role === "service_role");
      assert.equal(row.internal, false);
      assert.equal(row.identifiers, false);
    }
    const registration = async (confirmed = false) => {
      const user = randomUUID(),
        ref = digest();
      const choice = await action("consent", { ref, choice: "accepted" });
      assert.equal(choice.choice, "accepted");
      await run(
        "insert into auth.users(id,email_confirmed_at) values($1,case when $2 then clock_timestamp() end)",
        [user, confirmed],
      );
      return { user, ref };
    };
    const accepted = async (job: { id: string; lease: string }) => {
      const lease = { id: job.id, lease: job.lease };
      assert.equal(await action("check", lease), true);
      await action("finish", {
        ...lease,
        state: "accepted",
        reason: "accepted",
      });
      assert.equal(await action("check", lease), false);
    };

    // Refusal retains only the decision. Expired and malformed contexts
    // are never used as attribution for another window or account.
    assert.deepEqual(await action("read", { ref: digest() }), {
      choice: "unknown",
      at: null,
    });
    const a = await registration(),
      b = await registration(true);
    const refused = digest();
    assert.equal(
      (
        await action("consent", {
          ref: refused,
          user: a.user,
          choice: "refused",
        })
      ).choice,
      "refused",
    );
    const choices = await run(
      "select owner,expires_at=issued_at+interval '6 months' as duration from marketing_private.choices where ref=$1",
      [refused],
    );
    assert.deepEqual(choices, [{ owner: null, duration: true }]);
    await action("register", { ...a, ...context, ref: refused });
    await action("register", { ...a, ...context });
    assert.equal(await action("claim"), null);
    assert.equal((await action("maintenance")).registrationPending, 1);
    await run(
      "update auth.users set email_confirmed_at=clock_timestamp() where id=$1",
      [a.user],
    );
    await Promise.all([
      action("confirm", { user: a.user }),
      action("confirm", { user: a.user }),
      action("maintenance"),
    ]);
    const signup = await action("claim");
    assert.equal(signup.event_name, "CompleteRegistration");
    assert.notEqual(signup.event_id, signup.id);
    assert.equal(signup.fbp, context.fbp);
    assert.equal(signup.fbc, context.fbc);
    assert.equal(signup.ua, context.ua);
    assert.ok(Number.isInteger(signup.event_time));
    assert.ok(!JSON.stringify(signup).includes(a.user));
    await accepted(signup);
    await action("register", { ...a, ...context });
    await action("confirm", { user: a.user });
    assert.equal(await action("claim"), null);
    await action("register", { ...b, ...context });
    assert.equal((await action("maintenance")).queued, 1);
    await accepted(await action("claim"));
    const old = await registration(true);
    await run(
      "update auth.users set created_at=now()-interval '5 minutes' where id=$1",
      [old.user],
    );
    await action("register", { ...old, ...context });
    assert.equal(await action("claim"), null);

    const session = digest();
    const checkout = {
      ...context,
      ...a,
      session,
      created: new Date().toISOString(),
    };
    await action("checkout", { ...checkout, created: undefined });
    await action("checkout", {
      ...checkout,
      created: new Date(Date.now() - 10000).toISOString(),
    });
    await action("checkout", {
      ...checkout,
      created: new Date(Date.now() + 31000).toISOString(),
    });
    await action("checkout", {
      ...checkout,
      session: digest(),
      fbp: "invalid",
      fbc: null,
    });
    await action("checkout", {
      ...checkout,
      session: digest(),
      url: "/premium?token=forbidden",
    });
    assert.equal(await action("claim"), null);
    await Promise.all([
      action("checkout", checkout),
      action("checkout", checkout),
    ]);
    const jobs = await Promise.all([action("claim"), action("claim")]);
    assert.equal(jobs.filter(Boolean).length, 1);
    const job = jobs.find(Boolean);
    assert.equal(job.event_name, "InitiateCheckout");
    assert.equal(job.amount, 2499);
    assert.ok(!JSON.stringify(job).includes(session));
    const retry = async (job: { id: string; lease: string }) => {
      const receipt = { id: job.id, lease: job.lease };
      await action("finish", {
        ...receipt,
        state: "retry",
        reason: "rate_limited",
      });
      assert.equal(await action("check", receipt), false);
      assert.equal(await action("claim"), null);
      await run("update marketing_private.queue set due_at=now() where id=$1", [
        job.id,
      ]);
      return action("claim");
    };
    const retried = await retry(job);
    assert.equal(retried.event_id, job.event_id);
    assert.notEqual(retried.lease, job.lease);
    assert.equal(retried.attempts, 2);
    await action("finish", {
      id: job.id,
      lease: job.lease,
      state: "failed",
      reason: "bad_request",
    });
    await accepted(retried);
    await action("checkout", checkout);
    assert.equal(await action("claim"), null);

    // Simulate the verified Stripe side with the real local Premium RPC.
    const customer = "cus_" + digest(),
      subscription = "sub_" + digest(),
      invoice = "in_" + digest();
    await run(
      "insert into public.entitlements(user_id,customer_id,stripe_mode) values($1,$2,'live')",
      [a.user, customer],
    );
    const proof = {
      amount: 2499,
      user: a.user,
      session,
      invoice,
      paid_at: (
        await run("select clock_timestamp() as stamp")
      )[0].stamp.toISOString(),
    };
    const activate = async (
      status: string,
      invoiceId: string,
      sub = subscription,
    ) => {
      const snapshot = {
        status,
        mode: "live",
        subscription_id: sub,
        current_period_start: proof.paid_at,
        current_period_end: new Date(
          Date.parse(proof.paid_at) + 30 * 86400000,
        ).toISOString(),
        invoice_id: invoiceId,
        price_id: "price_fixture",
        cancel_at_period_end: false,
      };
      const response = await run(
        `select public.sync_billing_state($1,'invoice.paid',$2,sync_revision,'live',$3) as r
        from public.entitlements where user_id=$4`,
        ["evt_" + digest(), customer, snapshot, a.user],
      );
      assert.equal(response[0].r.result, "saved");
    };
    await activate("incomplete", invoice);
    await action("subscribe", proof);
    assert.deepEqual(await action("candidates"), []);
    assert.equal(await action("claim"), null);
    await activate("active", invoice);
    await action("subscribe", { ...proof, invoice: "in_other" });
    await action("subscribe", { ...proof, session: digest() });
    await action("subscribe", { ...proof, user: b.user });
    assert.equal(await action("claim"), null);
    assert.deepEqual(await action("candidates"), [
      { user: a.user, customer, subscription, invoice },
    ]);
    assert.deepEqual(await action("candidates", { after: a.user }), []);
    await action("subscribe", { ...proof, amount: 999 });
    assert.equal(await action("claim"), null);
    await Promise.all([action("subscribe", proof), action("subscribe", proof)]);
    const acquisition = await action("claim");
    assert.equal(acquisition.event_name, "Subscribe");
    assert.equal(acquisition.amount, 2499);
    assert.equal(
      acquisition.event_time,
      Math.floor(Date.parse(proof.paid_at) / 1000),
    );
    for (const secret of [
      invoice,
      subscription,
      customer,
      a.user,
      a.ref,
      session,
    ]) {
      assert.ok(!JSON.stringify(acquisition).includes(secret));
    }
    await accepted(acquisition);
    const attributed = async () =>
      (
        await run(
          "select count(*)::int as n from marketing_private.attribution where ref=$1 and invoice_hash=encode(sha256(convert_to($2,'UTF8')),'hex')",
          [a.ref, invoice],
        )
      )[0].n;
    assert.equal(await attributed(), 1);

    await activate("active", invoice);
    await action("subscribe", proof);
    assert.equal(await action("claim"), null);
    assert.deepEqual(await action("candidates"), []);

    // Simulate a customer acquired without attribution. Even if markers
    // have been purged, a renewed or returning subscriber is not a new sale.
    await run("delete from marketing_private.seen where owner=$1", [a.user]);
    const returned = { ...checkout, session: digest() };
    await action("checkout", returned);
    await accepted(await action("claim"));
    const renewed = "in_" + digest();
    await activate("canceled", invoice);
    await activate("active", renewed, "sub_" + digest());
    await action("subscribe", {
      ...proof,
      invoice: renewed,
      session: returned.session,
    });
    assert.deepEqual(await action("candidates"), []);
    assert.equal(await action("claim"), null);

    // Revocation and switching accounts invalidate leased work as well as
    // pending context, without writing to Premium or student data.
    const another = {
      ...context,
      ...b,
      session: digest(),
      created: new Date().toISOString(),
    };
    await action("checkout", another);
    const inFlight = await action("claim");
    await action("revoke", { ref: b.ref });
    assert.equal(
      await action("check", { id: inFlight.id, lease: inFlight.lease }),
      false,
    );
    assert.equal((await action("read", { ref: b.ref })).choice, "unknown");
    const replacement = digest();
    await action("consent", {
      ref: replacement,
      user: b.user,
      choice: "accepted",
    });
    await action("checkout", { ...another, ref: replacement });
    assert.equal(await action("claim"), null);
    await action("checkout", {
      ...another,
      ref: replacement,
      session: digest(),
      // A new checkout starts after renewed consent, even across a second boundary.
      created: new Date().toISOString(),
    });
    assert.equal((await action("maintenance")).queued, 1);
    assert.equal(
      (await action("read", { ref: replacement, user: a.user })).choice,
      "unknown",
    );
    assert.equal(await action("claim"), null);
    await action("consent", {
      ref: digest(),
      previous: a.ref,
      choice: "refused",
    });
    assert.equal(
      (
        await run("select count(*)::int as n from marketing_private.contexts")
      )[0].n,
      0,
    );
    assert.equal(
      (
        await run("select status from public.entitlements where user_id=$1", [
          a.user,
        ])
      )[0].status,
      "active",
    );

    // A payment may be verified after the original browser withdrew.
    // The local paid grant still succeeds but even a correct proof cannot
    // recreate the abandoned session or acquire a different device.
    const d = await registration(true);
    const removed = {
      ...context,
      ...d,
      session: digest(),
      created: new Date().toISOString(),
    };
    await action("checkout", removed);
    await action("revoke", { ref: d.ref });
    const secondCustomer = "cus_" + digest(),
      secondInvoice = "in_" + digest();
    await run(
      "insert into public.entitlements(user_id,customer_id,stripe_mode) values($1,$2,'live')",
      [d.user, secondCustomer],
    );
    const paymentAt = (
      await run("select clock_timestamp() as stamp")
    )[0].stamp.toISOString();
    const [entitlement] = await run(
      "select public.sync_billing_state($1,'invoice.paid',$2,0,'live',$3) as state",
      [
        "evt_" + digest(),
        secondCustomer,
        {
          mode: "live",
          status: "active",
          subscription_id: "sub_" + digest(),
          invoice_id: secondInvoice,
          current_period_start: paymentAt,
          current_period_end: new Date(
            Date.parse(paymentAt) + 30 * 86400000,
          ).toISOString(),
          price_id: "price_fixture",
        },
      ],
    );
    assert.equal(entitlement.state.result, "saved");
    await action("subscribe", {
      user: d.user,
      session: removed.session,
      invoice: secondInvoice,
      paid_at: paymentAt,
    });
    assert.equal(await action("claim"), null);
    assert.deepEqual(await action("candidates"), []);

    const c = await registration(true);
    await action("checkout", {
      ...context,
      ...c,
      session: digest(),
      created: new Date().toISOString(),
    });
    const stale = await action("claim");
    await run(
      "update marketing_private.queue set lease_until=now() where id=$1",
      [stale.id],
    );
    assert.equal(await action("claim"), null);
    await run("update marketing_private.queue set due_at=now() where id=$1", [
      stale.id,
    ]);
    let attempt = await action("claim");
    for (let n = 2; n <= 5; n++) {
      assert.equal(attempt.attempts, n);
      assert.equal(attempt.event_id, stale.event_id);
      attempt = await retry(attempt);
    }
    assert.equal(attempt, null);
    await action("checkout", {
      ...context,
      ...c,
      session: digest(),
      created: new Date().toISOString(),
    });
    await run(
      "update marketing_private.choices set issued_at=now()-interval '1 year',expires_at=now() where ref=$1",
      [c.ref],
    );
    assert.equal(await action("claim"), null);
    await action("skip", { reason: "never store this free text" });
    const z = await registration(true);
    await action("checkout", {
      ...context,
      ...z,
      session: digest(),
      created: new Date().toISOString(),
    });
    const deleted = await action("claim");
    await run("delete from auth.users where id=$1", [z.user]);
    assert.equal(
      await action("check", { id: deleted.id, lease: deleted.lease }),
      false,
    );
    assert.equal((await action("read", { ref: z.ref })).choice, "unknown");

    await action("revoke", { ref: a.ref });
    assert.equal(await attributed(), 0);
    const report = await action("maintenance");
    assert.equal(report.queued, 0);
    assert.equal(report.leased, 0);
    assert.equal(report.failed, 1);
    assert.equal(report.accepted, 5);
    assert.equal(report.retry, 5);
    assert.ok(report.skipped > 0);
    assert.ok(!JSON.stringify(report).includes("never store"));
    await run("delete from auth.users where id=$1", [c.user]);
    assert.equal(
      (
        await run(
          "select count(*)::int as n from marketing_private.seen where owner=$1",
          [c.user],
        )
      )[0].n,
      0,
    );
  } finally {
    await db.end();
  }
});
