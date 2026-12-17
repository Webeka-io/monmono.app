import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "./helpers";
import { emptyLesson } from "../lib/coach";
import { emptyData, frenchDate, today } from "../lib/model";

test("Le suivi rejoint le journal en conservant les acquis, les exercices et les droits des anciens abonnés", async ({
  page,
  baseURL,
}) => {
  const db = admin();
  const email = randomUUID() + "@example.com";
  const password = randomUUID();
  const {
    data: { user },
  } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!user) throw new Error("Compte de test indisponible.");
  const user_id = user.id;
  try {
    const data = emptyData();
    data.profile = {
      ...data.profile,
      ready: true,
      stage: "learning",
      gearbox: "manual",
      initialMinutes: 600,
    };
    const day = today();
    const previous = new Date(day.slice(0, 7) + "-01T12:00Z");
    previous.setUTCDate(0);
    const earlier = previous.toISOString().slice(0, 10);
    data.lessons = [
      {
        ...emptyLesson(randomUUID(), earlier),
        minutes: 90,
        success: "J’ai réussi à me garer.",
      },
      {
        ...emptyLesson(randomUUID(), day),
        minutes: 60,
        success: "Je démarre en côte.",
        skill: "giratoires",
        goal: "Décider en giratoire",
        question: "Quels indices observer ?",
      },
    ];
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    ).toBeNull();
    const exercise = { user_id, exercise_id: "cycliste", version: 1 };
    expect(
      (
        await db.from("exercise_attempts").insert([
          {
            ...exercise,
            id: randomUUID(),
            correct: false,
            choice: 0,
            created_at: earlier + "T08:00:00Z",
          },
          {
            ...exercise,
            id: randomUUID(),
            correct: true,
            choice: 1,
            created_at: day + "T08:00:00Z",
          },
        ])
      ).error,
    ).toBeNull();
    const login = await page.request.post("/auth/session", {
      headers: { origin: new URL(baseURL!).origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(login.ok()).toBe(true);
    await page.goto("/app/progression");
    const goal = page.getByText("Décider en giratoire", { exact: true });
    await expect(goal).toBeVisible();
    await expect(
      page.getByText("Quels indices observer ?", { exact: true }),
    ).toBeVisible();
    await expect(page.locator("#suivi")).toHaveCount(0);
    await page.goto("/app/progression/route?date=" + day);
    await expect(page).toHaveURL(
      new URL("/app/progression?tab=progression&date=" + day, baseURL).href,
    );
    await page.goto("/app/progression/route?date=2026-02-31");
    await expect(page).toHaveURL(
      new URL("/app/progression?tab=progression", baseURL).href,
    );
    await page.goto("/app/progression?vue=conduite&date=" + day);
    await expect(page).toHaveURL(
      new URL("/app/progression?tab=progression&date=" + day, baseURL).href,
    );
    const journal = page.getByRole("heading", { name: "Mes bilans" });
    await expect(journal).toBeVisible();
    await expect(
      page.getByText("Décider en giratoire", { exact: true }),
    ).toBeVisible();
    await expect(page.getByText("Temps de conduite")).toHaveCount(0);
    await expect(page.getByText("Résultats des défis")).toHaveCount(0);
    const lessons = page.locator("summary").filter({ hasText: "Leçon du" });
    await expect(lessons).toHaveCount(0);
    const history = page.locator("#suivi");
    await expect(history).toHaveJSProperty("open", false);
    await history.locator(":scope > summary").click();
    await expect(history).toHaveJSProperty("open", true);
    await expect(history.getByText("12 h 30", { exact: true })).toBeVisible();
    await expect(
      history.locator('a[href^="/app/entrainement/programme/"]'),
    ).toHaveCount(32);
    await expect(lessons).toHaveCount(2);
    await history.locator(":scope > summary").click();
    await expect(history.getByText("12 h 30", { exact: true })).toBeHidden();

    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(page.locator('a[href*="vue="]')).toHaveCount(0);
    await page.getByRole("link", { name: "Voir mon bilan" }).click();
    const lessonId = "lesson-" + data.lessons[1].id;
    await expect(page).toHaveURL(
      new URL("/app/parametres#" + lessonId, baseURL).href,
    );
    await expect(page.locator("#" + lessonId)).toHaveJSProperty("open", true);
    await expect(page.locator('a[href*="vue="]')).toHaveCount(0);
    await expect(lessons).toHaveCount(2);
    const month = page.getByRole("combobox", { name: "Mois de conduite" });
    await expect(month).toContainText("1 leçon · 1 h 30");
    await month.selectOption(earlier.slice(0, 7));
    await expect(lessons).toHaveCount(1);
    await expect(lessons).toContainText(frenchDate(earlier));
    await month.selectOption({ label: "Tous les mois" });
    await expect(lessons).toHaveCount(2);

    await page.getByRole("link", { name: "Mon suivi", exact: true }).click();
    await expect(page).toHaveURL(
      /\/app\/progression\?tab=progression&section=suivi#suivi$/,
    );
    await expect(history).toHaveJSProperty("open", true);
    await expect(page.getByText("12 h 30", { exact: true })).toBeVisible();
    await expect(history.getByText("Déclaré à l’arrivée · 10 h")).toBeVisible();
    await expect(history.getByText("Durées ajoutées · 150 min")).toBeVisible();
    await expect(
      history.getByText("Mes 32 repères de formation"),
    ).toBeVisible();
    await expect(
      page.locator("article").getByText("J’ai réussi à me garer."),
    ).toBeVisible();
    const results = page.locator("section").filter({
      has: page.getByRole("heading", { name: "Résultats des défis" }),
    });
    await expect(results.getByText("Premières tentatives")).toBeVisible();
    await expect(results.getByText("Nouveaux essais")).toBeVisible();
    await expect(results.locator("summary")).toHaveCount(2);
    await results
      .getByRole("combobox", { name: "Filtrer les résultats" })
      .selectOption({ label: "À revoir" });
    await expect(results.locator("summary")).toHaveCount(1);
    await results.locator("summary").click();
    await expect(
      results.getByText(/Ton choix · Je tourne en premier/),
    ).toBeVisible();
    await expect(
      results.getByRole("link", { name: "Refaire ce défi" }),
    ).toHaveAttribute("href", "/app/entrainement/cycliste");

    expect(
      (
        await db
          .from("entitlements")
          .update({
            pilot: false,
            stripe_mode: "test",
            status: "canceled",
            paid_until: earlier + "T12:00:00Z",
          })
          .eq("user_id", user_id)
      ).error,
    ).toBeNull();
    await page.reload();
    await expect(results.getByText(/Ton dernier résultat/)).toBeVisible();
    await expect(results.getByText("Premières tentatives")).toHaveCount(0);
    await expect(results.locator("summary")).toHaveCount(1);
    await expect(goal).toBeVisible();
    await expect(
      history.locator('a[href^="/app/entrainement/programme/"]'),
    ).toHaveCount(0);
    await expect(
      history.getByRole("link", { name: "Mon programme" }),
    ).toBeVisible();
    await expect(history.getByText("J’ai réussi à me garer.")).toHaveCount(0);
    await expect(page.getByText("Temps de conduite")).toHaveCount(0);
    await expect(lessons).toHaveCount(0);
    await page.goto("/app/suivi?date=" + day);
    await expect(page).toHaveURL(
      new URL(
        "/app/progression?tab=progression&date=" + day + "&section=suivi#suivi",
        baseURL,
      ).href,
    );
    await expect(history).toHaveJSProperty("open", true);
    await expect(results.getByText(/Ton dernier résultat/)).toBeVisible();
    const tabs = page.getByRole("navigation", { name: "Suivi de mes leçons" });
    await tabs.getByRole("link", { name: "Objectifs" }).click();
    await expect(goal).toBeVisible();
    await expect(results).toHaveCount(0);
    await tabs.getByRole("link", { name: "Progression" }).click();
    await expect(journal).toBeVisible();
    await expect(history).toHaveJSProperty("open", false);
    await expect(results).toHaveCount(0);
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
