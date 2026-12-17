// Isolated react-server process. The only possible transport is this stub.
// Tests the installed SDK contract without claiming real access or spend.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { context } from "../lib/ai/context";
import { emptyData } from "../lib/model";
import { gatewayEnv, gatewayPreviewEnv } from "./gateway-fixture";
import { installGatewayTestTransport } from "../lib/ai/gateway";
import { withUsageBudget } from "../lib/ai/costs";

async function verify() {
  const env = gatewayEnv();
  Object.assign(process.env, env);
  const usage = {
    inputTokens: { total: 8, cacheRead: 2 },
    outputTokens: { total: 9, reasoning: 1 },
  };
  const finishReason = { unified: "stop", raw: "stop" };
  let answer: unknown,
    count = 0,
    expectedAuth = env.AI_GATEWAY_API_KEY,
    blocked = false,
    cut = false,
    byok = false;
  const userId = randomUUID();
  const run = <T>(feature: string, fn: () => Promise<T>) =>
    withUsageBudget(
      { id: randomUUID(), userId, plan: "premium", tier: "premium", feature },
      fn,
    );
  const events: Record<string, unknown>[] = [];
  const recorded: Record<string, unknown>[] = [];
  const transport: typeof fetch = async (url, init) => {
    const request = JSON.parse(String(init?.body));
    const dest = new URL(String(url));
    if (dest.origin === process.env.NEXT_PUBLIC_SUPABASE_URL) {
      assert.equal(dest.pathname, "/rest/v1/rpc/paco_gateway_action");
      const { p_action: action, p_input: args } = request;
      assert.equal(request.p_mode, "test");
      assert.doesNotMatch(
        String(init?.body),
        /Coucou|giratoire|private@|providerMetadata|tokenSecret/,
      );
      events.push({ action, ...args });
      if (action === "reserve") {
        assert.equal(args.user, userId);
        assert.equal(args.tier, "premium");
        assert.ok(args.maxInput > 1024 && args.maxInput <= 65536);
        if (blocked) return Response.json({ ok: false, reason: "limit" });
      }
      if (action === "settle") recorded.push(args);
      return Response.json({ ok: true, id: args.id ?? randomUUID() });
    }
    count++;
    assert.equal(
      dest.href,
      "https://ai-gateway.vercel.sh/v4/ai/language-model",
    );
    const headers = new Headers(init?.headers);
    assert.ok(headers.get("authorization") === "Bearer " + expectedAuth);
    assert.equal(headers.get("ai-language-model-id"), "openai/gpt-4.1-mini");
    assert.equal(
      headers.get("ai-gateway-auth-method"),
      process.env.PACO_GATEWAY_AUTH === "key" ? "api-key" : "oidc",
    );
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    assert.ok(init?.signal && !init.signal.aborted);
    assert.ok(!String(init?.body).includes(userId));
    assert.ok(!String(init?.body).includes("private@example.org"));
    assert.equal(request.providerOptions.gateway.zeroDataRetention, true);
    assert.equal(request.providerOptions.gateway.disallowPromptTraining, true);
    assert.equal(request.providerOptions.openai.store, false);
    assert.equal(request.providerOptions.openai.serviceTier, "default");
    assert.equal(request.providerOptions.gateway.user, undefined);
    assert.equal(request.providerOptions.gateway.tags, undefined);
    assert.deepEqual(request.providerOptions.gateway.only, ["openai"]);
    assert.equal(events.at(-1)?.action, "reserve");
    assert.equal(request.maxOutputTokens, events.at(-1)?.maxOutput);
    assert.equal(
      Number(events.at(-1)?.maxInput),
      Buffer.byteLength(String(init?.body)) + 1024,
    );
    if (answer instanceof Response) return answer;
    const generationId = "gen_text_" + count;
    const providerMetadata = { gateway: { generationId, isByok: byok } };
    if (headers.get("ai-language-model-streaming") === "true") {
      assert.equal(request.maxOutputTokens, 450);
      const parts = [
        { type: "stream-start", warnings: [] },
        { type: "text-start", id: "a", providerMetadata },
        { type: "text-delta", id: "a", delta: answer },
        ...(cut
          ? [{ type: "error", error: "interrupted" }]
          : [
              { type: "text-end", id: "a" },
              { type: "finish", finishReason, usage, providerMetadata },
            ]),
      ];
      return new Response(
        parts.map((x) => "data: " + JSON.stringify(x) + "\n\n").join(""),
        {
          headers: {
            "Content-Type": "text/event-stream",
            ...(!cut && { "x-vercel-ai-gateway-generation-id": generationId }),
          },
        },
      );
    }
    assert.deepEqual(request.providerOptions.gateway.has, [
      "structured-output",
    ]);
    assert.equal(request.responseFormat.type, "json");
    assert.equal(request.responseFormat.schema.additionalProperties, false);
    assert.equal(
      request.maxOutputTokens,
      events.at(-1)?.feature === "oral" ? 700 : 1400,
    );
    return Response.json({
      content: [{ type: "text", text: JSON.stringify(answer) }],
      usage,
      finishReason,
      warnings: [],
      providerMetadata,
    });
  };
  globalThis.fetch = transport;
  installGatewayTestTransport(transport);
  const { chat, gradeOral, analyze } = await import("../lib/ai/provider");
  const ctx = context(emptyData(), 1, []);
  const signal = new AbortController().signal;
  const question = () =>
    run("chat", async () => {
      const r = await chat(ctx, "Coucou private@example.org", signal);
      let text = "";
      for await (const t of r.source) text += t;
      await r.finish(true);
      assert.equal(text, answer);
      assert.equal(await r.result.finishReason, "stop");
      assert.equal((await r.result.totalUsage).totalTokens, 17);
    });
  answer = "Bien joué !";
  await question();
  assert.deepEqual(
    events.map((x) => x.action),
    ["reserve", "bind", "settle", "result"],
  );
  assert.equal(recorded[0].input, 8);
  assert.equal(recorded[0].cached, 2);
  assert.equal(recorded[0].output, 9);
  assert.equal(recorded[0].reasoning, 1);
  const input = {
    question: "Pourquoi ?",
    answer: "Pour ne pas éblouir les autres.",
    minimum: 1,
    criteria: [{ id: "a", text: "éblouissement" }],
  };
  const oral = () => run("oral", () => gradeOral(input, signal));
  answer = {
    recognized: [{ id: "a", quote: "ne pas éblouir les autres" }],
    missing: [],
    verdict: "correct",
  };
  assert.deepEqual((await oral()).grade, answer);
  answer = {
    successes: [],
    difficulties: [],
    reportedFeedback: [],
    proposedGoal: null,
    clarifyingQuestion: null,
    nextLessonQuestion: null,
    exerciseId: null,
  };
  assert.deepEqual(
    (
      await run("analysis", () =>
        analyze(ctx, "J’ai roulé.", undefined, signal, []),
      )
    ).analysis,
    answer,
  );
  answer = { verdict: "impossible" };
  await assert.rejects(oral(), { code: "invalid_output" });
  assert.equal(recorded.at(-1)?.input, 8);
  assert.equal(events.at(-1)?.outcome, "rejected");
  assert.equal(count, 4);
  cut = true;
  answer = "Interrompu. ";
  await assert.rejects(question());
  assert.equal(recorded.at(-1)?.generationId, "gen_text_5");
  assert.equal(recorded.at(-1)?.technical, "failed");
  cut = false;
  blocked = true;
  await assert.rejects(question(), { code: "budget" });
  assert.equal(count, 5);
  blocked = false;
  byok = true;
  await assert.rejects(oral());
  assert.equal(recorded.at(-1)?.byok, true);
  byok = false;
  const stop = new AbortController();
  await run("chat", async () => {
    answer = "Phrase contrôlée. ";
    const reply = await chat(ctx, "Coucou", stop.signal);
    for await (const part of reply.source) {
      assert.equal(part, answer);
      stop.abort();
      break;
    }
    await reply.finish(false);
  });
  assert.equal(recorded.at(-1)?.technical, "aborted");
  assert.equal(events.at(-1)?.outcome, "rejected");
  assert.ok(recorded.at(-1)?.generationId);
  const preview = gatewayPreviewEnv();
  const claims = {
    iss: "https://oidc.vercel.com/demo",
    project_id: preview.VERCEL_PROJECT_ID,
    owner_id: preview.VERCEL_TEAM_ID,
    environment: "preview",
    exp: Date.now() / 1000 + 7200,
  };
  expectedAuth =
    "stub." +
    Buffer.from(JSON.stringify(claims)).toString("base64url") +
    ".stub";
  Object.assign(process.env, preview, {
    PACO_GATEWAY_AUTH: "oidc",
    VERCEL_OIDC_TOKEN: expectedAuth,
  });
  delete process.env.AI_GATEWAY_API_KEY;
  delete process.env.PACO_GATEWAY_KEY_SHA256;
  for (const [status, code] of [
    [401, "identity"],
    [402, "budget"],
    [403, "identity"],
    [429, "rate_limit"],
    [500, "provider"],
    [503, "provider"],
    [403, "policy"],
  ] as const) {
    const before: number = count;
    answer = Response.json(
      {
        error: {
          message: code === "policy" ? "Zero data retention denied" : "refused",
          type: "error",
        },
      },
      { status },
    );
    await assert.rejects(question(), { code });
    assert.equal(count, before + 1);
  }
}
void verify();
