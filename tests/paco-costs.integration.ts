import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Pool } from "pg";
import { createStudioDatabase } from "./studio-database";

test("Base neuve · budgets cumulés et par mois, incidents facturés et rétractation", async (t) => {
  await createStudioDatabase(t, true);
  const sql = new Pool({
    connectionString: process.env.PACO_DATABASE_URL,
    max: 8,
  });
  const admin = randomUUID(),
    user = randomUUID(),
    editor = randomUUID();
  const caps = { global: 50000, text: 50000, voice: 60000, audio: 0 };
  const grants = { openai: 80000, eleven: 3000, voice: 100000 };
  const action = async (name: string, input: object = {}, contract = false) =>
    (
      await sql.query(
        "select public." +
          (contract ? "contract_action" : "paco_cost_action") +
          "('test',$1,$2) result",
        [name, { user, caps, grants, ...input }],
      )
    ).rows[0].result;
  const reserve = (extra: object = {}) =>
    action("reserve", {
      operation: randomUUID(),
      vendor: "openai",
      model: "gpt-4.1-mini",
      currency: "USD",
      max: 50000,
      feature: "chat",
      bucket: "text",
      tier: "trial",
      ...extra,
    });
  try {
    await sql.query("insert into auth.users(id) values($1),($2),($3)", [
      admin,
      user,
      editor,
    ]);
    await sql.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin'),($2,'editor')",
      [admin, editor],
    );
    for (const role of ["anon", "authenticated"]) {
      for (const fn of ["contract_action", "paco_cost_action"]) {
        const { rows } = await sql.query(
          "select has_function_privilege($1,$2,'EXECUTE') permitted",
          [role, "public." + fn + "(text,text,jsonb)"],
        );
        assert.equal(rows[0].permitted, false);
      }
    }
    assert.equal((await reserve()).reason, "price");
    const rate = {
      user: admin,
      source: "simulation",
      fx: 1000000,
      input: 400000,
      cached: 100000,
      output: 1600000,
      audio: 3000000,
      transcript: 5000000,
      credit: 1000,
      covered: false,
      effective: new Date().toISOString(),
    };
    await assert.rejects(
      action("price", { ...rate, user: editor }),
      /admin_required/,
    );
    await action("price", rate);
    assert.deepEqual(await action("available"), {
      text: true,
      audio: false,
      voice: false,
    });
    assert.equal(
      (await reserve({ bucket: "audio", feature: "transcribe" })).reason,
      "closed",
    );
    const operation = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 8 }, () => reserve({ operation })),
    );
    const accepted = results.filter((a) => a.ok);
    assert.equal(accepted.length, 1);
    const id = accepted[0].id;
    const dashboard = () => action("dashboard", { user: admin });
    await assert.rejects(
      action("dashboard", { user: editor }),
      /admin_required/,
    );
    assert.equal((await dashboard()).totals[0].pending, 50000);
    assert.equal((await action("available")).text, false);
    assert.equal((await action("settle", { id })).reason, "unknown");
    await action("settle", { id, input: 10000, cached: 2000, output: 1000 });
    assert.equal((await dashboard()).totals[0].spent, 5000);
    assert.equal(
      (await reserve({ operation, max: 10000 })).reason,
      "duplicate",
    );
    await assert.rejects(reserve({ max: 40000 }), /grant_limit/);
    assert.equal((await dashboard()).unresolved.length, 1);
    assert.equal(
      (
        await sql.query(
          "select hits from studio.paco_limits where key='coach:v1:openai'",
        )
      ).rows[0].hits,
      50000,
    );
    assert.equal((await dashboard()).alerts.length, 6);
    await action("reconcile", { user: admin, id, actual: 6100 });
    await assert.rejects(
      action("reconcile", { user: admin, id, actual: 3100 }),
      /invalid_reconciliation/,
    );
    const report = await action("report", {
      from: "2000-01-01",
      to: "2100-01-01",
      offset: 0,
    });
    assert.equal(report[0].micros, 6100);
    assert.equal(report[0].state, "actual");
    assert.equal(JSON.stringify(report).includes(user), false);
    assert.equal((await action("status", {}, true)).available, false);
    await sql.query(
      `insert into public.entitlements(user_id,subscription_id,stripe_mode,paid_from,paid_until,invoice_id,offer_code)
    values ($1,'sub_fixture','test',now(),now()+interval '3 months','in_fixture','premium_3m')`,
      [user],
    );
    const status = await action("status", {}, true);
    await assert.rejects(
      action("submit", { version: 999 }, true),
      /contract_changed/,
    );
    const submissions = await Promise.all(
      Array.from({ length: 5 }, () =>
        action(
          "submit",
          { version: status.version, terms: "fixture-v1" },
          true,
        ),
      ),
    );
    const ticket = submissions[0].ticket.id;
    assert.ok(submissions.every((s) => s.ticket.id === ticket));
    await assert.rejects(
      action("list", { user: editor }, true),
      /admin_required/,
    );
    const decide = (decision: string, proof: string) =>
      action("decide", { user: admin, id: ticket, decision, proof }, true);
    await assert.rejects(decide("refunded", "re_test"), /contract_transition/);
    await decide("review", "dossier-1");
    await decide("refund_due", "dossier-2");
    await assert.rejects(
      decide("refunded", "dossier-3"),
      /contract_transition/,
    );
    await decide("refunded", "re_test");
    const list = await action("list", { user: admin }, true);
    assert.equal(list.length, 1);
    assert.equal(list[0].trail.length, 3);
    assert.equal((await action("status", {}, true)).ticket.state, "refunded");
  } finally {
    await sql.end();
  }
});
