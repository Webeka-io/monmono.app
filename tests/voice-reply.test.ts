import { test } from "node:test";
import assert from "node:assert/strict";
import {
  coachingTurn,
  replySettings,
  speakable,
  replyCharacters,
  normalizeReply,
  replyModel,
} from "../lib/vocal/reply-policy";
import { authorizedReply, mockReply } from "../lib/vocal/reply-access";
import { gatewayPreviewEnv, gatewayEnv } from "./gateway-fixture";
import { gatewayEvidence, gatewayRoute, openGateway } from "../lib/ai/gateway";
import { priceSchema } from "../lib/ai/ledger-rates";
import { authorizedVoice, realVoiceReady } from "../lib/vocal/policy";
import { voiceReleaseReady } from "../lib/vocal/release";
import agent from "../config/paco-vocal-v1.json";
import { noSource, parked } from "../lib/ai/safety";

const preview = {
  ...gatewayPreviewEnv(),
  PACO_VOICE_MODE: "test",
  PACO_VOICE_TRANSPORT: "direct",
  PACO_VOICE_TEST_USER_IDS: "test-id",
  PACO_REPLY_MODEL: replyModel,
  PACO_GATEWAY_VERIFIED_REPLY_V4: "true",
  PACO_REPLY_V4_TIMBRE_VERIFIED: "true",
  PACO_REPLY_MONTHLY_CENTS: "2",
};

test("Livraison · v4 et appels Flash se valident indépendamment, sans fournisseur", () => {
  const live = {
    ...preview,
    APP_URL: "https://www.monmono.app",
    NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
    VERCEL_ENV: "production",
    SUPABASE_ENV: "production",
    PACO_GATEWAY_SCOPE: "monmono-live",
    PACO_GATEWAY_ENV: "live",
    PACO_VOICE_MODE: "live",
    PACO_GATEWAY_VERIFIED_SPEECH: "false",
    PACO_SPEECH_MODEL: undefined,
    PACO_GATEWAY_VERIFIED_TRANSCRIPTION: "false",
  };
  assert.equal(voiceReleaseReady({}), true);
  assert.equal(voiceReleaseReady(live), true);
  assert.equal(authorizedReply("student", live), true);
  assert.equal(authorizedVoice("student", live), false);
  const unavailable = { ...live, PACO_GATEWAY_VERIFIED_REPLY_V4: "false" };
  assert.equal(voiceReleaseReady(unavailable), false);
  assert.equal(authorizedReply("student", unavailable), false);
  assert.equal(
    voiceReleaseReady({ ...unavailable, PACO_VOICE_MODE: "off" }),
    true,
  );
  for (const change of [
    { PACO_GATEWAY_PRIVATE_VOICE_ID: "another" },
    { PACO_GATEWAY_VOICE_RIGHTS_VERIFIED: "false" },
    { PACO_GATEWAY_BILLING_VERIFIED: "false" },
    { PACO_GATEWAY_PRIVACY_VERIFIED: "false" },
    { PACO_REPLY_V4_TIMBRE_VERIFIED: "false" },
    { PACO_REPLY_MONTHLY_CENTS: "0" },
    { PACO_VOICE_MONTHLY_BUDGET_CENTS: "0" },
    { PACO_AI_GLOBAL_MONTHLY_CENTS: "0" },
    { PACO_AI_MODE: "off" },
    { PACO_VOICE_TRANSPORT: "off" },
    { VERCEL_ENV: "preview" },
  ]) {
    assert.equal(voiceReleaseReady({ ...live, ...change }), false);
    assert.equal(authorizedReply("student", { ...live, ...change }), false);
  }
  const both = {
    ...live,
    PACO_DATABASE_URL: "postgres://127.0.0.1:54322/test_fake",
    PACO_GATEWAY_VERIFIED_SPEECH: "true",
    PACO_SPEECH_MODEL: "elevenlabs/eleven-flash-v2.5",
    PACO_GATEWAY_VERIFIED_TRANSCRIPTION: "true",
  };
  assert.equal(voiceReleaseReady(both), true);
  assert.equal(
    voiceReleaseReady({ ...both, PACO_REPLY_MONTHLY_CENTS: "0" }),
    false,
  );
  assert.equal(
    voiceReleaseReady({ ...both, PACO_GATEWAY_VERIFIED_CHAT: "false" }),
    false,
  );
  const calls = { ...both, PACO_GATEWAY_VERIFIED_REPLY_V4: "false" };
  assert.equal(voiceReleaseReady(calls), true);
  assert.equal(authorizedReply("student", calls), false);
  assert.equal(authorizedVoice("student", calls), true);
});

