import { test } from "node:test";
import assert from "node:assert/strict";
import { compare } from "../scripts/perf/compare.mjs";

const row = {
  environment: "local",
  profile: "mobile",
  cache: "warm",
  account: "heavy",
  scenario: "paco",
  ms: 100,
};

test("La comparaison sépare les populations, ignore les délais échoués et conserve les échecs", () => {
  const values = [10, 4, 6, 8, 2, 9, 3, 5, 1, 7];
  const before = values.map((ms) => ({ ...row, ms }));
  const { markdown, summary } = compare(before, [
    ...before.map((r) => ({ ...r, ms: r.ms / 2 })),
    { ...row, ms: 30000, failed: "timeout" },
    { ...row, account: "fresh" },
    { ...row, profile: "desktop" },
    { ...row, environment: "preview" },
    { ...row, cache: "cold" },
  ]);
  assert.equal(summary.groups, 5);
  assert.equal(summary.incomplete.length, 4);
  assert.equal(summary.regressions[0]?.metric, "failures");
  assert.ok(markdown.includes("0/10 → 1/11"));
  assert.ok(markdown.includes("10 / 10 | 5,5 / 2,8 | 8 | 4 | 4 | 50 |"));
  assert.ok(markdown.includes("3 – 8 | 1,5 – 4"));
  assert.ok(markdown.includes("non mesuré"));
});

test("Les deux seuils de dégradation temporelle sont stricts et cumulatifs", () => {
  const check = (a: number, b: number) =>
    compare([{ ...row, ms: a }], [{ ...row, ms: b }]).summary;
  assert.equal(check(100, 150).regressions.length, 0);
  assert.equal(check(1000, 1100).regressions.length, 0);
  assert.equal(check(1000, 1101).regressions.length, 1);
  assert.equal(check(100, 200).missed.length, 1);
  assert.equal(check(100, 199).missed.length, 0);
});

test("Cibles mobiles, octets initiaux, hausses du CLS et zéro de référence", () => {
  const base = {
    ...row,
    scenario: "public",
    lcp: 1440,
    cls: 0,
    bytes: 100,
    js: 50,
    errors: 0,
  };
  const { markdown, summary } = compare(
    [base],
    [{ ...base, lcp: 1500, cls: 0.1, bytes: 111, js: 55, errors: 1 }],
  );
  assert.equal(summary.missed.length, 1);
  assert.equal(summary.missed[0]?.metric, "lcp");
  assert.deepEqual(
    summary.regressions.map((r) => r.metric),
    ["errors", "cls", "bytes"],
  );
  assert.ok(
    markdown.includes("0 | 0,1 | -0,1 | — | ≤ 0,10 | atteinte, à répéter"),
  );
  assert.doesNotMatch(markdown, /NaN|Infinity|undefined/);
});

test("Éléments LCP et volumes par type, sans reflet des URL privées", () => {
  const load = { ...row, scenario: "home", lcp: 810 };
  const { markdown } = compare(
    [
      {
        ...load,
        lcpElement: "/monmono/paco-conseil.webp",
        types: { Image: 42 },
      },
    ],
    [{ ...load, lcpElement: "/app?identifiant=prive", types: { Script: 12 } }],
  );
  assert.ok(markdown.includes("/monmono/paco-conseil.webp"));
  assert.ok(markdown.includes("Image (octets, p75) | 42 | 0"));
  assert.doesNotMatch(markdown, /identifiant/);
});

test("Séries complémentaires · un passage froid interrompu ne valide pas le cache chaud", async () => {
  const { combine } = await import("../scripts/perf/series.mjs");
  const visit = { ...row, run: 1, label: "avant" };
  const broken = { ...visit, cache: "cold", failed: "timeout" };
  const results = combine([
    [broken, visit, { ...visit, account: "fresh" }],
    [{ ...visit, cache: "cold" }, visit],
  ]);
  assert.deepEqual(
    results.map((r: { run: number }) => r.run),
    [1, 1, 1, 2, 2],
  );
  assert.deepEqual(
    results.map((r: { failed?: string }) => r.failed),
    ["timeout", "cache-unconfirmed", undefined, undefined, undefined],
  );
  assert.equal(results[1].ms, 100);
  assert.throws(() => combine([[visit], [{ ...visit, label: "après" }]]));
});
