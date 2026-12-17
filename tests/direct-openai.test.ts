import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test, mock } from "node:test";
import { Pool } from "pg";
import { audioConfig, transcribe } from "../lib/ai/audio";
import { withVoiceBudget } from "../lib/ai/coach-budget";
import { resolveGateway } from "../lib/ai/config";
import { context } from "../lib/ai/context";
import { emptyData } from "../lib/model";

const env = {
  NODE_ENV: "test" as const,
  APP_URL: "http://127.0.0.1:3000",
  SUPABASE_ENV: "local",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test",
  SUPABASE_SECRET_KEY: "local-test",
  PACO_DATABASE_URL:
    "postgres://postgres@127.0.0.1:54322/test_" + "a".repeat(32),
  PACO_COACH_PROVIDER: "openai",
  PACO_COACH_MAX_USD_CENTS: "1500",
  PACO_COACH_CREDITS_UNTIL: "2027-01-13",
  PACO_VOICE_TRANSPORT: "direct",
  PACO_VOICE_MAX_CREDITS: "3000",
  PACO_VOICE_MONTHLY_BUDGET_CENTS: "1000",
  PACO_OPENAI_API_KEY: "shared-fixture",
  PACO_COACH_OPENAI_API_KEY: "coach-fixture",
  PACO_COACH_OPENAI_ORG_ID: "org-fixture",
  OPENAI_BASE_URL: "https://ignored.invalid",
  OPENAI_API_KEY: "unused",
  PACO_TRANSCRIPTION_MODEL: "whisper-1",
  AI_GATEWAY_API_KEY: "unused",
  PACO_CHAT_MODEL: "openai/unwanted",
  PACO_ANALYSIS_MODEL: "openai/unwanted",
};

if (process.argv.includes("--verify-direct")) {
  void verify();
} else {
  test("OpenAI direct · aucun repli sur la passerelle ou une autre clé si configuration invalide", (t) => {
    t.mock.method(Date, "now", () => Date.parse("2026-12-20"));
    assert.equal(resolveGateway("chat", env).provider, "openai");
    assert.equal(resolveGateway("analysis", env).apiKey, "coach-fixture");
    assert.equal(
      resolveGateway("chat", { ...env, PACO_COACH_OPENAI_API_KEY: undefined })
        .apiKey,
      "shared-fixture",
    );
    for (const change of [
      { PACO_COACH_PROVIDER: "opena" },
      { PACO_COACH_OPENAI_API_KEY: "" },
      { PACO_COACH_MAX_USD_CENTS: "0" },
      { PACO_COACH_CREDITS_UNTIL: "2026-12-19" },
      { PACO_DATABASE_URL: undefined },
    ]) {
      const bad = { ...env, ...change };
      assert.throws(() => resolveGateway("chat", bad), {
        code: "configuration",
      });
      assert.equal(audioConfig(bad), null);
    }
  });

  test("OpenAI direct · requêtes SDK, budget, erreurs et annulation avec HTTP et Postgres simulés", () => {
    execFileSync(
      process.execPath,
      [
        "--conditions=react-server",
        "--import=tsx",
        "tests/direct-openai.test.ts",
        "--verify-direct",
      ],
      { env, timeout: 20_000 },
    );
  });
}

