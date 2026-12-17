import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { admin } from "./helpers";
import { emptyLesson } from "../lib/coach";
import { emptyData, frenchDate, today } from "../lib/model";

test("Le bilan se filtre par mois, les défis restent séparés et l’offre gratuite garde le dernier résultat", async ({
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
    await page.goto("/app/progression?vue=conduite", {
      waitUntil: "networkidle",
    });
    const lessons = page.locator("summary").filter({ hasText: "Leçon du" });
    await expect(lessons).toHaveCount(2);
    await expect(page.getByText("12 h 30", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Préparer ma leçon" }).click();
    await expect(
      page
        .getByText("Quels indices observer ?", { exact: true })
        .filter({ visible: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Mes réussites/ }).click();
    await expect(
      page.locator("article").getByText("J’ai réussi à me garer."),
    ).toBeVisible();
    await page.getByRole("button", { name: /1 leçon · 1 h 30/ }).click();
    await expect(lessons).toHaveCount(1);
    await expect(lessons).toContainText(frenchDate(earlier));
    await page.getByRole("button", { name: "Tous les mois" }).click();
    await expect(lessons).toHaveCount(2);
    await page.getByRole("link", { name: "Défis", exact: true }).click();
    await expect(page.getByText("Premières tentatives")).toBeVisible();
    await expect(page.getByText("Nouveaux essais")).toBeVisible();
    await expect(lessons).toHaveCount(0);
    await page.getByRole("button", { name: "À revoir" }).click();
    await expect(page.locator("summary")).toHaveCount(1);
    await page.locator("summary").click();
    await expect(
      page.getByText(/Ton choix · Je tourne en premier/),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Refaire ce défi" }),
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
    await expect(page.getByText("Ton dernier résultat")).toBeVisible();
    await expect(page.getByText("Premières tentatives")).toHaveCount(0);
    await expect(page.locator("summary")).toHaveCount(1);
    await page.getByRole("link", { name: "Conduite", exact: true }).click();
    await expect(page.getByText("Décider en giratoire")).toBeVisible();
    await expect(page.getByText("Temps de conduite")).toHaveCount(0);
    await expect(lessons).toHaveCount(0);
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