test("Seule la réponse v4 peut utiliser la clé ElevenLabs vérifiée, sans la publier", () => {
  const env = {
    ...preview,
    PACO_REPLY_FUNDING: "elevenlabs",
    ELEVENLABS_API_KEY: "simulated-elevenlabs-private-value",
  };
  assert.equal(authorizedReply("test-id", env), true);
  for (const change of [
    { ELEVENLABS_API_KEY: undefined },
    { ELEVENLABS_API_KEY: "incorrect" },
    { ELEVENLABS_VOICE_ID: "another" },
    { PACO_REPLY_FUNDING: "unknown" },
    { PACO_REPLY_V4_TIMBRE_VERIFIED: "false" },
  ])
    assert.equal(authorizedReply("test-id", { ...env, ...change }), false);
  const { route, providerOptions } = openGateway("reply", { env });
  assert.ok(
    !JSON.stringify({ route, providerOptions }).includes(
      env.ELEVENLABS_API_KEY,
    ),
  );
  assert.equal(route.replyByok, true);
  assert.equal(
    gatewayEvidence({ gateway: { is_byok: true } }, route).unexpected,
    false,
  );
  for (const gateway of [
    { is_byok: false, credentialType: "byok" },
    { is_byok: true, credentialType: "system" },
    { is_byok: true, provider: "other" },
    { is_byok: true, routing: { providerAttemptCount: 2 } },
    { is_byok: true, modelId: "elevenlabs/eleven-v4-turbo" },
  ])
    assert.equal(gatewayEvidence({ gateway }, route).unexpected, true);
  for (const task of [
    "chat",
    "analysis",
    "transcription",
    "speech",
    "studio",
    "studioSearch",
    "alignment",
    "reply",
  ] as const) {
    const regular = openGateway(task, {
      env: task === "reply" ? { ...env, PACO_REPLY_FUNDING: "vercel" } : env,
    });
    assert.equal(regular.route.replyByok, undefined);
    assert.equal(
      gatewayEvidence({ gateway: { is_byok: true } }, regular.route).unexpected,
      true,
    );
  }
});

test("Vocaux · autorisations v4 indépendantes des appels et fermées par défaut", () => {
  assert.deepEqual(replySettings({}), {
    threshold: 80,
    monthly: 0,
    verified: false,
  });
  assert.deepEqual(replySettings(preview), {
    threshold: 80,
    monthly: 20000,
    verified: true,
  });
  for (const invalid of ["", "300", "-2", "12.5", "1e5", " 5", "NaN"]) {
    assert.equal(
      replySettings({ PACO_REPLY_TEXT_THRESHOLD: invalid }).threshold,
      80,
    );
  }
  for (const cents of ["0", "-1", "1.5", "1e3", "100000000"]) {
    assert.equal(replySettings({ PACO_REPLY_MONTHLY_CENTS: cents }).monthly, 0);
  }
  assert.equal(authorizedReply("test-id", preview), true);
  assert.equal(authorizedReply("other", preview), false);
  assert.equal(
    mockReply({ ...preview, PACO_REPLY_MOCK: "true", PACO_VOICE_MODE: "mock" }),
    false,
  );
  assert.equal(
    mockReply({
      ...gatewayEnv(),
      PACO_REPLY_MOCK: "true",
      PACO_VOICE_MODE: "mock",
    }),
    true,
  );
  assert.equal(
    authorizedReply("test-id", {
      ...preview,
      PACO_GATEWAY_VERIFIED_SPEECH: "false",
      PACO_SPEECH_MODEL: undefined,
    }),
    true,
  );
  for (const overrides of [
    { PACO_REPLY_MODEL: "elevenlabs/eleven-flash-v2.5" },
    { PACO_REPLY_MODEL: "elevenlabs/eleven-v4-turbo" },
    { PACO_GATEWAY_VERIFIED_REPLY_V4: undefined },
    {
      PACO_REPLY_V4_TIMBRE_VERIFIED: undefined,
      PACO_REPLY_TIMBRE_VERIFIED: "true",
    },
    { PACO_GATEWAY_PRIVATE_VOICE_ID: "different" },
    { PACO_GATEWAY_VOICE_RIGHTS_VERIFIED: "false" },
    { PACO_AI_MODE: "off" },
    { PACO_REPLY_MONTHLY_CENTS: "0" },
    { PACO_AI_GLOBAL_MONTHLY_CENTS: "0" },
    { PACO_VOICE_MONTHLY_BUDGET_CENTS: "0" },
  ])
    assert.equal(
      authorizedReply("test-id", { ...preview, ...overrides }),
      false,
    );
  const speech = gatewayRoute("speech", preview);
  assert.ok(speech.ok && speech.model === "elevenlabs/eleven-flash-v2.5");
  assert.equal(agent.conversation_config.tts.voice_id, "2obo5BDZJao0uNveDo1G");
  assert.equal(agent.conversation_config.tts.model_id, "eleven_flash_v2_5");
  assert.equal(
    realVoiceReady({
      PACO_GATEWAY_PRIVATE_VOICE_ID: agent.conversation_config.tts.voice_id,
    }),
    false,
  );
  assert.equal(authorizedVoice("student", {}), false);
});

