import { test } from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  privateCounters,
  voiceAction,
  type VoiceSummary,
} from "@/app/api/studio-paco/vocal/data";
import { VoiceReadout } from "@/app/admin/studio-paco/VocalBudget";
import { offer } from "@/lib/vocal/policy";

const summary: VoiceSummary = {
  mode: "mock",
  ready: false,
  checkedAt: "2031-02-28T20:00:00Z",
  monthly: 100_000_000,
  daily: 99_500_000,
  premiumReserve: offer.premium * 1000,
  dashboard: {
    monthly: 100_000_000,
    daily: 99_500_000,
    confirmed: 94_000_000,
    reserved: 5_000_000,
    estimated: 456_789,
    available: 1_000_000,
    seconds: { free: 45, premium: 510, pilot: 22 },
    alerts: [80, 90],
    dayAlerts: [80, 90],
    stopped: false,
    incident: false,
    dayConfirmed: 94_000_000,
    dayReserved: 5_000_000,
    failures: 1,
    pending: 0,
  },
};

const readout = (data: VoiceSummary) =>
  renderToStaticMarkup(createElement(VoiceReadout, { data })).replace(
    /\s+/gu,
    " ",
  );

test("Budget vocal · montants exacts, durée par formule, risque Premium et limite quotidienne", () => {
  const html = readout(summary);
  for (const label of [
    "Simulation locale",
    "100,00 €",
    "94,00 €",
    "5,00 €",
    "1,00 €",
    "Disponible aujourd’hui · 0,50 €",
    "0,456789 € estimés",
    "0 min 45 s",
    "8 min 30 s",
    "0 min 22 s",
    "Risque de coupure",
    "90 % franchi",
  ])
    assert.ok(html.includes(label), label);
  assert.doesNotMatch(html, /100 % franchi/);
  const capped = readout({ ...summary, daily: 99_000_000 });
  assert.match(capped, /Plafond quotidien atteint/);
  const incident = readout({
    ...summary,
    mode: "live",
    premiumReserve: null,
    dashboard: { ...summary.dashboard, incident: true, stopped: true },
  });
  assert.match(incident, /Coût indisponible/);
  assert.match(incident, /Appels réels bloqués/);
  assert.match(incident, /Incident de facturation/);
  assert.match(incident, /Arrêt d’urgence actif/);
});

test("Budget vocal · les relevés excluent les données personnelles et ne répètent aucun seuil", () => {
  const row = {
    ...summary.dashboard,
    transcript: "secret",
    email: "secret",
    alerts: [90, 80, 90, 90],
  };
  const aggregate = privateCounters(row);
  assert.deepEqual(aggregate.alerts, [80, 90]);
  assert.doesNotMatch(JSON.stringify(aggregate), /secret/);
  assert.throws(() => privateCounters({ ...row, reserved: -1 }));
  assert.throws(() => privateCounters({ ...row, available: 3.14 }));
});

test("Budget vocal · arrêt et reprise exigent une confirmation liée à la session, aucun tarif reçu", async () => {
  const send = (payload: object, account = "admin", query = "") =>
    voiceAction(
      new Request("http://localhost/api/studio-paco/vocal" + query, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-studio-user": account,
        },
        body: JSON.stringify(payload),
      }),
      "admin",
    );
  assert.equal(await send({ action: "dashboard" }), "dashboard");
  for (const action of ["resume", "stop"]) {
    await assert.rejects(send({ action }));
    await assert.rejects(send({ action, confirmed: false }));
    await assert.rejects(send({ action, confirmed: true, budget: 100 }));
    await assert.rejects(send({ action, confirmed: true }, "other"));
    await assert.rejects(
      send({ action, confirmed: true }, "admin", "?anything=1"),
    );
    assert.equal(await send({ action, confirmed: true }), action);
  }
  await assert.rejects(send({ action: "dashboard", extra: "a".repeat(256) }));
});
