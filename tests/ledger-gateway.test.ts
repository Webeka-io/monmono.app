import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { gatewayEnv } from "./gateway-fixture";
import {
  availability,
  bind,
  coverageAI,
  monthlyCaps,
  provision,
  reportAI,
  result,
  settle,
  stressRates,
  withUsageBudget,
} from "@/lib/ai/costs";
import { coachBudgetReady, voiceBudgetReady } from "@/lib/ai/coach-budget";
import { installGatewayTestTransport } from "@/lib/ai/gateway";
import { approvePrice, ledgerDashboard } from "@/lib/ai/ledger-dashboard";
import { euroMicros, priceSchema } from "@/lib/ai/ledger-rates";
import { readProof } from "@/lib/ai/ledger-proof";
import { reconcileAI } from "@/lib/ai/reconcile";

const fixture = gatewayEnv();
const row = {
  id: randomUUID(),
  operation: randomUUID(),
  generationId: "gen_abc001",
  at: "2027-01-17T15:00:00Z",
  model: fixture.PACO_CHAT_MODEL,
  step: "text" as const,
  scope: fixture.PACO_GATEWAY_SCOPE,
  fx: "1.000000000000",
  estimated: 60000,
  provision: 100000,
};
const price = {
  effective: "2031-02-01T00:00:00Z",
  model: row.model,
  step: row.step,
  source: "simulation",
  fx: "0.920000",
  fxSource: "fiction",
  serviceTier: "standard",
  input: "0.0000004",
  cached: "0.0000001",
  output: "0.0000016",
  maxUsd: "0.1",
};
const receipt = {
  id: row.generationId,
  created_at: row.at,
  model: row.model,
  is_byok: false,
  total_cost: "0.040000",
  gateway_cost: 0.04,
  usage: 0.04,
  surcharge_cost: 0.003,
  upstream_inference_cost: 0.2,
  provider_name: "OpenAI",
};
const operation = {
  userId: randomUUID(),
  id: row.operation,
  tier: "premium" as const,
  plan: "premium" as const,
  feature: "chat",
};
const input = {
  model: row.model,
  step: row.step,
  wallet: row.scope,
  provider: "openai",
  maxInput: 65536,
  maxOutput: 450,
  serviceTier: "standard",
};
const user = randomUUID();

type Rpc = {
  p_action: string;
  p_mode: string;
  p_input: Record<string, unknown>;
};
function intercept(t: TestContext, reply: (rpc: Rpc) => unknown) {
  const prior = process.env;
  process.env = {
    ...fixture,
    NODE_ENV: "test",
    PACO_DATABASE_URL:
      "postgres://postgres@127.0.0.1:54322/test_" + "1".repeat(32),
  };
  t.after(() => {
    process.env = prior;
  });
  const calls: Rpc[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string | URL | Request, init?: RequestInit) => {
      const req = new Request(url, init);
      assert.equal(req.method, "POST");
      assert.equal(new URL(req.url).origin, fixture.NEXT_PUBLIC_SUPABASE_URL);
      assert.match(
        new URL(req.url).pathname,
        /^\/rest\/v1\/rpc\/(paco_gateway_action|contract_action)$/,
      );
      const rpc: Rpc = await req.json();
      assert.equal(rpc.p_mode, "test");
      calls.push(rpc);
      const response = reply(rpc);
      return response instanceof Response ? response : Response.json(response);
    },
  );
  return calls;
}

