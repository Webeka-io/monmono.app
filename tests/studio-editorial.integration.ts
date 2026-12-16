import { test } from "node:test";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { createStudioDatabase } from "./studio-database";
import { transaction } from "@/lib/studio/db";
import {
  emptyContent,
  generateContent,
  reserveScript,
} from "@/lib/studio/editorial";

// Real AI SDK, PostgreSQL and transaction locks. The only double is the
// Gateway HTTP endpoint, with network access disabled for every URL.
test("Génération structurée, réponse invalide et quotas concurrents", async (t) => {
  await createStudioDatabase(t);
  const old = process.env;
  t.after(() => {
    process.env = old;
  });
  process.env = {
    ...old,
    PACO_SCRIPT_LOCAL: "false",
    PACO_STUDIO_MODEL: "test/structured",
    AI_GATEWAY_API_KEY: randomUUID(),
    PACO_SCRIPT_DAILY: "2",
    PACO_SCRIPT_MONTHLY: "4",
  };
  const requests: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      assert.match(String(url), /\/language-model$/);
      requests.push(String(options.body));
      const output =
        requests.length === 1
          ? { explanation: "Repère les espaces entre les voitures." }
          : { rights: "cleared" };
      return Response.json({
        finishReason: { unified: "stop", raw: "stop" },
        content: [{ type: "text", text: JSON.stringify(output) }],
        usage: { inputTokens: { total: 150 }, outputTokens: { total: 20 } },
      });
    },
  );
  const original = emptyContent("Le ballon", "defi");
  original.instagram.caption = "texte privé hors contexte";
  const result = await generateContent(original, "defi", "phrase");
  assert.match(result.explanation, /espaces/);
  assert.equal(original.explanation, "");
  assert.ok(!requests[0].includes(original.instagram.caption));
  assert.equal(result.instagram.caption, original.instagram.caption);
  await assert.rejects(generateContent(original, "defi", "phrase"), {
    status: 503,
  });
  await assert.rejects(generateContent(original, "defi", "scene"), {
    status: 429,
  });
  assert.equal(requests.length, 2);
  const concurrent = await Promise.allSettled(
    Array.from({ length: 10 }, () => reserveScript(30, 4, "scene")),
  );
  assert.equal(concurrent.filter((x) => x.status === "fulfilled").length, 2);
  const events = await transaction(
    async (db) =>
      (
        await db.query(
          "select kind,detail from studio.paco_events where kind='script_request'",
        )
      ).rows,
  );
  assert.equal(events.length, 4);
  assert.ok(events.every((e) => ["phrase", "scene"].includes(e.detail)));
});
