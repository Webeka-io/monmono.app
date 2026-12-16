import { readVoice, subscriptionUrl, voicePlan } from "./studio-voice-fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { budgetCheck, kitCheck, voiceCheck } from "../worker/health";
import { voiceId } from "../worker/engine";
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
  const env = {
    PACO_ASTRA_DAILY_BUDGET: "30",
    PACO_ASTRA_MONTHLY_BUDGET: "120",
    PACO_SEARCH_DAILY_BUDGET: "10",
    PACO_SEARCH_MONTHLY_BUDGET: "40",
    PACO_DAILY_BUDGET: "5",
    PACO_OPENAI_INCLUDED_USD: "100",
    PACO_OPENAI_INCLUDED_UNTIL: "2040-01-01",
    PACO_OPENAI_DAILY_USD: "5",
    PACO_OPENAI_MONTHLY_USD: "30",
    PACO_ELEVENLABS_CHARACTER_LIMIT: "90000",
    PACO_MONTHLY_BUDGET: "20",
    PACO_COST_PER_CHARACTER: "0.0001",
  };
  assert.equal(budgetCheck({}).ok, false);
  assert.equal(budgetCheck({ ...env, PACO_ASTRA_DAILY_BUDGET: "0" }).ok, false);
  assert.equal(budgetCheck(env).ok, true);
  assert.match(budgetCheck(env).detail, /1,05 €/);
  const expiry = new Date("2040-01-01T00:00:00Z");
  assert.equal(budgetCheck(env, expiry).ok, false);
  assert.equal(budgetCheck(env, new Date("2039-01-01"), 100).ok, false);
  assert.match(budgetCheck(env, new Date("2039-01-01"), 30).detail, /70 USD/);
});

test("Kit absent et quota épuisé sans appel facturable", async () => {
  Object.assign(process.env, {
    PACO_KIT_DIR: "",
    ELEVENLABS_API_KEY: "test",
    ELEVENLABS_VOICE_ID: voiceId,
    PACO_RENDER_OFFLINE: "false",
  });
  const kit = await kitCheck();
  assert.equal(kit.ok, false);
  assert.match(kit.detail, /manifeste.json/);
  let calls = 0;
  const provider: typeof fetch = async (url, options) => {
    assert.equal(options?.method ?? "GET", "GET");
    calls++;
    return String(url) === subscriptionUrl
      ? Response.json({ ...voicePlan, character_count: 100 })
      : readVoice(url);
  };
  assert.equal((await voiceCheck(false, provider)).ok, null);
  assert.equal(calls, 0);
  assert.equal((await voiceCheck(true, provider)).ok, false);
  assert.equal(calls, 3);
  assert.equal(
    (await voiceCheck(true, async (url) => readVoice(url))).ok,
    true,
  );
});