test("Change exact, prix daté et plafond arrondi au micro-euro supérieur", async (t) => {
  assert.equal(euroMicros("0.012500", "0.920000"), 11500);
  assert.equal(euroMicros("0.000000000000001", "0.9", true), 1);
  assert.equal(euroMicros("0.0000015", "1"), 2);
  assert.throws(() => euroMicros("", "1"));
  assert.throws(() => euroMicros("0.0000000000000001", "1"));
  const calls = intercept(t, (rpc) => {
    if (rpc.p_action === "rates") return [{ ...price, id: randomUUID() }];
    assert.equal(rpc.p_action, "price");
    return { ok: true, id: randomUUID() };
  });
  for (const bad of [
    { second: "0.05" },
    { fx: "0" },
    { input: "1e-8" },
    { cached: "0.0000005" },
    { maxUsd: "10.01" },
    { fxSource: "mémo libre" },
    { model: "openai/other" },
    { serviceTier: "priority" },
  ])
    assert.equal(priceSchema.safeParse({ ...price, ...bad }).success, false);
  const first = await approvePrice(user, price);
  assert.ok(first);
  await assert.rejects(approvePrice(randomUUID(), price, first.preview));
  await assert.rejects(
    approvePrice(user, { ...price, maxUsd: "0.2" }, first.preview),
  );
  assert.equal(calls.length, 0);
  assert.equal(await approvePrice(user, price, first.preview), null);
  assert.equal(calls.length, 1);
  assert.equal(await approvePrice(user, price, first.preview), null);
  assert.ok(calls[0].p_input.version);
  assert.equal(calls[0].p_input.version, calls[1].p_input.version);
  const stress = await stressRates();
  assert.equal(stress.chat, 92000);
  assert.equal(stress.voice, undefined);
});

test("Plafonds explicites indépendants du crédit direct, des clés fournisseur et de la date historique", async (t) => {
  const calls = intercept(t, () => ({ text: true, audio: true, voice: true }));
  t.mock.method(Date, "now", () => Date.parse("2027-01-14T00:00:00Z"));
  process.env.PACO_COACH_MAX_USD_CENTS = "0";
  process.env.PACO_COACH_CREDITS_UNTIL = "2027-01-13";
  assert.equal(coachBudgetReady(), true);
  assert.equal(voiceBudgetReady(), true);
  assert.deepEqual(await availability(), {
    text: true,
    audio: true,
    voice: true,
  });
  for (const invalid of [
    "",
    "0",
    "01",
    "-1",
    "1.1",
    "1e4",
    "999999999",
    "Infinity",
    "NaN",
  ]) {
    process.env.PACO_AI_GLOBAL_MONTHLY_CENTS = invalid;
    assert.equal(monthlyCaps().global, 0);
    assert.deepEqual(await availability(), {
      text: false,
      audio: false,
      voice: false,
    });
    assert.equal(coachBudgetReady(), false);
    assert.equal(voiceBudgetReady(), false);
  }
  assert.equal(calls.length, 1);
  process.env.PACO_AI_GLOBAL_MONTHLY_CENTS = "100";
  process.env.PACO_AI_TRANSCRIPTION_MONTHLY_CENTS = "0";
  assert.deepEqual(await availability(), {
    text: true,
    audio: false,
    voice: true,
  });
  process.env.PACO_AI_MODE = "off";
  process.env.PACO_COACH_PROVIDER = "openai";
  assert.deepEqual(await availability(), {
    text: false,
    audio: false,
    voice: false,
  });
});

test("Réservation associée à la session, preuve précoce et règlement rejoué sans deuxième génération", async (t) => {
  let attempt = 0,
    settlements = 0;
  const calls = intercept(t, (rpc) => {
    if (rpc.p_action === "reserve" && ++attempt > 1)
      return { ok: false, reason: "duplicate", id: row.id };
    if (rpc.p_action === "settle" && ++settlements === 1)
      return new Response(null, { status: 503 });
    return { ok: true, id: row.id };
  });
  await assert.rejects(provision(input), /budget/);
  await withUsageBudget(operation, async () => {
    for (const bad of [
      { wallet: "other" },
      { maxOutput: 451 },
      { tools: 1 },
      { maxInput: 0 },
      { attempt: 2 },
    ])
      await assert.rejects(provision({ ...input, ...bad }), /budget/);
    const id = await provision(input);
    await bind(id, row.generationId);
    await settle(id, {
      status: "ok",
      generationId: row.generationId,
      input: 200,
      output: 7,
      cached: 40,
      reasoning: 2,
    });
    await result(id, false);
    await assert.rejects(provision(input), /budget/);
  });
  assert.deepEqual(
    calls.map((c) => c.p_action),
    ["reserve", "bind", "settle", "settle", "result", "reserve"],
  );
  const reservation = calls[0].p_input;
  assert.equal(reservation.tier, "premium");
  assert.equal(reservation.user, operation.userId);
  assert.equal(reservation.operation, operation.id);
  assert.equal(reservation.bucket, "text");
  assert.equal(reservation.scope, row.scope);
  assert.equal(reservation.grants, undefined);
  assert.deepEqual(calls[2], calls[3]);
  assert.equal(calls[2].p_input.input, 200);
  assert.equal(calls[2].p_input.output, 7);
  assert.equal(calls[4].p_input.outcome, "rejected");
});

