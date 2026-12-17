import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "./helpers";
import { emptyLesson } from "../lib/coach";
import { emptyData, frenchDate, today } from "../lib/model";

test("Le journal reste seul dans Progression et les archives du compte respectent les droits", async ({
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
    await page.goto("/app/progression?vue=conduite&date=" + day);
    await expect(page).toHaveURL(
      new URL("/app/progression?date=" + day, baseURL).href,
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

    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(page.locator('a[href*="vue="]')).toHaveCount(0);
    await page.getByRole("link", { name: "Voir mes leçons" }).click();
    await expect(page).toHaveURL(/\/app\/parametres#lecons$/);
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
    await expect(page).toHaveURL(/\/app\/suivi$/);
    await expect(page.getByText("12 h 30", { exact: true })).toBeVisible();
    await expect(
      page
        .getByText("Quels indices observer ?", { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await expect(
      page.locator("article").getByText("J’ai réussi à me garer."),
    ).toBeVisible();
    const results = page
      .locator("section")
      .filter({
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
          .update({ pilot: false })
          .eq("user_id", user_id)
      ).error,
    ).toBeNull();
    await page.reload();
    await expect(results.getByText(/Ton dernier résultat/)).toBeVisible();
    await expect(results.getByText("Premières tentatives")).toHaveCount(0);
    await expect(results.locator("summary")).toHaveCount(1);
    await expect(page.getByText("Décider en giratoire")).toBeVisible();
    await expect(page.getByText("Temps de conduite")).toHaveCount(0);
    await expect(lessons).toHaveCount(0);
    await page.getByRole("link", { name: "Retour à mes bilans" }).click();
    await expect(page).toHaveURL(/\/app\/progression$/);
    await expect(journal).toBeVisible();
    await expect(results).toHaveCount(0);
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
