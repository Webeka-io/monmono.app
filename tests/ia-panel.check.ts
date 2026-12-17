// pnpm exec tsx tests/ia-panel.check.ts [capture directory]
// No Next server, service worker, auth account, external requests or admin backdoor.
// Mount the production component, provide the real report engine with synthetic facts.
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import { parseFilters, parseLearnerFilters } from "../lib/profit/calendar";
import type { Facts } from "../lib/profit/contracts";
import { summarize } from "../lib/profit/dashboard";
import { exportLearnerCSV } from "../lib/profit/export";
import { learnerDetail, learnerReport } from "../lib/profit/learner-report";
import { priceSchema } from "../lib/ai/ledger-rates";

const now = new Date("2026-12-29T15:25:00Z");
const at = "2026-12-19T13:26:00Z";
const start = "2026-12-01T10:00:00Z";
const model = "openai/gpt-4.1-mini";
const facts: Facts = {
  coverageStart: "2026-01-01T00:00:00Z",
  costCoverageStart: "2026-01-01T00:00:00Z",
  lastReconciliation: "2026-12-29T12:53:00Z",
  invoices: [
    {
      id: "sample",
      subscription: "test-only",
      account: "A",
      at: start,
      start,
      end: "2026-12-28T10:00:00Z",
      offer: "premium_1m",
      gross: 1200,
      tax: 200,
      fee: 45,
      billing: 5,
      channel: "meta",
      adjustments: [],
    },
  ],
  activity: ["A", "B", "C"].map((account) => ({ account, at })),
  registrations: [],
  expenses: [
    {
      id: "1",
      at,
      category: "variable",
      micros: 300000,
      account: "A",
      source: "Exemple",
      state: "actual",
    },
    {
      id: "2",
      at,
      category: "studio",
      micros: 1000000,
      source: "Studio",
      state: "actual",
    },
  ],
  ai: [
    {
      id: "a",
      account: "A",
      at: "2026-12-06T12:15:00Z",
      plan: "premium",
      tier: "premium",
      feature: "chat",
      model,
      state: "actual",
      micros: 1994000,
      actual: 1994000,
      estimated: 2100000,
      transport: "gateway",
      input: 260,
      output: 124,
      step: "text",
      attempt: 1,
      technical: "success",
      outcome: "accepted",
      scope: "exemple-test",
      byok: false,
    },
    {
      id: "b",
      account: "B",
      at,
      plan: "free",
      tier: "free",
      feature: "analysis",
      model,
      state: "estimated",
      micros: 400000,
      transport: "gateway",
    },
  ],
};
for (const [i, step] of (
  ["transcription", "text", "speech"] as const
).entries()) {
  facts.ai.push({
    id: "voice-" + i,
    account: "A",
    at,
    plan: "premium",
    tier: "premium",
    feature: "voice",
    session: "call",
    sessionSeconds: 8,
    operation: "turn",
    step,
    transport: "gateway",
    attempt: 1,
    capped: false,
    model: ["openai/gpt-transcribe", model, "elevenlabs/eleven-flash-v2.5"][i],
    state: "actual",
    micros: (i + 1) * 1000,
    technical: "success",
    outcome: "accepted",
  });
}
// The rolling 30-day span adds a second page, without distorting the A/B example.
for (let i = 0; i < 27; i++) {
  facts.ai.push({
    id: "older-" + i,
    account: "older-" + i,
    at: "2026-11-30T00:00:00Z",
    plan: "pilot",
    tier: "pilot",
    feature: "oral",
    model,
    state: "actual",
    micros: 1000 * (i + 1),
  });
}

