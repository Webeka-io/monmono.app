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

// Real PostgreSQL reservations. OpenAI HTTP is intercepted for every URL.
test("Génération structurée, réponse invalide et quotas concurrents", async (t) => {
  await createStudioDatabase(t);
  const old = process.env;
  t.after(() => {
    process.env = old;
  });
  process.env = {
    ...old,
    PACO_SCRIPT_LOCAL: "false",
    PACO_STUDIO_PROVIDER: "openai",
    PACO_STUDIO_MODEL: "gpt-6.3-astra",
    PACO_OPENAI_API_KEY: randomUUID(),
    PACO_OPENAI_ORG_ID: randomUUID(),
    PACO_OPENAI_INCLUDED_USD: "100",
    PACO_OPENAI_INCLUDED_UNTIL: "2040-01-01",
    PACO_OPENAI_DAILY_USD: "5",
    PACO_OPENAI_MONTHLY_USD: "10",
    PACO_ASTRA_DAILY_BUDGET: "3",
    PACO_ASTRA_MONTHLY_BUDGET: "4",
    PACO_SCRIPT_DAILY: "2",
    PACO_SCRIPT_MONTHLY: "4",
  };
  const requests: string[] = [];
  t.mock.method(
    globalThis,
    "fetch",
    async (url: string, options: RequestInit) => {
      if (String(url) === "https://api.openai.com/v1/models/gpt-6.3-astra")
        return Response.json({ id: "gpt-6.3-astra" });
      assert.equal(String(url), "https://api.openai.com/v1/responses");
      assert.equal(
        new Headers(options.headers).get("OpenAI-Organization"),
        process.env.PACO_OPENAI_ORG_ID,
      );
      requests.push(String(options.body));
      const output =
        requests.length === 1
          ? { explanation: "Repère les espaces entre les voitures." }
          : { rights: "cleared" };
      return Response.json({
        status: "completed",
        model: "gpt-6.3-astra",
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: JSON.stringify(output) }],
          },
        ],
        usage: { input_tokens: 150, output_tokens: 20 },
      });
    },
  );
  const original = emptyContent("Le ballon", "defi");
  original.instagram.caption = "texte privé hors contexte";
  original.claim = "law";
  original.sources = [
    {
      article: "Code de la route · R413-17",
      url: "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000047794480",
      checkedOn: "2023-07-08",
      effectiveFrom: "2023-07-08",
      validUntil: "",
      context: "Obstacles prévisibles",
      excerpt:
        "régler cette dernière en fonction de l'état de la chaussée, des difficultés de la circulation, notamment sur les voies adjacentes et des obstacles prévisibles.",
      reviewer: "",
      status: "pending",
    },
  ];
  const result = await generateContent(original, "defi", "phrase");
  assert.equal(result.sources[0].status, "pending");
  assert.equal(result.sources[0].reviewer, "");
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
  const receipts = await transaction(
    async (db) =>
      (
        await db.query(
          "select actual,details from studio.paco_costs where provider='astra'",
        )
      ).rows,
  );
  assert.equal(receipts.length, 2);
  assert.ok(
    receipts.every(
      (r) =>
        Number(r.actual) === 1 &&
        r.details.inputTokens === 150 &&
        r.details.outputTokens === 20,
    ),
  );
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
