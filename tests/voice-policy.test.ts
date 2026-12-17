import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import {
  authorizedVoice,
  paidCredit,
  validVoicePrice,
  allowance,
  voiceMode,
  describeVoice,
  unavailable,
  realVoiceReady,
} from "../lib/vocal/policy";
import { signedUsage } from "../lib/vocal/receipt";
import { targetSchema } from "../lib/vocal/types";
test("Vocal · aucun mode payant sans preuve de coupure, simulation locale seulement", () => {
  const mock = {
    PACO_VOICE_MODE: "mock",
    APP_URL: "http://127.0.0.1:3000",
    SUPABASE_ENV: "local",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  };
  assert.equal(voiceMode({}), "off");
  assert.ok(authorizedVoice("a", mock));
  assert.equal(voiceMode({ ...mock, VERCEL: "1" }), "off");
  assert.equal(voiceMode({ ...mock, SUPABASE_ENV: "production" }), "off");
  assert.equal(
    voiceMode({ ...mock, APP_URL: "https://www.monmono.app" }),
    "off",
  );
  for (const [mode, env] of [
    ["test", "preview"],
    ["live", "production"],
  ]) {
    const config = {
      PACO_VOICE_MODE: mode,
      SUPABASE_ENV: env,
      VERCEL_ENV: env,
      PACO_VOICE_TEST_USER_IDS: "test",
    };
    assert.equal(authorizedVoice("test", config), false);
    assert.equal(authorizedVoice("intrus", config), false);
  }
  assert.equal(realVoiceReady(), false);
  assert.equal(allowance("free"), 120);
  assert.equal(allowance("premium"), 1200);
  assert.equal(allowance("pilot", {}), 1200);
  assert.equal(allowance("pilot", { PACO_VOICE_PILOT_SECONDS: "300" }), 300);
  assert.equal(
    targetSchema.safeParse({ mode: "question", profile: "intrus" }).success,
    false,
  );
});
test("Vocal · prix à 9,99 € TTC, période payée, résiliation à terme, contrôle du produit et de la devise", () => {
  const start = Date.parse("2026-12-17T15:00:00Z"),
    end = Date.parse("2027-01-17T15:00:00Z");
  const price = {
    id: "price_test",
    livemode: false,
    unit_amount: 999,
    currency: "eur",
    product: "prod_monmono",
    active: true,
    tax_behavior: "inclusive",
    recurring: { interval: "month", interval_count: 1 },
  };
  const item = {
    price,
    quantity: 1,
    current_period_start: start / 1000,
    current_period_end: end / 1000,
  };
  const sub = {
    status: "active",
    id: "sub_MM",
    customer: "cus_MM",
    livemode: false,
    pause_collection: null,
    cancel_at_period_end: true,
    latest_invoice: { status: "paid", currency: "eur", amount_paid: 999 },
    items: { data: [item] },
  };
  const proof = {
    price: price.id,
    product: price.product,
    subscription: sub.id,
    customer: sub.customer,
    end: new Date(end).toISOString(),
  };
  assert.equal(paidCredit(sub, proof, start)?.limit, 1200);
  assert.equal(paidCredit(sub, proof, end - 1)?.end, proof.end);
  assert.equal(paidCredit(sub, proof, end), null);
  assert.equal(paidCredit(sub, proof, start - 1), null);
  for (const bad of [
    { currency: "usd" },
    { active: false },
    { product: "prod_other" },
    { livemode: true },
    { tax_behavior: "exclusive" },
    { unit_amount: 990 },
    { recurring: { interval: "year", interval_count: 1 } },
  ])
    assert.equal(
      validVoicePrice({ ...price, ...bad }, proof.price, proof.product),
      false,
    );
  for (const bad of [
    { customer: "cus_else" },
    { id: "sub_old" },
    { status: "canceled" },
    { latest_invoice: null },
    { latest_invoice: { ...sub.latest_invoice, status: "open" } },
  ])
    assert.equal(paidCredit({ ...sub, ...bad }, proof, start), null);
  assert.equal(
    paidCredit(
      sub,
      { ...proof, end: new Date(end + 1000).toISOString() },
      start,
    ),
    null,
  );
});
test("Vocal · le budget collectif suspend aussi les invitations à acheter", () => {
  const state = {
    remaining: 0,
    used: 120,
    maxSeconds: 0,
    consent: true,
    active: null,
    available: false,
  };
  const credit = { plan: "free" as const, limit: 120 };
  const down = describeVoice(credit, state, true, true, true, "mock");
  assert.equal(down.offer, false);
  assert.equal(down.message, unavailable);
  assert.equal(
    describeVoice(
      credit,
      { ...state, available: true },
      true,
      true,
      true,
      "mock",
    ).offer,
    true,
  );
  assert.match(
    describeVoice(
      { ...credit, plan: "premium", limit: 1200, end: "2031-02-17T12:00Z" },
      { ...state, available: true },
      true,
      true,
      true,
      "mock",
    ).message!,
    /17 février 2031/,
  );
});
test("Vocal · signature du corps exact, fraîcheur et rattachement au compte fournisseur", () => {
  const secret = "cle-de-test-fictive-non-fonctionnelle";
  const ts = 1900000000;
  const expected = {
    agentId: "agent_1",
    conversationId: "conv_1",
    created: (ts - 48) * 1000,
  };
  const event = {
    type: "post_call_transcription",
    event_timestamp: ts,
    data: {
      agent_id: "agent_1",
      conversation_id: "conv_1",
      transcript: [{ message: "donnée à ignorer" }],
      metadata: {
        start_time_unix_secs: ts - 45,
        call_duration_secs: 45,
        cost: 4,
      },
    },
  };
  const raw = Buffer.from(JSON.stringify(event));
  const sign = (raw: Buffer) =>
    "t=" +
    ts +
    ",v0=" +
    createHmac("sha256", secret)
      .update(ts + ".")
      .update(raw)
      .digest("hex");
  const hdr = sign(raw);
  const now = ts * 1000;
  assert.deepEqual(signedUsage(raw, hdr, secret, expected, now), {
    seconds: 45,
    credits: 4,
  });
  assert.equal(signedUsage(raw, hdr, secret, expected, now + 301000), null);
  assert.equal(
    signedUsage(raw, hdr, secret, { ...expected, agentId: "agent_2" }, now),
    null,
  );
  assert.equal(
    signedUsage(
      raw,
      hdr,
      secret,
      { ...expected, conversationId: "conv_2" },
      now,
    ),
    null,
  );
  assert.equal(
    signedUsage(
      Buffer.concat([raw, Buffer.from(" ")]),
      hdr,
      secret,
      expected,
      now,
    ),
    null,
  );
  assert.equal(signedUsage(raw, null, secret, expected, now), null);
  const wrong = Buffer.from(
    JSON.stringify({ ...event, type: "post_call_audio" }),
  );
  assert.equal(signedUsage(wrong, sign(wrong), secret, expected, now), null);
});
