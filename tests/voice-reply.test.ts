import { test } from "node:test";
import assert from "node:assert/strict";
import {
  coachingTurn,
  replySettings,
  speakable,
} from "../lib/vocal/reply-policy";
import { authorizedVoice, realVoiceReady } from "../lib/vocal/policy";
import agent from "../config/paco-vocal-v1.json";
import { noSource, parked } from "../lib/ai/safety";

test("Voix de Paco · politique initiale et fermeture sans enveloppe validée", () => {
  assert.deepEqual(replySettings({}), {
    first: 80,
    vocal: 50,
    written: 25,
    monthly: 0,
    verified: false,
  });
  assert.deepEqual(
    replySettings({
      PACO_REPLY_FIRST_PERCENT: "100",
      PACO_REPLY_VOCAL_PERCENT: "0",
      PACO_REPLY_WRITTEN_PERCENT: "40",
      PACO_REPLY_MONTHLY_CENTS: "2",
      PACO_REPLY_TIMBRE_VERIFIED: "true",
    }),
    { first: 100, vocal: 0, written: 40, monthly: 20000, verified: true },
  );
  for (const invalid of ["", "101", "-2", "12.5", "1e5", " 5", "NaN"]) {
    assert.equal(replySettings({ PACO_REPLY_FIRST_PERCENT: invalid }).first, 0);
  }
  for (const cents of ["0", "-1", "1.5", "1e3", "100000000"]) {
    assert.equal(replySettings({ PACO_REPLY_MONTHLY_CENTS: cents }).monthly, 0);
  }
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
test("Voix de Paco · les salutations, limites et mises en sécurité ne consomment pas la journée", () => {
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
test("Voix de Paco · une réponse complète, brève et déjà contrôlée", () => {
  assert.equal(
    speakable(
      "Ta remarque est précise. Demande à ton moniteur de refaire cet exercice au calme.",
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
    "A".repeat(200) + ".",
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
  const { gatewayPreviewEnv } = await import("./gateway-fixture");
  execFileSync(
    process.execPath,
    ["--conditions=react-server", "--import=tsx", "tests/voice-synthesis.ts"],
    {
      timeout: 30000,
      env: {
        ...gatewayPreviewEnv(),
        NODE_ENV: "test",
        PACO_VOICE_MODE: "test",
        PACO_VOICE_TRANSPORT: "direct",
        PACO_DATABASE_URL: "postgres://postgres@127.0.0.1:54322/test_fake",
      },
    },
  );
});