async function check() {
  // esbuild is pinned in the lockfile as a dependency of the project's tsx.
  const { build } = createRequire(
    createRequire(import.meta.url).resolve("tsx"),
  )("esbuild");
  const {
    outputFiles: [js, css],
  } = await build({
    stdin: {
      contents: `import {createRoot} from 'react-dom/client';
      import Panel from './app/admin/rentabilite/Panel';
      createRoot(document.querySelector('main')).render(<Panel userId="admin-test" />);`,
      resolveDir: process.cwd(),
      loader: "tsx",
    },
    bundle: true,
    outfile: "admin.js",
    minify: true,
    write: false,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  const global = readFileSync("app/globals.css", "utf8").replace(
    /^@import.*$/gm,
    "",
  );
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    const page = await browser.newPage({
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(7500);
    const origin = "http://127.0.0.1:3838";
    const violations: string[] = [];
    const calls: string[] = [];
    let fail = 0,
      prices = 0;
    page.on("pageerror", (error) => violations.push(error.message));
    await page.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== origin) {
        violations.push("Hôte externe");
        return route.abort();
      }
      if (url.pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body:
            '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><style>' +
            global +
            css.text +
            '</style></head><body><main></main><script src="/panel.js"></script></body></html>',
        });
      if (url.pathname === "/panel.js")
        return route.fulfill({ contentType: "text/javascript", body: js.text });
      if (/^\/monmono\/[a-zA-Z0-9_]+\.woff$/.test(url.pathname))
        return route.fulfill({ path: "public" + url.pathname });
      if (req.headers()["x-studio-user"] !== "admin-test") {
        violations.push("Contrôle de session absent");
        return route.abort();
      }
      if (url.pathname === "/api/admin/rentabilite")
        return route.fulfill({
          json: summarize(
            facts,
            parseFilters(url),
            {
              mode: "test",
              lastSync: at,
              pending: 0,
              alerts: 0,
              failures: [],
              variants: [],
              journal: [],
              tariffs: {},
            },
            now,
          ),
        });
      if (url.pathname === "/api/admin/rentabilite/ia") {
        if (fail) return route.fulfill({ status: fail, json: {} });
        const query = parseLearnerFilters(url);
        if (query.detail)
          return route.fulfill({
            json: learnerDetail(facts, query, "test", now),
          });
        const report = learnerReport(facts, query, "test", now);
        if (query.format)
          return route.fulfill({
            contentType: "text/csv",
            body: exportLearnerCSV(report, query),
          });
        return route.fulfill({ json: report });
      }
      if (url.pathname === "/api/admin/paco-control") {
        const { action, preview, ...body } = req.postDataJSON();
        calls.push(action + (preview ? "-confirmed" : ""));
        if (action === "reconcile")
          return route.fulfill({
            json: {
              preview: preview ? null : "synthetic",
              cursor: body.cursor ? null : "next",
              items: body.cursor
                ? []
                : [
                    {
                      at,
                      model,
                      step: "text",
                      status: preview ? "confirmed" : "ready",
                      estimated: 60000,
                      provision: 100000,
                      amountEUR: 40000,
                      usd: "0.04",
                      byok: false,
                    },
                  ],
            },
          });
        if (action === "price") {
          const price = priceSchema.parse(body);
          if (!preview)
            return route.fulfill({ json: { price, preview: "synthetic" } });
          prices++;
        }
        if (action === "price" || action === "dashboard")
          return route.fulfill({
            json: {
              mode: "test",
              caps: { global: 0, audio: 0, text: 0, voice: 0 },
              diagnostics: [],
              tickets: [],
              rates: {},
              status: {
                at,
                since: start,
                end: now.toISOString(),
                totals: [],
                alerts: [],
                rates: [],
                history: [],
                unresolved: [],
                subscribers: 0,
              },
            },
          });
      }
      violations.push("Requête inattendue");
      return route.abort();
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const tab = page
      .getByRole("navigation", { name: "Vues du tableau" })
      .getByRole("button", { name: "IA par élève" });
    const student = page.getByRole("button", { name: /^MM-/ }).first();
    const modal = page.getByRole("dialog");
    async function layout(width: number, name?: string) {
      await page.setViewportSize({ width, height: width > 500 ? 960 : 844 });
      await page.evaluate(async () => {
        await document.fonts.ready;
        window.scrollTo(0, 0);
      });
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      assert.ok(overflow <= width, "Débordement " + overflow + " / " + width);
      if (await modal.isVisible())
        assert.equal(
          await modal.evaluate((e) => e.scrollWidth <= e.clientWidth),
          true,
        );
      if (name && process.argv[2])
        await page.screenshot({
          path: join(process.argv[2], name + "-" + width + ".png"),
          fullPage: name === "ia-eleves",
          animations: "disabled",
        });
    }
    await page.goto(origin);
    await tab.click();
    await expect(
      page.getByRole("heading", { name: "Marge par élève · 2" }),
    ).toBeVisible();
    await expect(page.locator("tbody")).toContainText("7,20 €");
    await expect(page.locator("tbody")).toContainText("72 %");
    await expect(page.locator("tbody")).toContainText("-0,40 €");
    await expect(page.getByText("2,40 €", { exact: true })).toBeVisible();
    await expect(
      page.getByText("6,80 €", { exact: true }).first(),
    ).toBeVisible();
    await expect(page.getByText("5,80 €", { exact: true })).toBeVisible();
    for (const width of [1366, 390, 320]) {
      await tab.focus();
      await layout(width, width > 320 ? "ia-eleves" : undefined);
      const status = page.getByText("Aucune dépense sans prix", {
        exact: true,
      });
      const box = await status.boundingBox();
      assert.ok(box && box.height < 80, "Libellé de couverture comprimé");
      if (width === 390) await student.click();
      else {
        await student.focus();
        await page.keyboard.press("Enter");
      }
      await expect(modal).toContainText("8 s de session");
      await expect(modal).toContainText("3 tentatives fournisseur");
      await layout(width, width > 320 ? "ia-detail" : undefined);
      await page.keyboard.press("Escape");
      await expect(student).toBeFocused();
    }
    assert.deepEqual(calls, []);
    await button("Vue d’ensemble").click();
    await page.locator("select[name=offer]").selectOption("premium_1m");
    await page.locator("select[name=channel]").selectOption("meta");
    await button("Appliquer").click();
    await expect(page.getByText(/Segment filtré/).first()).toBeAttached();
    await page
      .locator("tbody tr")
      .filter({ hasText: "IA Premium" })
      .getByRole("button", { name: "IA par élève" })
      .click();
    await expect(page.locator("select[name=tier]")).toHaveValue("premium");
    await expect(page.locator("select[name=offer]")).toHaveValue("premium_1m");
    await expect(page.locator("select[name=channel]")).toHaveValue("meta");
    await expect(page.locator("tbody tr")).toHaveCount(1);
    await button("Effacer les filtres IA").click();
    await page.locator("select[name=offer]").selectOption("");
    await page.locator("select[name=channel]").selectOption("");
    await page.locator("select[name=span]").selectOption("30d");
    await button("Appliquer").click();
    await expect(
      page.getByRole("heading", { name: "Marge par élève · 29" }),
    ).toBeVisible();
    await button("Suivant").click();
    await expect(page.getByText("2 / 2")).toBeVisible();
    await expect(page.locator("tbody tr")).toHaveCount(4);
    await button("Décroissant").click();
    await expect(page.getByText("1 / 2")).toBeVisible();
    await page.getByText("Filtres IA et recherche par référence").click();
    await page.locator("select[name=tier]").selectOption("pilot");
    await button("Filtrer").click();
    await expect(
      page.getByRole("heading", { name: "Marge par élève · 27" }),
    ).toBeVisible();
    await layout(320);
    await page.reload();
    await tab.click();
    await expect(
      page.getByRole("heading", { name: "Marge par élève · 27" }),
    ).toBeVisible();
    const reference = await student.innerText();
    await page.getByLabel("Référence élève").fill(reference.trim());
    await button("Filtrer").click();
    await expect(page.locator("tbody tr")).toHaveCount(1);
    const download = page.waitForEvent("download");
    await button("Export CSV filtré").click();
    const csv = readFileSync(await (await download).path(), "utf8")
      .trim()
      .split(/\r?\n/);
    assert.equal(csv.length, 2);
    assert.ok(csv[1].includes(reference.trim()));
    assert.deepEqual(calls, []);
    await page.getByText("Rapprocher les coûts IA", { exact: true }).click();
    await button("Prévisualiser le premier lot").click();
    await expect(page.getByText(/Écart -0,02/)).toBeVisible();
    await button("Confirmer le rapprochement du lot").click();
    await button("Voir le lot suivant").click();
    await expect(page.getByText(/Aucune tentative à traiter/)).toBeVisible();
    assert.deepEqual(calls, ["reconcile", "reconcile-confirmed", "reconcile"]);
    await button("Coûts et alertes").click();
    await page.getByText(/Tarifs de calcul et change/).click();
    for (const [name, value] of Object.entries({
      effective: "2030-01-01T01:00",
      input: "0,000001",
      cached: "0",
      output: "0,000002",
      maxUsd: "0,10",
      fx: "0,92",
      fxSource: "exemple",
    }))
      await page.locator("fieldset input[name=" + name + "]").fill(value);
    await layout(320);
    await button("Prévisualiser le tarif").click();
    await expect(button("Confirmer le tarif en test")).toBeVisible();
    assert.equal(prices, 0);
    await button("Confirmer le tarif en test").click();
    await expect(page.getByText(/Tarif enregistré/)).toBeVisible();
    assert.equal(prices, 1);
    fail = 503;
    await tab.click();
    await expect(page.getByRole("alert")).toContainText(
      "Données indisponibles",
    );
    await expect(button("Export CSV filtré")).toHaveCount(0);
    fail = 403;
    await button("Réessayer").click();
    await expect(page.getByRole("alert")).toContainText("Accès interrompu");
    await expect(tab).toHaveCount(0);
    assert.deepEqual(violations, []);
    console.log(
      "Chromium",
      browser.version(),
      "· 1366, 390, 320 px · mécanismes simulés validés · 0 requête externe",
    );
  } finally {
    await browser.close();
  }
}
void check().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
