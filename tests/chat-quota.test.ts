import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { AccessError, DuplicateUsage, Exhausted } from "../lib/access";
import { chatReservation } from "../lib/ai/chat-quota";
import { chatInput } from "../lib/ai/schema";
import { studentBalances } from "./student-balances";
import { quotaRules } from "../lib/billing/quotas";

test("les limites mensuelles de Paco conservent les plafonds journaliers historiques", () => {
  const limits = quotaRules("pilot", {
    PACO_ANALYSIS_LIMIT: "2",
    PACO_TRANSCRIBE_LIMIT: "4",
    PACO_V2_PREMIUM_CHAT_DAY: "500",
  });
  assert.deepEqual(limits.analysis, { day: 2, month: 30 });
  assert.deepEqual(limits.transcribe, { day: 4, month: 30, lifetime: null });
  assert.deepEqual(limits.chat, { day: 50, month: 300 });
  assert.equal(quotaRules("premium", {}).analysis.day, 12);
  assert.equal(quotaRules("free", {}).chat.day, 3);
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
