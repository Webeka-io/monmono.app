import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { transaction } from "../lib/studio/db";
import { createStudioDatabase } from "./studio-database";
import { studioEnv } from "./studio-voice-fixture";
import { billing, reserveCost } from "../worker/budget";
import { reconcileStudio } from "../worker/studio-reconcile";
import { installGatewayTestTransport } from "../lib/ai/gateway";
import { Client } from "pg";

test("Studio · recherche incluse, coût unique sous concurrence et rapprochement durable par identité", async (t) => {
  await createStudioDatabase(t);
  const old = process.env;
  t.after(() => {
    process.env = old;
    installGatewayTestTransport(undefined);
  });
  process.env = {
    ...old,
    ...studioEnv(),
    PACO_SEARCH_DAILY_BUDGET: "1",
    PACO_STUDIO_DAILY_USD: "10",
  };
  const sql = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await sql.connect();
  try {
    await sql.query(
      await readFile(
        "supabase/migrations/20261217130100_gateway_studio.sql",
        "utf8",
      ),
    );
  } finally {
    await sql.end();
  }
  const now = new Date();
  const a = billing("week/a", now);
  const b = billing("week/b", now);
  const results = await Promise.allSettled([
    a.reserve("astra", "research", 1),
    b.reserve("astra", "research", 1),
  ]);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  const accepted = results[0].status === "fulfilled" ? a : b;
  await accepted.observe("research", "gen_unique");
  await accepted.observe("research", "gen_unique");
  await accepted.settle("astra", "research", 1, {
    model: process.env.PACO_STUDIO_MODEL!,
    inputTokens: 1500,
    outputTokens: 20,
  });
  const rows = () =>
    transaction(
      async (db) =>
        (
          await db.query(
            "select provider,actual::float,details,estimate_usd::float,settled_at from studio.paco_costs order by created_at",
          )
        ).rows,
    );
  const initial = await rows();
  assert.equal(initial.length, 1);
  assert.equal(initial[0].estimate_usd, 0.0228);
  assert.equal(initial[0].details.status, "estimated");
  const calls: string[] = [];
  installGatewayTestTransport(async (url, init) => {
    assert.equal(init?.method, "GET");
    assert.equal(init?.redirect, "error");
    const id = new URL(String(url)).searchParams.get("id");
    assert.equal(
      String(url),
      "https://ai-gateway.vercel.sh/v1/generation?id=" + id,
    );
    calls.push(id!);
    if (calls.length === 1) return new Response(null, { status: 404 });
    const voice = id === "gen_tts";
    return Response.json({
      data: {
        id,
        model: voice
          ? process.env.PACO_STUDIO_SPEECH_MODEL
          : process.env.PACO_STUDIO_MODEL,
        provider_name: voice ? "elevenlabs" : "openai",
        created_at: now.toISOString(),
        is_byok: voice,
        total_cost: voice ? "0.001" : "0.015",
        gateway_cost: 10,
        usage: 12,
        upstream_inference_cost: "0.1",
      },
    });
  });
  const signal = AbortSignal.timeout(20000);
  await Promise.all([
    reconcileStudio("worker", signal),
    reconcileStudio("worker", signal),
  ]);
  assert.deepEqual(calls, ["gen_unique"]);
  const missed = (await rows())[0];
  assert.equal(missed.details.lastCheck, "missing");
  assert.equal(missed.settled_at, null);
  await reconcileStudio("worker", signal);
  assert.equal(calls.length, 1);
  await transaction((db) =>
    db.query("update studio.paco_costs set details=details-'nextCheck'"),
  );
  await reconcileStudio("worker", signal);
  assert.equal(calls.length, 2);
  const confirmed = (await rows())[0];
  assert.equal(confirmed.estimate_usd, 0.015);
  assert.equal(confirmed.details.status, "confirmed");
  assert.ok(confirmed.settled_at);
  const voice = await reserveCost("voice", "test", new Date(), {
    characters: 10,
  });
  await assert.rejects(voice.observe("gen_unique"), /déjà utilisé/);
  await voice.observe("gen_tts");
  await voice.finish(1);
  await reconcileStudio("worker", signal);
  const byok = (await rows())[1];
  assert.equal(byok.details.status, "byok");
  assert.equal(byok.settled_at, null);
  assert.equal(byok.actual, 0.001);
  assert.equal(byok.details.upstreamReferenceUSD, "0.1");
  await assert.rejects(
    reserveCost("voice", "test2", new Date(), { characters: 10 }),
    /BYOK/,
  );
});