test("Un tour, même session vocale pour trois étapes, pas de décompte dictée ou chat", async (t) => {
  const session = randomUUID();
  const calls = intercept(t, (rpc) => ({
    ok: true,
    id: rpc.p_input.id ?? randomUUID(),
  }));
  await withUsageBudget(
    { ...operation, feature: "voice", session },
    async () => {
      const audio = await provision({
        step: "transcription",
        model: fixture.PACO_TRANSCRIPTION_MODEL,
        wallet: row.scope,
        provider: "openai",
        durationMs: 8000,
      });
      await settle(audio, { status: "ok", durationMs: 8500 });
      await result(audio, true);
      await provision({ ...input, maxOutput: 120 });
      await provision({
        step: "speech",
        model: fixture.PACO_SPEECH_MODEL,
        wallet: row.scope,
        provider: "elevenlabs",
        characters: 200,
      });
    },
  );
  const held = calls
    .filter((c) => c.p_action === "reserve")
    .map((c) => c.p_input);
  assert.deepEqual(
    held.map((r) => r.step),
    ["transcription", "text", "speech"],
  );
  assert.ok(
    held.every(
      (r) =>
        r.bucket === "voice" &&
        r.operation === operation.id &&
        r.session === session,
    ),
  );
  assert.equal(held[0].durationMs, 8000);
  assert.equal(calls[1].p_input.billedMs, 8500);
});

test("Les abandons restent provisionnés, seuls les non-envois certains libèrent le coût", async (t) => {
  const calls = intercept(t, () => ({ ok: true, id: row.id }));
  await assert.rejects(
    withUsageBudget(operation, async () => {
      const id = await provision(input);
      await settle(id, { status: "aborted", generationId: row.generationId });
      throw Error("cancel");
    }),
    /cancel/,
  );
  assert.equal(calls[1].p_input.technical, "aborted");
  assert.equal(calls[2].p_input.outcome, "rejected");
  await settle(row.id, { status: "not_sent", generationId: row.generationId });
  assert.equal(calls[3].p_input.technical, "unknown");
  await settle(row.id, { status: "not_sent" });
  assert.equal(calls[4].p_input.technical, "unsent");
});

test("Lecture financière paginée, aucune identité RPC dans le diagnostic", async (t) => {
  const calls = intercept(t, ({ p_action, p_input }) => {
    if (p_action === "report")
      return Array.from({ length: p_input.offset === 0 ? 1000 : 3 }, () => ({
        id: randomUUID(),
        at: row.at,
        plan: "free",
        feature: "chat",
        state: "estimated",
        micros: row.estimated,
        provision: row.provision,
        estimated: row.estimated,
        actual: null,
        pending: row.provision - row.estimated,
      }));
    if (p_action === "coverage")
      return { costCoverageStart: null, lastReconciliation: null, missing: 7 };
    if (p_action === "dashboard")
      return {
        at: row.at,
        since: row.at,
        end: row.at,
        subscribers: 0,
        alerts: [],
        rates: [{ id: row.id, ...price }],
        activeRate: price,
        lastSuccess: { text: null, transcription: null, speech: null },
        unresolved: [
          {
            id: row.id,
            at: row.at,
            model: row.model,
            reason: "missing",
            tries: 0,
            amount: row.provision,
          },
        ],
        totals: [],
      };
    if (p_action === "available")
      return { text: true, audio: false, voice: false };
    return [];
  });
  const rows = await reportAI("2026-01-01T00:00:00Z", row.at, user);
  assert.equal(rows.length, 1003);
  assert.equal(calls[1].p_input.offset, 1000);
  assert.equal((await coverageAI(user)).costCoverageStart, null);
  const status = await ledgerDashboard(user);
  assert.equal(status.diagnostics.length, 5);
  assert.equal(
    status.diagnostics.find((d) => d.task === "reply")?.modelVerified,
    false,
  );
  assert.ok(!JSON.stringify(status).includes(row.id));
});