test("Vocaux · prix au caractère et texte NFC identique à la requête", () => {
  assert.equal(
    normalizeReply("  E\u0301coute  l’élève !  "),
    "Écoute  l’élève !",
  );
  assert.equal(replyCharacters(" E\u0301’ ⛄𐐷 "), 5);
  const price = {
    model: replyModel,
    step: "speech",
    source: "simulation",
    effective: "2026-12-01T00:00:00Z",
    fx: "1",
    fxSource: "test",
    serviceTier: "standard",
    maxUsd: "0.024",
    character: "0.00008",
  };
  assert.equal(priceSchema.safeParse(price).success, true);
  assert.equal(
    priceSchema.safeParse({ ...price, model: "elevenlabs/eleven-v4-turbo" })
      .success,
    false,
  );
});

test("Voix de Paco · les salutations, limites et mises en sécurité restent à l’écrit", () => {
  for (const [question, answer] of [
    ["Salut Paco !", "Bonjour !"],
    ["Salut Paco, comment vas-tu ?", "Tu veux me raconter ta leçon ?"],
    ["bonjour, ça va ?", "Comment s'est passée ta leçon ?"],
    ["Je conduis en ce moment", parked],
    ["Quel est le montant de l’amende ?", noSource],
    ["J’ai calé.", "Une erreur technique a interrompu ta réponse."],
    ["Quelle erreur ai-je faite ?", "Je suis en mode limité."],
  ]) {
    assert.equal(coachingTurn(question, answer), false);
  }
  assert.equal(
    coachingTurn(
      "Salut Paco, j’ai calé au démarrage.",
      "Quand as-tu relâché la pédale ?",
    ),
    true,
  );
});
test("Voix de Paco · seuils inclusifs et message entier", () => {
  for (const count of [80, 81, 300, 301])
    assert.equal(
      speakable("é".repeat(count - 1) + ".", false),
      count > 80 && count <= 300,
      String(count),
    );
  assert.equal(speakable("A".repeat(98) + ".", false, "", 100), false);
  assert.equal(
    speakable(
      "Ta remarque est précise. Demande à ton moniteur de refaire cet exercice au calme à la prochaine leçon.",
      true,
    ),
    true,
  );
  assert.equal(speakable("A".repeat(199) + ".", false), true);
  assert.equal(
    speakable(
      "Reviens au calme avec ton moniteur.",
      false,
      "J’ai eu un accident.",
    ),
    false,
  );
  for (const unsafe of [
    "A".repeat(300) + ".",
    "A".repeat(90) + " [laughs].",
    "A".repeat(90) + " https://exemple.fr.",
    "A".repeat(90) + " avec l’embrayage.",
    "A".repeat(90) + " tu es prêt.",
    "A".repeat(90) + " un accident.",
    "A".repeat(90) + " ?",
    "Un morceau de phrase",
    noSource,
    "Consulte la fiche officielle.",
    "Essaie au calme.\nPuis en circulation.",
    "Freine !",
    "Avec l’embrayage, ton pied peut se crisper.",
    "Je comprends ta panique.",
    "Lis https://example.com.",
    "• Le regard. • La trajectoire.",
  ])
    assert.equal(speakable(unsafe, true), false, unsafe);
});

test("Voix de Paco · simulation isolée du SDK Gateway, avec refus et sans relance", async () => {
  const { execFileSync } = await import("node:child_process");
  execFileSync(
    process.execPath,
    ["--conditions=react-server", "--import=tsx", "tests/voice-synthesis.ts"],
    {
      timeout: 30000,
      env: {
        ...preview,
        NODE_ENV: "test",
        PACO_VOICE_MODE: "test",
        PACO_VOICE_TRANSPORT: "direct",
        PACO_DATABASE_URL: "postgres://postgres@127.0.0.1:54322/test_fake",
      },
    },
  );
});
