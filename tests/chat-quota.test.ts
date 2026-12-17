import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AccessError, DuplicateUsage, Exhausted } from "../lib/access";
import { chatReservation } from "../lib/ai/chat-quota";
import { chatInput } from "../lib/ai/schema";
import { studentBalances } from "./student-balances";
import { quotaRules } from "../lib/billing/quotas";
import { permissions } from "../lib/billing/policy";

test("Les droits de Paco suivent les quotas V2 du pilote, de Premium et de la découverte", () => {
  const limits = {
    PACO_ANALYSIS_LIMIT: "2",
    PACO_TRANSCRIBE_LIMIT: "4",
    PACO_CHAT_LIMIT: "50",
    PACO_V2_PREMIUM_CHAT_DAY: "21",
    PACO_V2_PREMIUM_ANALYSIS_MONTH: "11",
    PACO_V2_PREMIUM_TRANSCRIBE_DAY: "7",
  };
  for (const plan of ["pilot", "premium"] as const) {
    const rules = quotaRules(plan, limits);
    const rights = permissions(plan, limits);
    assert.deepEqual(rules.analysis, { month: 11 });
    assert.deepEqual(rules.transcribe, { day: 7, month: 30, lifetime: null });
    assert.deepEqual(rules.chat, { day: 21, month: 300 });
    assert.equal(rights.chatLimit, rules.chat.day);
    assert.equal(rights.analysisLimit, rules.analysis.month);
    assert.equal(rights.transcribeLimit, rules.transcribe.day);
    assert.equal(rights.fullHistory, true);
  }
  const free = permissions("free", limits);
  assert.equal(free.chatLimit, 3);
  assert.equal(free.analysisLimit, 2);
  assert.equal(free.transcribeLimit, 1);
  assert.equal(free.fullHistory, false);
  assert.equal(free.personalized, false);
});

test("Le mode limité interdit tout débit et ne peut pas forcer une réponse payante", async () => {
  const turn = {
    id: randomUUID(),
    conversationId: randomUUID(),
    text: "Ce matin, j’ai fait un créneau.",
  };
  assert.ok(chatInput.safeParse({ ...turn, localOnly: true }).success);
  assert.ok(!chatInput.safeParse({ ...turn, localOnly: false }).success);
  let reservations = 0;
  const reserve = async () => ++reservations;
  assert.equal(await chatReservation(false, reserve), null);
  assert.equal(reservations, 0);
  assert.equal(await chatReservation(true, reserve), 1);
});

test("Le dernier crédit dépensé ailleurs laisse le bilan disponible et les contrôles de fréquence actifs", async () => {
  const balance = studentBalances(true, true).chat;
  const fail = (error: Error) =>
    chatReservation(true, async () => {
      throw error;
    });
  assert.equal(await fail(new Exhausted("quota", balance, null)), null);
  for (const problem of [
    new Exhausted("rate_limit", balance, 60),
    new DuplicateUsage(false),
    new DuplicateUsage(true),
    new AccessError(403, "Changement de compte"),
  ])
    await assert.rejects(fail(problem), (error) => error === problem);
});