test("Preuve individuelle décimale, sans cumul de usage, gateway_cost ou du fournisseur BYOK", (t) => {
  intercept(t, () => assert.fail());
  const parse = (fields: object) =>
    readProof(JSON.stringify({ data: { ...receipt, ...fields } }), row);
  assert.deepEqual(parse({}), {
    status: "ready",
    usd: "0.040000",
    provider: "openai",
    servedModel: row.model,
    byok: false,
  });
  assert.deepEqual(parse({ is_byok: true, total_cost: 1e-7 }), {
    status: "ready",
    usd: "0.0000001",
    byok: true,
    provider: "openai",
    servedModel: row.model,
    upstreamUsd: "0.2",
  });
  for (const fields of [
    { total_cost: undefined },
    { total_cost: "" },
    { total_cost: -1 },
    { total_cost: null },
    { id: "generation_elsewhere" },
    { project_id: "other-project" },
    { team_id: "other-team" },
    { model: "openai/other" },
    { is_byok: undefined },
    { created_at: "2026-01-01T00:00:00Z" },
  ])
    assert.deepEqual(parse(fields), { status: "invalid" });
  assert.deepEqual(
    readProof(JSON.stringify({ data: receipt }), { ...row, scope: "other" }),
    { status: "invalid" },
  );
});

test("Aperçu de 0,10 → 0,06 → 0,04 €, confirmation scellée et reprise idempotente", async (t) => {
  let done = false,
    read = 0;
  const calls = intercept(t, ({ p_action, p_input }) => {
    if (p_action === "pending") return { items: [row], cursor: row.id };
    if (p_action === "claim") {
      assert.deepEqual(p_input.ids, [row.id]);
      return {
        items: done ? [] : [{ ...row, lease: randomUUID() }],
        cursor: row.id,
      };
    }
    assert.equal(p_action, "reconcile");
    assert.equal(p_input.usd, "0.040000");
    assert.equal(p_input.byok, false);
    assert.equal(p_input.upstreamUsd, undefined);
    assert.equal(p_input.generationId, row.generationId);
    done = true;
    return { ok: true, id: row.id, actual: 40000 };
  });
  installGatewayTestTransport(async (url, init) => {
    read++;
    const req = new Request(url, init);
    assert.equal(req.method, "GET");
    assert.equal(
      req.url,
      "https://ai-gateway.vercel.sh/v1/generation?id=" + row.generationId,
    );
    assert.ok(
      req.headers.get("authorization") ===
        "Bearer " + fixture.AI_GATEWAY_API_KEY,
    );
    assert.equal(req.redirect, "error");
    assert.equal(req.cache, "no-store");
    assert.ok(init?.signal);
    return Response.json({ data: receipt });
  });
  t.after(() => installGatewayTestTransport(undefined));
  const signal = AbortSignal.timeout(6000);
  const check = await reconcileAI(user, {}, signal);
  assert.ok(check.preview && check.cursor);
  const preview = check.preview;
  assert.equal(check.items[0].status, "ready");
  assert.equal(check.items[0].provision, 100000);
  assert.equal(check.items[0].estimated, 60000);
  assert.equal(check.items[0].amountEUR, 40000);
  for (const hidden of [
    user,
    row.id,
    row.operation,
    row.generationId,
    fixture.AI_GATEWAY_API_KEY,
  ])
    assert.equal(JSON.stringify(check).includes(hidden), false);
  assert.equal(calls.length, 1);
  await assert.rejects(reconcileAI(randomUUID(), { preview }, signal));
  await assert.rejects(
    reconcileAI(user, { preview, cursor: check.cursor }, signal),
  );
  await assert.rejects(reconcileAI(user, { preview: preview + "x" }, signal));
  assert.equal(calls.length, 1);
  assert.equal(
    (await reconcileAI(user, { preview }, signal)).items[0].status,
    "confirmed",
  );
  assert.equal(
    (await reconcileAI(user, { preview }, signal)).items[0].status,
    "write_error",
  );
  assert.equal(calls.filter((c) => c.p_action === "reconcile").length, 1);
  assert.equal(read, 1);
});

