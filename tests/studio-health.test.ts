import { textRates, textUSD, voiceQuote } from "../worker/studio-rates";
import { studioEnv } from "./studio-voice-fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetCheck, kitCheck, voiceCheck } from "../worker/health";
import { astraCheck } from "../worker/health";
import { videoMetadata } from "../scripts/studio-check";
import { digest, mailConfig } from "../worker/reminders";

test("Le récapitulatif exclut exports altérés, absents et dates occupées", () => {
  const ready = {
    day: "2032-01-05",
    state: "ready",
    occupied: false,
    path: "video",
    sha256: "ok",
    test_only: false,
  };
  const summary = digest(
    [
      ready,
      { ...ready, day: "2032-01-06", sha256: "ancien" },
      { ...ready, day: "2032-01-07", occupied: true },
      { ...ready, day: "2032-01-08", path: null },
    ],
    new Map([["video", "ok"]]),
  );
  assert.equal(summary.ready, 1);
  assert.equal(summary.blocked, 2);
  assert.match(summary.message, /1 vidéo à vérifier/);
  assert.doesNotMatch(summary.message, /2032-01-07/);
  assert.equal(mailConfig(), null);
});

test("Budget complet exigé et estimation avant toute activation", () => {
  const env = { ...studioEnv(), PACO_STUDIO_VOICE_USD_PER_CHARACTER: "0.0001" };
  assert.equal(budgetCheck({}).ok, false);
  assert.equal(budgetCheck({ ...env, PACO_ASTRA_DAILY_BUDGET: "0" }).ok, false);
  assert.equal(budgetCheck(env).ok, true);
  assert.match(budgetCheck(env).detail, /1,05 €/);
  for (const key of [
    "PACO_STUDIO_MONTHLY_USD",
    "PACO_STUDIO_DAILY_USD",
    "PACO_STUDIO_SEARCH_USD",
    "PACO_STUDIO_VOICE_USD_PER_CHARACTER",
    "PACO_STUDIO_EUR_PER_USD",
    "PACO_STUDIO_INPUT_USD_PER_MILLION",
    "PACO_STUDIO_RATE_DATE",
  ])
    for (const value of ["", "0", "NaN", "-1"])
      assert.equal(budgetCheck({ ...env, [key]: value }).ok, false);
  assert.equal(
    budgetCheck(
      { ...env, PACO_STUDIO_RATE_DATE: "2040-01-01" },
      new Date("2039-01-01"),
    ).ok,
    false,
  );
  assert.equal(budgetCheck(env, new Date("2039-01-01"), 30).ok, false);
  assert.match(budgetCheck(env, new Date("2039-01-01"), 10).detail, /20 USD/);
});

test("Kit, modèle et voix contrôlés sans requête, même en diagnostic de déploiement", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    assert.fail("aucune requête fournisseur"),
  );
  const env = studioEnv();
  process.env.PACO_KIT_DIR = "";
  const kit = await kitCheck();
  assert.equal(kit.ok, false);
  assert.match(kit.detail, /manifeste.json/);
  assert.equal(voiceCheck(false, env).ok, null);
  assert.equal(voiceCheck(true, env).ok, true);
  assert.equal(
    voiceCheck(true, { ...env, PACO_GATEWAY_VERIFIED_ALIGNMENT: "false" }).ok,
    false,
  );
  assert.equal(
    astraCheck(true, { ...env, PACO_GATEWAY_VERIFIED_STUDIO_SEARCH: "false" })
      .ok,
    false,
  );
  assert.equal(astraCheck(true, env).ok, true);
  assert.deepEqual(
    await videoMetadata({
      ...env,
      VERCEL_ENV: "production",
      PACO_VIDEO_PROBE: "metadata",
    }),
    { voice: "WORKER_ONLY", astra: "BLOCKED" },
  );
});

test("Prix du Studio · recherche incluse ou facturée une seule fois et change daté", () => {
  const env = studioEnv();
  assert.equal(textUSD(textRates(true, env), 1500, 20), 0.0228);
  assert.equal(
    textUSD(
      textRates(true, { ...env, PACO_STUDIO_SEARCH_USD: "included" }),
      1500,
      20,
    ),
    0.0128,
  );
  assert.equal(
    textUSD(textRates(false, { ...env, PACO_STUDIO_SEARCH_USD: "" }), 1500, 20),
    0.0128,
  );
  assert.throws(() => textRates(true, { ...env, PACO_STUDIO_SEARCH_USD: "0" }));
  assert.throws(() => voiceQuote(1000, { ...env, PACO_STUDIO_FX_SOURCE: "" }));
  const price = voiceQuote(1000, {
    ...env,
    PACO_STUDIO_VOICE_USD_PER_CHARACTER: "0.00008",
    PACO_STUDIO_EUR_PER_USD: "0.92",
  });
  assert.equal(price.eur, 0.0736);
  assert.equal(price.provisionUSD, 0.08);
});