async function verify() {
  mock.method(Date, "now", () => Date.parse("2026-12-20"));
  let blocked = false;
  const debits: number[] = [];
  const voiceDebits: number[] = [];
  mock.method(Pool.prototype, "connect", async () => ({
    release() {},
    async query(sql: string, values: unknown[] = []) {
      if (/insert into studio.paco_limits/i.test(sql)) {
        if (blocked) return { rows: [], rowCount: 0 };
        const meter = values[0] === "coach:v1:voice" ? voiceDebits : debits;
        meter.push(Number(values[1]));
      }
      return { rows: [{ hits: 1 }], rowCount: 1 };
    },
  }));
  const usage = { prompt_tokens: 8, completion_tokens: 9, total_tokens: 17 };
  let calls = 0;
  let answer: unknown;
  globalThis.fetch = async (url, init) => {
    calls++;
    assert.equal(debits.length, calls);
    assert.equal(init?.cache, "no-store");
    assert.equal(init?.redirect, "error");
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("authorization"), "Bearer coach-fixture");
    assert.equal(headers.get("openai-organization"), "org-fixture");
    if (init?.body instanceof FormData) {
      assert.equal(
        String(url),
        "https://api.openai.com/v1/audio/transcriptions",
      );
      assert.equal(init.body.get("model"), "gpt-4o-mini-transcribe");
      assert.equal(init.body.get("language"), "fr");
      assert.equal(debits.at(-1), 60_000);
      return Response.json({ text: answer });
    }
    assert.equal(String(url), "https://api.openai.com/v1/chat/completions");
    const body = String(init?.body);
    const request = JSON.parse(body);
    assert.equal(request.model, "gpt-4.1-mini");
    assert.equal(request.store, false);
    assert.equal(request.service_tier, "default");
    assert.equal(
      debits.at(-1),
      Math.ceil(
        ((Buffer.byteLength(body) + 1024) * 4 + request.max_tokens * 16) / 10,
      ),
    );
    assert.doesNotMatch(body, /private@example.org/);
    if (answer instanceof Response) return answer;
    if (request.stream) {
      assert.equal(request.max_tokens, 450);
      const parts = [
        {
          choices: [
            {
              index: 0,
              delta: { role: "assistant", content: answer },
              finish_reason: null,
            },
          ],
        },
        { choices: [{ index: 0, delta: {}, finish_reason: "stop" }] },
        { choices: [], usage },
      ];
      return new Response(
        parts.map((x) => "data: " + JSON.stringify(x) + "\n\n").join("") +
          "data: [DONE]\n\n",
        {
          headers: { "Content-Type": "text/event-stream" },
        },
      );
    }
    if (request.max_tokens !== 120) {
      assert.ok([700, 1400].includes(request.max_tokens));
      assert.equal(request.response_format.type, "json_schema");
      assert.equal(request.response_format.json_schema.strict, true);
      assert.equal(
        request.response_format.json_schema.schema.additionalProperties,
        false,
      );
    }
    const content =
      typeof answer === "string" ? answer : JSON.stringify(answer);
    return Response.json({
      choices: [
        {
          index: 0,
          message: { role: "assistant", content },
          finish_reason: "stop",
        },
      ],
      usage,
    });
  };
  const { chat, gradeOral, analyze } = await import("../lib/ai/provider");
  const { directReply } = await import("../lib/ai/direct");
  const ctx = context(emptyData(), 1, []);
  const signal = new AbortController().signal;
  answer = "Comment te sens-tu ?";
  const { result, source } = await chat(
    ctx,
    "Salut private@example.org",
    signal,
  );
  let text = "";
  for await (const part of source) text += part;
  assert.equal(text, answer);
  assert.equal(await result.finishReason, "stop");
  assert.equal((await result.totalUsage).totalTokens, 17);
  const audio = { duration: 1, data: new Blob(["synthetic"]), ext: "wav" };
  const config = audioConfig();
  assert.ok(config);
  await withVoiceBudget(async () => {
    assert.equal(await directReply("Paco", "Salut", signal), answer);
    assert.equal(await transcribe(audio, config, signal), answer);
    answer = " ";
    assert.equal(await transcribe(audio, config, signal), "");
  });
  assert.deepEqual(
    voiceDebits,
    debits.slice(1).map((value) => value * 2),
  );
  await assert.rejects(transcribe({ ...audio, ext: "webm" }, config, signal), {
    code: "invalid_output",
  });
  const oral = {
    question: "Pourquoi ?",
    answer: "Pour ne pas éblouir les autres.",
    criteria: [{ id: "a", text: "éblouissement" }],
    minimum: 1,
  };
  answer = {
    recognized: [{ id: "a", quote: "ne pas éblouir les autres" }],
    missing: [],
    verdict: "correct",
  };
  assert.deepEqual((await gradeOral(oral, signal)).grade, answer);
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
  answer = Response.json(
    {
      error: {
        code: "insufficient_quota",
        message: "insufficient_quota private",
        type: "insufficient_quota",
      },
    },
    { status: 429 },
  );
  await assert.rejects(directReply("Paco", "Salut", signal), {
    code: "budget",
    message: "budget",
  });
  assert.equal(calls, 8);
  await assert.rejects(directReply("Paco", "x".repeat(30000), signal));
  await assert.rejects(directReply("Paco", "Salut", AbortSignal.abort()));
  await assert.rejects(transcribe({ ...audio, duration: 91 }, config, signal));
  blocked = true;
  await assert.rejects(directReply("Paco", "Salut", signal), {
    code: "budget",
  });
  await assert.rejects(transcribe(audio, config, signal), { code: "budget" });
  const denied = await chat(ctx, "Salut", signal);
  await assert.rejects(
    async () => {
      for await (const chunk of denied.source) assert.fail(chunk);
    },
    { code: "budget" },
  );
  assert.equal(calls, 8);
  assert.equal(debits.length, 8);
}