test("Statuts temporaires enregistrés après confirmation uniquement, sans inférence", async (t) => {
  const states = [401, 402, 403, 404, 429, 503];
  let status = 0;
  const calls = intercept(t, ({ p_action }) => {
    if (p_action === "pending") return { items: [row], cursor: null };
    if (p_action === "claim")
      return { items: [{ ...row, lease: randomUUID() }], cursor: null };
    assert.equal(p_action, "retry");
    return { ok: true, id: row.id };
  });
  installGatewayTestTransport(async (_url, init) => {
    assert.equal(init?.method, "GET");
    return new Response(null, { status });
  });
  t.after(() => installGatewayTestTransport(undefined));
  const signal = AbortSignal.timeout(5000);
  for (status of states) {
    const { preview, items } = await reconcileAI(user, {}, signal);
    assert.ok(preview);
    assert.equal(items[0].amountEUR, null);
    await reconcileAI(user, { preview }, signal);
  }
  assert.deepEqual(
    calls.filter((c) => c.p_action === "retry").map((c) => c.p_input.reason),
    [
      "unauthorized",
      "unauthorized",
      "unauthorized",
      "missing",
      "rate_limit",
      "transient",
    ],
  );
});

test("Une page incomplète ou rejouée suspend le rapport", async (t) => {
  let malformed = true;
  const fact = {
    id: randomUUID(),
    at: row.at,
    plan: "free",
    feature: "chat",
    state: "incomplete",
    micros: null,
    estimated: null,
    actual: null,
    provision: row.provision,
    pending: row.provision,
  };
  intercept(t, () => (malformed ? [{ ...fact, micros: 0 }] : [fact, fact]));
  const read = () => reportAI("2026-01-01T00:00:00Z", row.at, user);
  await assert.rejects(read());
  malformed = false;
  await assert.rejects(read(), /provider/);
});

test("BYOK sans change, prix de référence séparé et aucune attribution EUR inventée", async (t) => {
  const sample = { ...row, estimated: null, fx: null };
  const calls = intercept(t, ({ p_action }) => {
    if (p_action === "pending") return { items: [sample], cursor: null };
    if (p_action === "claim")
      return { items: [{ ...sample, lease: randomUUID() }], cursor: null };
    return { ok: true, id: row.id };
  });
  installGatewayTestTransport(async () =>
    Response.json({
      data: {
        ...receipt,
        is_byok: true,
        total_cost: "0.001",
        upstream_inference_cost: "0.06",
      },
    }),
  );
  t.after(() => installGatewayTestTransport(undefined));
  const signal = AbortSignal.timeout(6000);
  const batch = await reconcileAI(user, {}, signal);
  assert.ok(batch.preview);
  assert.equal(batch.items[0].status, "byok");
  assert.equal(batch.items[0].usd, "0.001");
  assert.equal(batch.items[0].upstreamUsd, "0.06");
  assert.equal(batch.items[0].amountEUR, null);
  assert.equal(batch.items[0].estimated, null);
  await reconcileAI(user, { preview: batch.preview }, signal);
  assert.equal(calls[2].p_input.usd, "0.001");
  assert.equal(calls[2].p_input.upstreamUsd, "0.06");
  assert.equal(calls[2].p_input.byok, true);
});

test("Aucun justificatif ne s'applique à un autre périmètre ni après expiration de l'aperçu", async (t) => {
  const calls = intercept(t, () => ({ items: [row], cursor: null }));
  installGatewayTestTransport(async () => Response.json({ data: receipt }));
  t.after(() => installGatewayTestTransport(undefined));
  const now = Date.now();
  const signal = AbortSignal.timeout(6000);
  const { preview } = await reconcileAI(user, {}, signal);
  assert.ok(preview);
  process.env.PACO_GATEWAY_SCOPE = "other-test";
  await assert.rejects(reconcileAI(user, { preview }, signal));
  process.env.PACO_GATEWAY_SCOPE = row.scope;
  t.mock.method(Date, "now", () => now + 305000);
  await assert.rejects(reconcileAI(user, { preview }, signal));
  assert.equal(calls.length, 1);
});
