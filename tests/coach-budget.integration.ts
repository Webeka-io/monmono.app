import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createStudioDatabase } from "./studio-database";
import { gatewayEnv } from "./gateway-fixture";
import {
  claimTurn,
  voiceBudgetAvailable,
  coachBudgetReady,
  coachCounters,
  voiceBudgetReady,
} from "@/lib/ai/coach-budget";
import { consumeQuota, transaction } from "@/lib/studio/db";

test("Le crédit direct reste épuisé et isolé, les tours concurrents sont toujours bloqués", async (t) => {
  await createStudioDatabase(t);
  const old = process.env;
  t.after(() => {
    process.env = old;
  });
  process.env = {
    ...old,
    ...gatewayEnv(),
    PACO_COACH_MAX_USD_CENTS: "8",
    PACO_COACH_CREDITS_UNTIL: "2027-01-13",
    PACO_VOICE_MAX_CREDITS: "240",
  };
  await transaction(async (db) => {
    await db.query(`insert into studio.paco_limits(key,stamp,hits) values
      ('coach:v1:openai',now()-interval '31 days',80000),
      ('coach:v1:eleven',now()-interval '31 days',240),
      ('coach:v1:voice',now()-interval '31 days',380000)`);
  });
  assert.equal(voiceBudgetReady(), true);
  const id = randomUUID(),
    key = randomUUID();
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, () => claimTurn(id, key)),
  );
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  await transaction(async (db) => {
    await db.query(
      "update studio.paco_limits set stamp=now()-interval '31 days'",
    );
    await consumeQuota(db, id, 1);
  });
  await assert.rejects(claimTurn(id, key), /budget/);
  await claimTurn(id, randomUUID());
  const exhausted = { openai: 80000, eleven: 240, voice: 380000 };
  assert.deepEqual((await coachCounters()).used, exhausted);
  t.mock.method(Date, "now", () => Date.parse("2027-01-13T23:00:00Z"));
  assert.equal(coachBudgetReady(), true);
  assert.equal(voiceBudgetReady(), true);
  process.env.PACO_AI_MODE = "off";
  process.env.PACO_COACH_PROVIDER = "openai";
  assert.equal(coachBudgetReady(), false);
  assert.equal(voiceBudgetReady(), false);
  assert.equal(await voiceBudgetAvailable(), false);
  await assert.rejects(claimTurn(id, randomUUID()), /budget/);
  assert.deepEqual((await coachCounters()).used, exhausted);
});
