import { chromium, expect } from "@playwright/test";
import { prepare } from "./fixtures.ts";
import { admin } from "../../e2e/helpers.ts";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
const baseURL = "http://127.0.0.1:3000";
let stage = "setup";
async function test() {
  assert.equal(process.env.APP_URL, baseURL);
  assert.equal(process.env.BILLING_ENABLED, "false");
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || "/usr/bin/chromium",
  });
  let sessions;
  try {
    sessions = await prepare(baseURL);
    const db = admin();
    const context = await browser.newContext({
      baseURL,
      storageState: sessions.fresh,
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    const errors = [];
    const requests = [];
    page.on("pageerror", () => errors.push("page"));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push("console");
    });
    page.on("request", (r) =>
      requests.push(r.method() + " " + new URL(r.url()).pathname),
    );
    const chat = await page.request.get("/api/chat");
    assert.equal(chat.status(), 200);
    const { conversationId: user_id } = await chat.json();
    assert.equal(typeof user_id, "string");
    stage = "prepare 1002";
    const created_at = new Date(Date.now() - 60000).toISOString();
    assert.ifError(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    );
    const rows = Array.from({ length: 1002 }, (_, i) => ({
      id: randomUUID(),
      user_id,
      created_at,
      exercise_id: "cycliste",
      version: 1,
      correct: i % 2 === 0,
      choice: i % 2 === 0 ? 1 : 0,
    }));
    assert.ifError((await db.from("exercise_attempts").insert(rows)).error);
    stage = "home";
    await page.goto("/app");
    const nav = page.getByRole("navigation", { name: "Espace élève" });
    await expect(
      nav.getByRole("link", { name: "Paco", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Salut, moi c’est Paco/)).toBeVisible();
    await page.waitForTimeout(500);
    assert.ok(
      !requests.some(
        (r) => r.endsWith("/api/attempt") || r.endsWith("/api/journal"),
      ),
    );
    assert.ok(
      !requests.some(
        (r) =>
          r.startsWith("POST /api/chat") || r.startsWith("POST /api/voice"),
      ),
    );
    console.log("home no history or journal request");
    stage = "first 1000";
    await page.goto("/app/suivi");
    await expect(page.locator("#suivi")).toHaveJSProperty("open", true);
    const history = page.locator("#suivi section").filter({
      has: page.getByRole("heading", {
        name: "Résultats des défis",
        exact: true,
      }),
    });
    const details = history.locator("details");
    const more = history.getByRole("button", {
      name: "Voir les résultats précédents",
    });
    await more.waitFor({ state: "visible" });
    assert.equal(await details.count(), 1000);
    assert.equal(await history.getByText("Premières tentatives").count(), 0);
    stage = "next 2";
    await more.click();
    await expect(history.getByText("Premières tentatives")).toBeVisible({
      timeout: 20000,
    });
    assert.equal(await details.count(), 1002);
    const initial = [...rows].sort((a, b) => a.id.localeCompare(b.id))[0]
      .correct
      ? 1
      : 0;
    await expect(history.locator(".fields strong")).toHaveText([
      initial + " sur 1",
      501 - initial + " sur 1001",
    ]);
    assert.equal(requests.filter((r) => r.endsWith("/api/attempt")).length, 2);
    console.log("history 1000 + 2, totals correct");
    stage = "filter";
    await history.getByLabel("Filtrer les résultats").selectOption("correct");
    await expect(details).toHaveCount(501);
    console.log("filter correct=501");
    stage = "revoke";
    assert.ifError(
      (
        await db
          .from("entitlements")
          .update({ pilot: false })
          .eq("user_id", user_id)
      ).error,
    );
    await page.reload();
    await expect(history.getByText("Ton dernier résultat.")).toBeVisible();
    assert.equal(await details.count(), 1);
    assert.equal(
      (
        await page.request.get("/api/attempt", {
          headers: { "x-student": user_id },
        })
      ).status(),
      403,
    );
    console.log("downgrade = one visible, detail denied");
    stage = "swap account";
    await context.clearCookies();
    await context.addCookies(sessions.heavy.cookies);
    requests.length = 0;
    await page.goto("/app");
    const card = page.locator(
      'main a[href^="/app/progression?tab=progression&date="]',
    );
    await expect(card).toBeVisible();
    await page.waitForTimeout(500);
    assert.ok(
      !requests.some(
        (r) => r.endsWith("/api/attempt") || r.endsWith("/api/journal"),
      ),
    );
    stage = "edit bilan";
    await nav.getByRole("link", { name: "Progression", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Mon objectif", exact: true }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Progression" }).click();
    const entry = page.locator('details[open][id^="bilan-"]').first();
    await entry.getByText("Origine et corrections").click();
    await entry.getByRole("button", { name: "Corriger" }).click();
    await entry
      .getByLabel("Contenu du bilan")
      .fill("J’ai réussi une insertion sans aide.");
    await entry
      .getByRole("button", { name: "Enregistrer", exact: true })
      .click();
    await expect(page.getByText(/Bilan enregistré pour/)).toBeVisible({
      timeout: 20000,
    });
    stage = "return home";
    await nav.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(card).toBeVisible();
    await expect(page.locator("main")).toContainText(/insertion/i);
    console.log("account swap and updated bilan on return");
    stage = "reload";
    await page.reload();
    await expect(page.locator("main")).toContainText(/insertion/i);
    console.log("reload updated bilan");
    assert.equal(errors.length, 0);
    console.log("no console/page errors");
  } finally {
    try {
      await sessions?.dispose();
    } finally {
      await browser.close();
    }
  }
}
test().catch(() => {
  // A browser assertion may include page content. Expose only the step.
  console.error("Échec du contrôle de l’historique", stage);
  process.exitCode = 1;
});
