import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  gatewayRoute,
  openGateway,
  gatewayGeneration,
} from "../lib/ai/gateway";
import { gatewayEnv, gatewayPreviewEnv } from "./gateway-fixture";

test("Ancien financement direct, secrets croisés et configuration ambiguë ne donnent jamais accès", () => {
  const env = gatewayEnv();
  for (const patch of [
    { PACO_AI_MODE: "off" },
    { PACO_AI_MODE: "typo" },
    { PACO_AI_MODE: undefined },
    { PACO_COACH_PROVIDER: "openai" },
    { PACO_TEXT_GRANT: "true" },
    {
      AI_GATEWAY_API_KEY: "",
      OPENAI_API_KEY: "obsolete",
      PACO_COACH_OPENAI_API_KEY: "unused",
      PACO_OPENAI_API_KEY: "unused",
    },
    { PACO_GATEWAY_BILLING_VERIFIED: "false" },
    { PACO_GATEWAY_KEY_SHA256: "invalid" },
    { PACO_GATEWAY_PRIVACY_VERIFIED: "false" },
    { PACO_CHAT_MODEL: "openai/other" },
    { PACO_GATEWAY_AUTH: "oidc" },
    { MONMONO_BILLING_SCHEMA: "20261216" },
    { PACO_GATEWAY_ENV: "live" },
  ])
    assert.equal(gatewayRoute("chat", { ...env, ...patch }).ok, false);
  assert.equal(
    gatewayRoute("chat", { ...env, PACO_COACH_CREDITS_UNTIL: "2000-01-01" }).ok,
    true,
  );
  const preview = gatewayPreviewEnv();
  assert.equal(gatewayRoute("chat", preview).ok, true);
  for (const patch of [
    { VERCEL_TEAM_ID: "foreign" },
    { VERCEL_PROJECT_ID: "foreign" },
    { VERCEL_ENV: "production" },
  ])
    assert.equal(gatewayRoute("chat", { ...preview, ...patch }).ok, false);
  const live = {
    ...preview,
    VERCEL_ENV: "production",
    SUPABASE_ENV: "production",
    PACO_GATEWAY_ENV: "live",
    APP_URL: "https://www.monmono.app",
    NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
    PACO_GATEWAY_SCOPE: "monmono-live",
  };
  assert.equal(gatewayRoute("analysis", live).ok, true);
  assert.equal(gatewayRoute("studio", live, "worker").ok, false);
});

test("Lecture du justificatif strictement bornée au même périmètre et à GET", async () => {
  const env = gatewayEnv();
  let n = 0;
  const read: typeof fetch = async (url, init) => {
    n++;
    assert.equal(
      String(url),
      "https://ai-gateway.vercel.sh/v1/generation?id=gen_demo",
    );
    assert.equal(init?.method, "GET");
    assert.equal(init?.redirect, "error");
    return new Response(null, { status: 404 });
  };
  for (const [id, scope] of [
    ["gen_demo", "monmono-live"],
    ["../other", "monmono-test"],
  ])
    await assert.rejects(
      gatewayGeneration(id, scope, AbortSignal.timeout(1000), env, "app", read),
    );
  assert.equal(
    (
      await gatewayGeneration(
        "gen_demo",
        "monmono-test",
        AbortSignal.timeout(1000),
        { ...env, PACO_AI_MODE: "off" },
        "app",
        read,
      )
    ).status,
    404,
  );
  assert.equal(n, 1);
});

test("Un adaptateur, une requête. Pas de nouvelle tentative sur refus ni envoi hors modèle", async () => {
  let n = 0;
  const env = gatewayEnv();
  const client = openGateway("chat", {
    env,
    fetch: async (url, init) => {
      n++;
      assert.equal(
        String(url),
        "https://ai-gateway.vercel.sh/v4/ai/language-model",
      );
      assert.equal(init?.redirect, "error");
      return Response.json(
        { error: { message: "refus", type: "error" } },
        { status: 503 },
      );
    },
  });
  const run = () =>
    client.gateway(client.route.model).doGenerate({
      prompt: [{ role: "user", content: [{ type: "text", text: "test" }] }],
    });
  await assert.rejects(async () => run());
  await assert.rejects(async () => run());
  assert.equal(n, 1);
  const wrong = openGateway("chat", {
    env,
    fetch: async () => {
      n++;
      throw Error();
    },
  });
  await assert.rejects(async () =>
    wrong.gateway("openai/other").doGenerate({ prompt: [] }),
  );
  assert.equal(n, 1);
});

test("Aucune inférence directe ni utilisation de clé fournisseur dans le code actif", () => {
  for (const root of ["app", "lib", "worker", "components", "scripts"]) {
    const files = readdirSync(root, {
      recursive: true,
      encoding: "utf8",
    }).filter((f) => /\.(?:[cm]?[jt]sx?)$/.test(f));
    for (const file of files) {
      const code = readFileSync(root + "/" + file, "utf8");
      assert.doesNotMatch(
        code,
        /api\.openai\.com|api\.elevenlabs\.io\/(?:v1\/)?text-to-speech|createOpenAI\(|\b(?:PACO_(?:COACH_)?)?OPENAI_(?:API_KEY|ORG_ID)\b/,
        root + "/" + file,
      );
      if (file !== "ai/gateway.ts")
        assert.doesNotMatch(
          code,
          /createGateway\(|ai-gateway\.vercel\.sh\/v[14]\//,
          root + "/" + file,
        );
    }
  }
});

test("Les tentatives Gateway documentées distinguent BYOK, bascule de modèle et route unique", async () => {
  const { gatewayEvidence } = await import("../lib/ai/gateway");
  const route = gatewayRoute("chat", gatewayEnv());
  assert.equal(route.ok, true);
  const evidence = (
    credentialType: string,
    provider = "openai",
    providerAttemptCount = 1,
    canonicalSlug = route.model,
  ) =>
    gatewayEvidence(
      {
        gateway: {
          routing: {
            modelAttempts: [
              {
                success: true,
                canonicalSlug,
                providerAttemptCount,
                providerAttempts: [{ success: true, provider, credentialType }],
              },
            ],
          },
        },
      },
      route,
    );
  assert.equal(evidence("system").unexpected, false);
  assert.equal(evidence("byok").byok, true);
  assert.equal(evidence("byok").unexpected, true);
  assert.equal(evidence("system", "azure").unexpected, true);
  assert.equal(evidence("system", "openai", 2).unexpected, true);
  assert.equal(evidence("system", "openai", 1, "other/model").unexpected, true);
  assert.equal(gatewayEvidence({}, route).byok, undefined);
});
