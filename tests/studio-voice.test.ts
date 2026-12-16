import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepareVoice, voiceId } from "../worker/engine";
import {
  modelsUrl,
  readVoice,
  subscriptionUrl,
  voiceInfo,
  voicePlan,
  voiceRates,
  voiceUrl,
} from "./studio-voice-fixture";

const part = { kind: "answer" as const, text: "Oui." };
const signal = new AbortController().signal;
const key = "test-sans-reseau";

test("Voix · contrôle en lecture seule avant réservation, solde exact puis cache sans appel", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "paco-solde-"));
  t.after(() => rm(cache, { recursive: true, force: true }));
  const calls: string[] = [];
  const opts = {
    signal,
    charge: async (n: number) => {
      calls.push("réserve " + n);
    },
  };
  const provider = {
    key,
    id: voiceId,
    send: async (url: string | Request | URL, init?: RequestInit) => {
      assert.equal(init?.redirect, "error");
      assert.equal(init?.cache, "no-store");
      assert.equal(new Headers(init?.headers).get("xi-api-key"), key);
      if (init?.method === "GET") {
        assert.equal(init.body, undefined);
        calls.push(String(url));
        return String(url) === subscriptionUrl
          ? Response.json({ ...voicePlan, character_count: 96 })
          : readVoice(url);
      }
      assert.equal(init?.method, "POST");
      calls.push("synthèse");
      return Response.json({
        audio_base64: "A".repeat(128),
        alignment: {
          characters: [...part.text],
          character_start_times_seconds: [0, 0.1, 0.2, 0.3],
          character_end_times_seconds: [0.1, 0.2, 0.3, 0.4],
        },
      });
    },
  };
  const path = await prepareVoice(part, opts, cache, provider);
  assert.equal(await prepareVoice(part, opts, cache, provider), path);
  assert.deepEqual(calls, [
    voiceUrl,
    modelsUrl,
    subscriptionUrl,
    "réserve 4",
    "synthèse",
  ]);
});

test("Voix · abonnement, voix ou multiplicateur incertains bloquent toute dépense", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "paco-credit-"));
  t.after(() => rm(cache, { recursive: true, force: true }));
  const invalid: [string, unknown][] = [
    ...[
      { character_count: 97 },
      { character_count: -1 },
      { character_count: 0.1 },
      { character_limit: "100" },
      { status: "past_due" },
      { max_credit_limit_extension: "unlimited" },
      { max_credit_limit_extension: 1 },
      { max_credit_limit_extension: undefined },
      { allowed_to_extend_character_limit: true },
      { max_character_limit_extension: 1 },
      { current_overage: { amount: "0.01" } },
      { current_overage: undefined },
    ].map((patch): [string, unknown] => [
      subscriptionUrl,
      { ...voicePlan, ...patch },
    ]),
    [voiceUrl, { ...voiceInfo, voice_id: "autre" }],
    [voiceUrl, { ...voiceInfo, is_owner: false }],
    [voiceUrl, { ...voiceInfo, sharing: { status: "enabled", rate: 0 } }],
    [
      voiceUrl,
      { ...voiceInfo, sharing: { status: "disabled", fiat_rate: 0.1 } },
    ],
    [modelsUrl, []],
    [modelsUrl, [voiceRates, { ...voiceRates, token_cost_factor: 2 }]],
    [modelsUrl, [{ ...voiceRates, token_cost_factor: 2 }]],
    [modelsUrl, [{ ...voiceRates, model_rates: undefined }]],
    [
      modelsUrl,
      [{ ...voiceRates, model_rates: { character_cost_multiplier: 1.2 } }],
    ],
    [
      modelsUrl,
      [
        {
          ...voiceRates,
          model_rates: {
            character_cost_multiplier: 1,
            cost_discount_multiplier: 2,
          },
        },
      ],
    ],
    [subscriptionUrl, new Response(null, { status: 403 })],
    [subscriptionUrl, new Response(null, { status: 307 })],
    [subscriptionUrl, new Response("pas de JSON")],
    [subscriptionUrl, new Error(key)],
  ];
  for (const [failAt, result] of invalid) {
    let requests = 0;
    let charges = 0;
    await assert.rejects(
      prepareVoice(
        part,
        {
          signal,
          charge: async () => {
            charges++;
          },
        },
        cache,
        {
          key,
          id: voiceId,
          send: async (url, init) => {
            if (init?.method !== "GET") requests++;
            if (String(url) !== failAt) return readVoice(url);
            if (result instanceof Error) throw result;
            return result instanceof Response ? result : Response.json(result);
          },
        },
      ),
      (e: unknown) =>
        e instanceof Error &&
        e.message.startsWith("ElevenLabs indisponible") &&
        !e.message.includes(key),
    );
    assert.deepEqual([charges, requests], [0, 0]);
  }
});
