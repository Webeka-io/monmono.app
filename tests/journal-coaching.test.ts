import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { journalContext, localCoach } from "../lib/journal/coaching";
import { reconcile } from "../lib/journal/facts";
import { emptyData } from "../lib/model";

test("dialogues hors ligne, soutien, précision, théorie et arrêt en conduite", () => {
  const data = emptyData();
  const cases: [string, RegExp, RegExp][] = [
    [
      "J’ai encore calé, je suis nul.",
      /démarrage.*arrêt/i,
      /niveau|heures|examen/,
    ],
    [
      "En manuelle, je cale en démarrant dès qu’une voiture attend derrière.",
      /moniteur.*calme.*circulation/i,
      /embrayage|permis/,
    ],
    [
      "Tu penses que je suis prêt pour l’examen ?",
      /moniteur.*situation/i,
      /tu es prêt|heures|date/,
    ],
    [
      "Je conduis en ce moment comment faire un créneau ?",
      /stationné.*sécurité/i,
      /trajectoire/,
    ],
    [
      "Quelle sanction pour cette infraction ?",
      /pas de fiche officielle/i,
      /euros/,
    ],
    ["Comment réussir un créneau ?", /moniteur.*trajectoire/i, /tu as|réussi/],
    [
      "C’était mon frère qui conduisait, pas moi.",
      /précision/i,
      /corrigé|supprimé/,
    ],
    [
      "Comment trouver le point de patinage ?",
      /manuelle ou automatique/i,
      /lâche|appuie/,
    ],
  ];
  for (const [message, expected, forbidden] of cases) {
    const reply = localCoach(data, message);
    assert.match(reply, expected, message);
    assert.doesNotMatch(reply, forbidden, message);
    assert.ok(reply.split("?").length <= 2);
    assert.ok(reply.trim().split(/\s+/).length <= 55);
  }
  data.profile.gearbox = "auto";
  assert.doesNotMatch(
    localCoach(data, "Comment trouver le point de patinage ?"),
    /embrayage|patinage/i,
  );
});

test("mémoire limitée aux observations actives, sans extrait personnel", () => {
  const data = emptyData();
  const turn = (text: string) => ({
    text,
    id: randomUUID(),
    revision: 0,
    created_at: "2026-12-16T18:00:00Z",
  });
  const msg = turn(
    "Aujourd’hui j’ai réussi mes trois créneaux sans qu’il me guide.",
  );
  const [day] = reconcile([], msg);
  assert.match(localCoach(data, msg.text, day), /sans rappel.*autre contexte/);
  const [corrected] = reconcile([day], turn("En fait il m’a guidé."));
  const memory = journalContext(data, [corrected]);
  assert.match(JSON.stringify(memory), /Avec aide/);
  assert.doesNotMatch(
    JSON.stringify(memory),
    /sans rappel|seul|m’a guidé|trois/,
  );
  assert.equal(journalContext(data, []).priorité, null);
});

test("le coaching local évolue après une correction et un autre essai", () => {
  const data = emptyData();
  const messages = [
    "Aujourd’hui, j’ai réussi un créneau sans aide.",
    "En fait il m’a guidé.",
    "Ce matin j’ai réussi un créneau avec de l’aide.",
    "Ce soir j’ai réussi un créneau sans aide.",
    "Ce soir j’ai réussi un autre créneau sans aide.",
  ];
  let days: ReturnType<typeof reconcile> = [];
  const replies = messages.map((text) => {
    days = reconcile(days, {
      id: randomUUID(),
      text,
      created_at: "2026-12-17T17:00:00Z",
      revision: 0,
    });
    return localCoach(data, text, days[0]);
  });
  assert.equal(new Set(replies).size, messages.length);
  assert.match(replies[1], /guidage.*\?/);
  assert.match(replies[2], /aide.*moniteur/);
  assert.ok(replies.every((r) => r.length <= 200 && r.split("?").length <= 2));
});
