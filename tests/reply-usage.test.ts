import test from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { replyTotals, parisMonth } from "../lib/ai/reply-totals";
import { periods } from "../lib/profit/calendar";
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
  ].map((entry) => ({
    ...entry,
    operation: randomUUID(),
    model: "elevenlabs/eleven-flash-v2.5",
    characters: 0,
    completed_at: null,
    practice_day: at.slice(0, 10),
  }));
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
  assert.equal(first.flashSuccess, 1);
  assert.equal(first.unknownCharacters, 1);
  assert.equal(first.characters, 0);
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
    provision: 0,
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

test("Vocaux · un reçu Gateway à zéro conserve une seule estimation ElevenLabs", () => {
  const operation = randomUUID();
  const expense: AICost = {
    id: randomUUID(),
    operation,
    session: operation,
    account: "demo",
    at: "2026-12-17T00:00:00Z",
    feature: "voice",
    step: "speech",
    plan: "premium",
    state: "incomplete",
    micros: null,
    actual: 0,
    estimated: 10090,
    byok: true,
    upstreamUsd: "0.0108",
  };
  const [row] = replyTotals([expense, expense], [], "test");
  assert.equal(row.voiceReply.actual, 0);
  assert.equal(row.voiceReply.estimated, 10090);
  assert.equal(row.voiceReply.missing, 1);
  assert.equal(row.call.estimated, 0);
});

test("Vocaux · chaque proposition, demande, synthèse et réécoute appartient à sa propre période", () => {
  const user_id = randomUUID();
  const decision = {
    user_id,
    operation: randomUUID(),
    model: "elevenlabs/eleven-v4",
    practice_day: "2026-03-31",
    listened_at: "2026-03-31T21:59:59Z",
    completed_at: "2026-03-31T22:00:00Z",
    outcome: "success",
    characters: 157,
  };
  const failed = {
    ...decision,
    operation: randomUUID(),
    practice_day: "2026-04-02",
    listened_at: "2026-04-02T18:24:30Z",
    completed_at: "2026-04-02T18:24:31Z",
    outcome: "fallback",
  };
  const offerWithoutClick = {
    ...decision,
    operation: randomUUID(),
    practice_day: "2026-04-02",
    listened_at: null,
    completed_at: null,
    outcome: "offered",
  };
  const decisions = [decision, decision, failed, offerWithoutClick];
  const replay = { user_id, requested_at: "2026-04-07T21:00:00Z", seq: 11 };
  const replays = [
    replay,
    replay,
    { ...replay, seq: 12 },
    { ...replay, seq: 13, requested_at: "2026-04-30T22:00:00Z" },
  ];
  const charge: AICost = {
    id: randomUUID(),
    operation: failed.operation,
    session: failed.operation,
    account: createHash("sha256")
      .update("monmono:finance:v1:" + user_id)
      .digest("hex"),
    at: failed.listened_at,
    feature: "voice",
    step: "speech",
    plan: "premium",
    state: "actual",
    actual: 200,
    micros: 200,
    estimated: 240,
    provision: 300,
    technical: "failed",
  };
  const distinctFailure = randomUUID();
  const costs: AICost[] = [
    charge,
    charge,
    {
      ...charge,
      id: randomUUID(),
      operation: distinctFailure,
      session: distinctFailure,
      technical: "unknown",
      state: "incomplete",
      actual: null,
      micros: null,
      estimated: null,
      pending: 300,
    },
  ];
  function forPeriod(from: string, to: string) {
    const { current } = periods(
      { span: "custom", from, to },
      new Date("2026-06-01T22:00:00Z"),
    );
    const rows = replyTotals(costs, decisions, "test", current, replays);
    assert.equal(rows.length, 1);
    return rows[0];
  }
  const march = forPeriod("2026-03-01", "2026-03-31");
  assert.deepEqual(
    [
      march.offered,
      march.listened,
      march.success,
      march.characters,
      march.replays,
      march.voiceReply.attempts,
    ],
    [1, 1, 0, 0, 0, 0],
  );
  const april = forPeriod("2026-04-01", "2026-04-30");
  assert.deepEqual(
    [
      april.offered,
      april.listened,
      april.success,
      april.characters,
      april.replays,
      april.fallback,
    ],
    [2, 1, 1, 157, 2, 1],
  );
  assert.deepEqual(april.voiceReply, {
    actual: 200,
    estimated: 0,
    provision: 600,
    pending: 300,
    attempts: 2,
    missing: 1,
  });
  assert.equal(april.flashSuccess, 0);
  assert.equal(april.call.attempts, 0);
  assert.equal(april.account, march.account);
  const may = forPeriod("2026-05-01", "2026-05-31");
  assert.deepEqual(
    [
      may.offered,
      may.listened,
      may.success,
      may.characters,
      may.replays,
      may.voiceReply.actual,
    ],
    [0, 0, 0, 0, 1, 0],
  );
});
