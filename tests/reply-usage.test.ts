import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { replyTotals, parisMonth } from "../lib/ai/reply-totals";
import type { AICost } from "../lib/profit/contracts";

test("Rentabilité de Paco · début du mois de Paris indépendant du changement d’heure", () => {
  assert.equal(
    parisMonth(new Date("2026-03-31T21:59:00Z")).from,
    "2026-02-28T23:00:00.000Z",
  );
  assert.equal(
    parisMonth(new Date("2026-03-31T22:00:00Z")).from,
    "2026-03-31T22:00:00.000Z",
  );
  assert.equal(
    parisMonth(new Date("2026-11-01T01:00:00Z")).from,
    "2026-10-31T23:00:00.000Z",
  );
});

test("Rentabilité de Paco · rapproche les offres et les dépenses sans identifiant brut ni double comptage", () => {
  const uid = randomUUID(),
    other = randomUUID(),
    id = randomUUID(),
    at = "2026-12-17T00:00:00Z";
  const account = createHash("sha256")
    .update("monmono:finance:v1:" + uid)
    .digest("hex");
  const base: AICost = {
    id,
    at,
    account,
    plan: "pilot",
    feature: "chat",
    state: "actual",
    micros: 40,
    actual: 40,
    estimated: 60,
  };
  const offers = [
    { user_id: uid, listened_at: at, outcome: "success" },
    { user_id: uid, listened_at: at, outcome: "fallback" },
    { user_id: other, listened_at: null, outcome: "offered" },
  ];
  const rows = replyTotals(
    [
      base,
      {
        ...base,
        id: randomUUID(),
        feature: "transcribe",
        state: "estimated",
        actual: null,
        estimated: 60,
        micros: 60,
        pending: 10,
      },
      {
        ...base,
        id: randomUUID(),
        feature: "voice",
        step: "speech",
        session: id,
        operation: id,
        actual: 50,
        micros: 50,
      },
      {
        ...base,
        id: randomUUID(),
        feature: "voice",
        step: "speech",
        session: id,
        operation: id,
        state: "incomplete",
        actual: null,
        estimated: null,
        micros: null,
        pending: 100,
      },
      { ...base, id: randomUUID(), feature: "analysis" },
      {
        ...base,
        id: randomUUID(),
        feature: "voice",
        step: "speech",
        session: randomUUID(),
        operation: randomUUID(),
      },
    ],
    offers,
    "test",
  );
  assert.equal(rows.length, 2);
  const first = rows.find((row) => row.listened === 2)!;
  assert.ok(first);
  assert.match(first.account, /^MM-[A-F0-9]{16}$/);
  assert.equal(first.success, 1);
  assert.equal(first.fallback, 1);
  assert.equal(first.offered, 2);
  assert.equal(first.call.actual, 40);
  assert.equal(first.analysis.actual, 40);
  assert.equal(first.chat.actual, 40);
  assert.equal(first.chat.estimated, 0);
  assert.equal(first.transcription.estimated, 60);
  assert.equal(first.transcription.pending, 10);
  assert.deepEqual(first.voiceReply, {
    actual: 50,
    estimated: 0,
    pending: 100,
    attempts: 2,
    missing: 1,
  });
  assert.equal(rows.find((row) => row.listened === 0)?.voiceReply.attempts, 0);
  for (const token of [uid, other, account, id, at])
    assert.ok(!JSON.stringify(rows).includes(token));
  assert.ok(
    !replyTotals([], offers, "live").some(
      (row) => row.account === first.account,
    ),
  );
});
