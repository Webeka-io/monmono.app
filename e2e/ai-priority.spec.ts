import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { dataSchema, emptyData } from "../lib/model";
import { studentBalances } from "../tests/student-balances";

test("Paco · accord explicite, proposition IA en premier, aucun envoi automatique et repli local", async ({
  page,
  baseURL,
}) => {
  const db = admin();
  const origin = new URL(baseURL!).origin;
  if (!origin.startsWith("http://127.0.0.1:"))
    throw Error("Serveur local requis");
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user_id = account.data.user.id;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const read = async () =>
    dataSchema.parse(
      (await db.from("profiles").select("data").eq("user_id", user_id).single())
        .data?.data,
    );
  const calls: string[] = [];
  const story = "J’ai réussi à me garer.";
  const balances = studentBalances(false);
  try {
    const data = emptyData();
    Object.assign(data.profile, {
      name: "Camille",
      stage: "learning",
      gearbox: "manual",
      step: 10,
    });
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    ).toBeNull();
    const login = await page.request.post(origin + "/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(login.ok()).toBe(true);
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: balances }),
    );
    await page.route("**/api/transcribe", (route) => {
      if (route.request().method() === "POST") calls.push("transcribe");
      return route.fulfill({ json: { bytes: 4000000, seconds: 90 } });
    });
    await page.route("**/api/chat", (route) => {
      if (route.request().method() === "GET")
        return route.fulfill({
          json: { configured: true, messages: [], conversationId: user_id },
        });
      calls.push("chat");
      return route.fulfill({
        json: { answer: "Pense au regard avant de tourner." },
      });
    });
    await page.route("**/api/analysis", (route) => {
      calls.push("analysis");
      expect(route.request().postDataJSON().text).toBe(story);
      return route.fulfill({
        json: {
          successes: [],
          difficulties: [],
          reportedFeedback: [],
          proposedGoal: null,
          exerciseId: null,
          nextLessonQuestion: null,
          clarifyingQuestion: "Quel repère as-tu utilisé pour te garer ?",
        },
      });
    });
    await page.route("**/api/oral*", async (route) => {
      const req = route.request();
      if (req.method() === "POST" && req.postDataJSON().kind === "ai") {
        calls.push("oral");
        return route.fulfill({
          status: 503,
          json: { error: "Correction temporairement indisponible." },
        });
      }
      if (req.method() === "GET") {
        const res = await route.fetch();
        return route.fulfill({
          response: res,
          json: { ...(await res.json()), aiConfigured: true },
        });
      }
      return route.continue();
    });

    await page.goto("/bienvenue");
    const consent = page.getByRole("checkbox", { name: /Autoriser l’IA/ });
    await expect(consent).not.toBeChecked();
    await consent.check();
    expect((await read()).profile.ai).toBe(false);
    await button("Accéder à mon espace").click();
    await expect(page).toHaveURL(origin + "/app");
    expect((await read()).profile.ai).toBe(true);
    expect((await read()).profile.analytics).toBe(false);

    await page.goto("/app/paco");
    await page
      .getByRole("textbox", { name: "Message" })
      .fill("Où regarder pour tourner ?");
    expect(calls).toEqual([]);
    await button("Envoyer à Paco").click();
    await expect(
      page.getByText("Pense au regard avant de tourner."),
    ).toBeVisible();

    await page.goto("/app/entrainement/oral");
    await button("Choisir un numéro").click();
    await page.getByLabel("Numéro de série").fill("1");
    await button("Commencer").click();
    await button("Voir le repère").click();
    await button("Équipement différent").click();
    await button("Question suivante").click();
    const oral = page.getByRole("textbox", { name: "Ma réponse" });
    await oral.fill("Pour éviter de gêner les personnes en face.");
    const correct = button("Faire corriger par Paco");
    await expect(correct).toHaveClass(/primary/);
    expect(calls).toEqual(["chat"]);
    await correct.click();
    await expect(button("Me corriger sans IA")).toHaveClass(/primary/);
    await expect(oral).toHaveValue(/éviter de gêner/);
    await button("Me corriger sans IA").click();
    await expect(button("À revoir")).toBeVisible();

    await page.goto("/app/parametres");
    await expect(consent).toBeChecked();
    await consent.uncheck();
    page.once("dialog", async (confirmation) => {
      expect(confirmation.message()).toMatch(/Retirer ton accord IA/);
      await confirmation.accept();
    });
    await button("Enregistrer mes préférences").click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    expect((await read()).profile.ai).toBe(false);
    await page.goto("/app/debrief");
    const text = page.getByRole("textbox", { name: "Mon récit", exact: true });
    await text.fill(story);
    const analyze = button("Analyser avec Paco");
    await expect(analyze).toHaveCount(0);
    await page.getByText("Activer l’aide IA de Paco").click();
    await button("J’autorise l’IA de Paco").click();
    await expect(analyze).toHaveClass(/primary/);
    await expect(text).toHaveValue(story);
    expect((await read()).draft).toBeNull();
    expect(calls).toEqual(["chat", "oral"]);
    balances.analysis.remaining = 0;
    balances.analysis.month!.remaining = 0;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(page.getByText(/Limite atteinte/)).toBeVisible();
    await expect(analyze).toHaveCount(0);
    await expect(button("Analyser ma leçon")).toHaveClass(/primary/);
    await expect(text).toHaveValue(story);
    balances.analysis.remaining = 6;
    balances.analysis.month!.remaining = 6;
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(analyze).toHaveClass(/primary/);
    await expect(button("Trier sans IA")).toBeVisible();
    await analyze.click();
    await expect(
      page.getByText("Quel repère as-tu utilisé pour te garer ?"),
    ).toBeVisible();
    expect((await read()).lessons).toHaveLength(0);
    expect(calls).toEqual(["chat", "oral", "analysis"]);
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
