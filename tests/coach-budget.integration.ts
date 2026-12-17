import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { createStudioDatabase } from "./studio-database";
import {
  claimTurn,
  reserveEleven,
  reserveOpenAI,
  voiceBudgetAvailable,
  withVoiceBudget,
  coachBudgetReady,
  coachCounters,
  voiceBudgetReady,
} from "@/lib/ai/coach-budget";
import { consumeQuota, transaction } from "@/lib/studio/db";

test("Coach direct · les plafonds ne se renouvellent ni à minuit ni à la remise en ligne", async (t) => {
  await createStudioDatabase(t);
  const old = process.env;
  t.after(() => {
    process.env = old;
  });
  process.env = {
    ...old,
    PACO_COACH_PROVIDER: "openai",
    PACO_COACH_MAX_USD_CENTS: "8",
    PACO_COACH_CREDITS_UNTIL: "2027-01-13",
    PACO_VOICE_TRANSPORT: "direct",
    PACO_VOICE_MONTHLY_BUDGET_CENTS: "38",
    PACO_VOICE_MAX_CREDITS: "240",
  };
  assert.equal(voiceBudgetReady(), true);
  assert.equal(await voiceBudgetAvailable(), true);
  const id = randomUUID(),
    key = randomUUID();
  const onlyOne = async (fn: () => Promise<unknown>) => {
    const results = await Promise.allSettled(Array.from({ length: 6 }, fn));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1);
  };
  await onlyOne(() => claimTurn(id, key));
  await transaction(async (db) => {
    await db.query(
      "update studio.paco_limits set stamp=now()-interval '31 days'",
    );
    await consumeQuota(db, id, 1);
  });
  await assert.rejects(claimTurn(id, key), /budget/);
  await claimTurn(id, randomUUID());
  await onlyOne(() =>
    withVoiceBudget(() => reserveOpenAI("transcription", 60000)),
  );
  await assert.rejects(reserveEleven(12), /budget/);
  await onlyOne(() => withVoiceBudget(() => reserveEleven(240)));
  assert.equal(await voiceBudgetAvailable(), false);
  await withVoiceBudget(() => reserveOpenAI("text", 10000));
  await assert.rejects(
    withVoiceBudget(() => reserveOpenAI("text", 1)),
    /budget/,
  );
  await reserveOpenAI("text", 10000);
  await assert.rejects(reserveOpenAI("text", 1), /budget/);
  assert.deepEqual((await coachCounters()).used, {
    openai: 80000,
    eleven: 240,
    voice: 380000,
  });
  for (const n of [0, -5, 1.2, NaN, Infinity, 60001])
    await assert.rejects(reserveOpenAI("transcription", n), /budget/);
  const changed = (v: Record<string, string>) => ({ ...process.env, ...v });
  assert.equal(coachBudgetReady(changed({ VERCEL_ENV: "preview" })), false);
  assert.equal(
    coachBudgetReady(changed({ PACO_COACH_CREDITS_UNTIL: "2027-01-14" })),
    false,
  );
  assert.equal(
    coachBudgetReady(changed({ PACO_COACH_MAX_USD_CENTS: "1501" })),
    false,
  );
  assert.equal(
    voiceBudgetReady(changed({ PACO_VOICE_MAX_CREDITS: "3001" })),
    false,
  );
  assert.equal(
    voiceBudgetReady(changed({ PACO_VOICE_MONTHLY_BUDGET_CENTS: "1001" })),
    false,
  );
  const now = Date.now;
  t.mock.method(Date, "now", () => Date.parse("2027-01-13T23:00:00Z"));
  assert.equal(coachBudgetReady(), false);
  t.mock.restoreAll();
  assert.equal(Date.now, now);
});
