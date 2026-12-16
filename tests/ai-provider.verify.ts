// Runs in an isolated react-server process. The only transport is this stub.
// This suite checks the installed SDK contract and never proves live access.
import assert from "node:assert/strict";
import { context } from "../lib/ai/context";
import { emptyData } from "../lib/model";

async function verify() {
  const usage = { inputTokens: { total: 8 }, outputTokens: { total: 9 } };
  const finishReason = { unified: "stop", raw: "stop" };
  let answer: unknown;
  let count = 0;
  let expectedAuth = "fixture";
  globalThis.fetch = async (url, init) => {
    count++;
    const request = JSON.parse(String(init?.body));
    const headers = new Headers(init?.headers);
    assert.ok(String(url).endsWith("/language-model"));
    assert.ok(headers.get("authorization") === "Bearer " + expectedAuth);
    assert.equal(request.providerOptions.gateway.zeroDataRetention, true);
    assert.equal(request.providerOptions.gateway.disallowPromptTraining, true);
    if (answer instanceof Response) return answer;
    if (headers.get("ai-language-model-streaming") === "true") {
      const parts = [
        { type: "stream-start", warnings: [] },
        { type: "text-start", id: "a" },
        { type: "text-delta", id: "a", delta: answer },
        { type: "text-end", id: "a" },
        { type: "finish", finishReason, usage },
      ];
      return new Response(
        parts.map((x) => "data: " + JSON.stringify(x) + "\n\n").join(""),
        { headers: { "Content-Type": "text/event-stream" } },
      );
    }
    assert.deepEqual(request.providerOptions.gateway.has, [
      "structured-output",
    ]);
    assert.equal(request.responseFormat.type, "json");
    assert.equal(request.responseFormat.schema.additionalProperties, false);
    return Response.json({
      content: [{ type: "text", text: JSON.stringify(answer) }],
      usage,
      finishReason,
      warnings: [],
    });
  };
  const { chat, gradeOral, analyze } = await import("../lib/ai/provider");
  const ctx = context(emptyData(), 1, []);
  const signal = new AbortController().signal;
  answer = "Bien joué !";
  const { result, source } = await chat(ctx, "Coucou", signal);
  let text = "";
  for await (const t of source) text += t;
  assert.equal(text, answer);
  assert.equal(await result.finishReason, "stop");
  assert.equal((await result.totalUsage).totalTokens, 17);
  const input = {
    question: "Pourquoi ?",
    answer: "Pour ne pas éblouir les autres.",
    minimum: 1,
    criteria: [{ id: "a", text: "éblouissement" }],
  };
  answer = {
    recognized: [{ id: "a", quote: "ne pas éblouir les autres" }],
    missing: [],
    verdict: "correct",
  };
  assert.deepEqual((await gradeOral(input, signal)).grade, answer);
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
    (await analyze(ctx, "J’ai roulé.", undefined, signal, [])).analysis,
    answer,
  );
  answer = { verdict: "impossible" };
  await assert.rejects(gradeOral(input, signal), { code: "invalid_output" });

  // Simulate deployment-scoped OIDC falling back via the SDK itself.
  delete process.env.AI_GATEWAY_API_KEY;
  const claims = {
    iss: "https://oidc.vercel.com/demo",
    project_id: "fixture",
    environment: "preview",
    exp: Date.now() / 1000 + 7200,
  };
  expectedAuth =
    "stub." +
    Buffer.from(JSON.stringify(claims)).toString("base64url") +
    ".stub";
  Object.assign(process.env, {
    VERCEL: "1",
    VERCEL_PROJECT_ID: "fixture",
    VERCEL_ENV: "preview",
    SUPABASE_ENV: "preview",
    VERCEL_OIDC_TOKEN: expectedAuth,
  });
  answer = Response.json(
    { error: { message: "Zero data retention denied", type: "forbidden" } },
    { status: 403 },
  );
  const failed = await chat(ctx, "Coucou", signal);
  await assert.rejects(
    async () => {
      for await (const chunk of failed.source) assert.fail(chunk);
    },
    { code: "policy" },
  );
  assert.equal(count, 5);
}
void verify();
