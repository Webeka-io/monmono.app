import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { prepareVoice, voiceId } from "../worker/engine";
import { aligned, reserved, studioEnv } from "./studio-voice-fixture";

const part = { kind: "answer" as const, text: "Oui." };
const signal = new AbortController().signal;
const env = studioEnv();

test("Gateway Speech SDK · voix privée, réglages, preuves puis réutilisation de la prise sans identité", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "studio-gateway-"));
  t.after(() => rm(cache, { recursive: true, force: true }));
  const calls: string[] = [];
  const opts = {
    signal,
    charge: async (n: number) => {
      calls.push("réserve " + n);
      return reserved((m) => calls.push(m));
    },
  };
  const send: typeof fetch = async (url, init) => {
    assert.equal(
      String(url),
      "https://ai-gateway.vercel.sh/v4/ai/speech-model",
    );
    assert.equal(init?.method, "POST");
    assert.equal(init?.redirect, "error");
    assert.equal(init?.cache, "no-store");
    assert.ok(init?.signal);
    const headers = new Headers(init.headers);
    assert.equal(
      headers.get("authorization"),
      "Bearer " + env.AI_GATEWAY_API_KEY,
    );
    assert.equal(
      headers.get("ai-model-id"),
      "elevenlabs/eleven-multilingual-v2",
    );
    assert.equal(headers.has("xi-api-key"), false);
    const body = JSON.parse(String(init.body));
    assert.equal(body.language, "fr");
    assert.equal(body.outputFormat, "mp3_44100_128");
    assert.equal(body.voice, voiceId);
    assert.equal(body.text, part.text);
    assert.deepEqual(body.providerOptions.gateway.only, ["elevenlabs"]);
    assert.deepEqual(body.providerOptions.elevenlabs, {
      enableLogging: false,
      withTimestamps: true,
      voiceSettings: {
        stability: 0.46,
        similarityBoost: 0.84,
        style: 0.24,
        useSpeakerBoost: true,
      },
    });
    calls.push("synthèse");
    return Response.json(aligned(part.text));
  };
  const path = await prepareVoice(part, opts, cache, { env, send });
  assert.equal(
    JSON.parse(await readFile(path, "utf8")).alignment
      .character_end_times_seconds.length,
    4,
  );
  assert.equal(
    await prepareVoice(part, { signal }, cache, { env: {}, send }),
    path,
  );
  assert.deepEqual(calls, ["réserve 4", "synthèse", "id gen_voice", "coût 1"]);
});

test("Droits, horodatages et tarification Gateway non confirmés bloquent avant réservation, sans repli direct", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "studio-block-"));
  t.after(() => rm(cache, { recursive: true, force: true }));
  const send: typeof fetch = async () => assert.fail("aucune requête");
  for (const patch of [
    { PACO_AI_MODE: "off" },
    { PACO_AI_MODE: "autre" },
    { PACO_STUDIO_PROVIDER: "openai" },
    { PACO_GATEWAY_AUTH: "oidc" },
    { PACO_GATEWAY_VERIFIED_ALIGNMENT: "false" },
    { PACO_GATEWAY_VOICE_RIGHTS_VERIFIED: "false" },
    { PACO_GATEWAY_PRIVATE_VOICE_ID: "autre" },
    { PACO_GATEWAY_BILLING_VERIFIED: "false" },
    { PACO_GATEWAY_PRIVACY_VERIFIED: "false" },
    { PACO_STUDIO_SPEECH_MODEL: "elevenlabs/eleven-flash-v2.5" },
    { AI_GATEWAY_API_KEY: "", ELEVENLABS_API_KEY: "jamais" },
    { PACO_RENDER_OFFLINE: "true" },
  ])
    await assert.rejects(
      prepareVoice(
        part,
        { signal, charge: async () => assert.fail("aucune réservation") },
        cache,
        { env: { ...env, ...patch }, send },
      ),
      (e) =>
        e instanceof Error &&
        e.name !== "AssertionError" &&
        !e.message.includes("jamais"),
    );
});

test("Le coût reste acquis si l’alignement, le format ou la voix sont invalides", async (t) => {
  const cache = await mkdtemp(join(tmpdir(), "studio-invalid-"));
  t.after(() => rm(cache, { recursive: true, force: true }));
  const response = aligned(part.text);
  for (const body of [
    { ...response, audio: "A".repeat(2000) },
    { ...response, providerMetadata: { elevenlabs: {} } },
    aligned("Non."),
    {
      ...response,
      providerMetadata: {
        elevenlabs: {
          ...response.providerMetadata.elevenlabs,
          voiceId: "autre",
        },
      },
    },
    { ...response, warnings: [{ type: "unsupported", feature: "timestamps" }] },
  ]) {
    const calls: string[] = [];
    await assert.rejects(
      prepareVoice(
        part,
        { signal, charge: async () => reserved((m) => calls.push(m)) },
        cache,
        { env, send: async () => Response.json(body) },
      ),
      /alignement/,
    );
    assert.equal(calls.at(-1), "coût 1");
    assert.deepEqual(await readdir(cache), []);
  }
});
