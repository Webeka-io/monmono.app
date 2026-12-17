import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { gatewayEnv } from "./gateway-fixture";
import { installGatewayTestTransport } from "../lib/ai/gateway";
import { approvePrice, ledgerDashboard } from "../lib/ai/ledger-dashboard";
import {
  provision,
  bind,
  settle,
  result,
  withUsageBudget,
  reportAI,
  availability,
} from "../lib/ai/costs";
import { reconcileAI } from "../lib/ai/reconcile";

// Execute the actual RPC under service_role in a disposable local database.
// Both HTTP boundaries are sealed. This catches SQL/SDK/DTO drift that a
// canned PostgREST response or a SQL-only test would miss.
test("Gateway · tarif, réservation, preuve et tableau sur PostgreSQL local avec HTTP fermé", async (t) => {
  await createStudioDatabase(t, true);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  const previous = process.env,
    network = globalThis.fetch;
  const student = randomUUID(),
    admin = randomUUID(),
    op = randomUUID();
  const model = "openai/gpt-4.1-mini";
  try {
    assert.match(
      (await db.query("select current_database() name")).rows[0].name,
      /^test_[0-9a-f]{32}$/,
    );
    process.env = { ...previous, ...gatewayEnv() };
    await db.query("insert into auth.users(id) values($1),($2)", [
      admin,
      student,
    ]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [admin],
    );
    await db.query(
      "insert into public.quotas(id,user_id,feature) values($1,$2,'chat')",
      [op, student],
    );
    await db.query(
      "insert into billing_private.quota_operations(id,mode,tier,fingerprint,day_cap,month_cap,window_start,window_end) values ($1,'test','free',repeat('a',64),3,30,now()-interval '1 day',now()+interval '1 day')",
      [op],
    );
    await db.query("set role service_role");
    let reads = 0;
    let pending = Promise.resolve();
    const closed: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.origin === "https://ai-gateway.vercel.sh") {
        assert.equal(url.pathname, "/v1/generation");
        assert.equal(url.searchParams.get("id"), "gen_chain");
        assert.equal(init?.method, "GET");
        reads++;
        return Response.json({
          data: {
            id: "gen_chain",
            model,
            provider_name: "openai",
            created_at: new Date().toISOString(),
            total_cost: "0.012500",
            gateway_cost: "0.012500",
            usage: "0.012500",
            is_byok: false,
          },
        });
      }
      assert.equal(url.origin, "http://127.0.0.1:54321");
      const fn = url.pathname.split("/").pop();
      assert.ok(fn === "paco_gateway_action" || fn === "contract_action");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.p_mode, "test");
      const data = pending.then(() =>
        db.query("select public." + fn + "('test',$1,$2) payload", [
          body.p_action,
          body.p_input,
        ]),
      );
      pending = data.then(
        () => {},
        () => {},
      );
      return Response.json((await data).rows[0].payload);
    };
    globalThis.fetch = closed;
    installGatewayTestTransport(closed);
    const price = {
      model,
      serviceTier: "standard",
      source: "simulation",
      fx: "0.920000",
      fxSource: "fixture",
      step: "text",
      effective: new Date().toISOString(),
      input: "0.0000004",
      cached: "0.0000001",
      output: "0.0000016",
      maxUsd: "0.04",
    };
    const preview = await approvePrice(admin, price);
    assert.ok(preview);
    assert.equal((await availability()).text, false);
    await approvePrice(admin, price, preview.preview);
    assert.equal((await availability()).text, true);
    assert.equal((await ledgerDashboard(admin)).status.rates.length, 1);
    assert.equal(reads, 0);
    await withUsageBudget(
      { id: op, userId: student, feature: "chat", plan: "free", tier: "free" },
      async () => {
        const args = {
          step: "text" as const,
          model,
          provider: "openai",
          wallet: "monmono-test",
          maxInput: 10000,
          maxOutput: 450,
        };
        const id = await provision(args);
        await assert.rejects(provision(args));
        await bind(id, "gen_chain");
        await settle(id, {
          status: "ok",
          input: 8000,
          cached: 2000,
          output: 90,
          reasoning: 2,
          generationId: "gen_chain",
          provider: "openai",
          actualModel: model,
          byok: false,
        });
        await result(id, true);
      },
    );
    const report = () =>
      reportAI(
        new Date(Date.now() - 60000).toISOString(),
        new Date(Date.now() + 60000).toISOString(),
        admin,
      );
    const first = await report();
    assert.equal(first.length, 1);
    assert.equal(first[0].estimated, 2524);
    const signal = AbortSignal.timeout(10000);
    const batch = await reconcileAI(admin, {}, signal);
    assert.ok(batch.preview);
    assert.equal(batch.items[0].amountEUR, 11500);
    assert.equal(
      (await reconcileAI(admin, { preview: batch.preview }, signal)).items[0]
        .status,
      "confirmed",
    );
    assert.equal((await reconcileAI(admin, {}, signal)).items.length, 0);
    assert.equal(reads, 1);
    assert.equal((await report())[0].actual, 11500);
    const dashboard = await ledgerDashboard(admin);
    assert.equal(dashboard.status.history.length, 1);
    assert.equal(
      dashboard.status.totals.find((t) => t.bucket === "text")?.spent,
      11500,
    );
  } finally {
    installGatewayTestTransport(undefined);
    globalThis.fetch = network;
    process.env = previous;
    await db.end();
  }
});
