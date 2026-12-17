import { test } from "node:test";
import assert from "node:assert/strict";
import {
  performanceBatcher,
  type PerformanceBatch,
} from "../lib/performance-metrics";

test("Performance · effectifs par route, version et appareil uniquement", () => {
  const local: PerformanceBatch[] = [];
  const meter = performanceBatcher(
    "1a23b45",
    true,
    () => true,
    (batch) => local.push(batch),
  );
  meter.add("/app/paco", "navigation", 180.1);
  meter.add("/app/paco", "navigation", 179.9);
  meter.add("/app/progression", "navigation", 180.1);
  meter.add("/app", "CLS", 0.0123);
  meter.flush();
  meter.flush();
  assert.deepEqual(local, [
    {
      device: "mobile",
      version: "1a23b45",
      bins: [
        { route: "/app/paco", name: "navigation", value: 180, count: 2 },
        { route: "/app/progression", name: "navigation", value: 180, count: 1 },
        { route: "/app", name: "CLS", value: 0.012, count: 1 },
      ],
    },
  ]);
});

test("Performance · absence de consentement, retrait et réactivation sans rattrapage", () => {
  const local: PerformanceBatch[] = [];
  let consent = false;
  const meter = performanceBatcher(
    "abcdef1",
    false,
    () => consent,
    (batch) => local.push(batch),
  );
  meter.add("/", "FCP", 400);
  consent = true;
  meter.flush();
  meter.add("/", "LCP", 760);
  consent = false;
  meter.flush();
  consent = true;
  meter.add("/", "TTFB", 21);
  meter.flush();
  assert.deepEqual(local, [
    {
      device: "desktop",
      version: "abcdef1",
      bins: [{ route: "/", name: "TTFB", value: 21, count: 1 }],
    },
  ]);
});

test("Performance · refus des paramètres, références privées et métriques arbitraires", () => {
  const never = () => assert.fail("Aucune donnée ne doit sortir");
  for (const version of ["", undefined, "cle-privee", "b".repeat(32)]) {
    const meter = performanceBatcher(version, false, () => true, never);
    meter.add("/", "INP", 17);
    meter.flush();
  }
  const meter = performanceBatcher("abcdef1", true, () => true, never);
  for (const path of [
    "/admin",
    "/connexion",
    "/app/rappel/id",
    "/app?code=test",
    "/#private",
    "/app/parametres",
  ]) {
    meter.add(path, "LCP", 440);
  }
  meter.add("/app", "contenu", 1);
  for (const invalid of [-1, Infinity, NaN]) meter.add("/app", "LCP", invalid);
  meter.flush();
});
