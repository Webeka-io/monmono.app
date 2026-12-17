import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { emptyData, dataSchema, frenchDate, today } from "../lib/model";
import { decisionPrompt } from "../lib/coach";

test("Lucas V2 · deux objectifs confirmés, une priorité et son rappel", async ({
  page,
}) => {
  test.setTimeout(150000);
  const db = admin(),
    email = "v2-" + randomUUID() + "@example.test",
    password = "Local-" + randomUUID();
  const {
    data: { user },
  } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!user) throw Error("Compte local indisponible");
  const user_id = user.id;
  try {
    const data = emptyData();
    Object.assign(data.profile, {
      name: "Lucas",
      gearbox: "manual",
      stage: "learning",
      ready: true,
      nextLesson: today(),
    });
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    ).toBeNull();
    const read = async () =>
      dataSchema.parse(
        (
          await db
            .from("profiles")
            .select("data")
            .eq("user_id", user_id)
            .single()
        ).data?.data,
      );
    await page.goto("/connexion", { waitUntil: "networkidle" });
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    await button("Me connecter").click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/app/debrief", { waitUntil: "networkidle" });
    await page
      .getByLabel("Mon récit")
      .fill(
        "J’ai réussi mon créneau, mais au giratoire je vois les voitures et j’hésite.",
      );
    await page
      .getByLabel("Date de la leçon")
      .fill(
        new Date(Date.parse(today()) - 86400000).toISOString().slice(0, 10),
      );
    await button("Analyser ma leçon").click();
    await expect(page.getByText(decisionPrompt)).toBeVisible();
    expect((await read()).lessons).toHaveLength(0);
    await button("Quand un autre véhicule arrive").click();
    await expect(page.getByLabel("Objectif lié · point 1")).toHaveValue("C2.7");
    await expect(page.getByLabel("Objectif lié · point 2")).toHaveValue("C2.6");
    await expect(page.getByLabel("Ma priorité dans le programme")).toHaveValue(
      "C2.6",
    );
    await page.getByLabel("Ma conduite · point 2").selectOption("help");
    await page.getByText("Préciser mon ressenti").nth(1).click();
    await page.getByLabel("Stress · point 2").selectOption("3");
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
    }
    await button("Confirmer mon bilan").click();
    await expect(page).toHaveURL(/\/app$/);
    const lesson = (await read()).lessons[0];
    expect(lesson.observations?.map((o) => o.objectiveId)).toEqual([
      "C2.7",
      "C2.6",
    ]);
    await expect(page.locator("time").first()).toHaveText(
      "Leçon du " + frenchDate(today()),
    );
    await expect(page.getByText(lesson.goal, { exact: true })).toHaveCount(1);
    await expect(page.getByText(/prise de décision/)).toBeVisible();
    await page
      .getByRole("link", { name: "Préparer ma leçon avec Paco" })
      .click();
    await expect(page).toHaveURL(
      new RegExp("intent=preparer&goalId=" + lesson.id + "$"),
    );
    await expect(page.getByRole("log")).toContainText(lesson.goal);
    await expect(
      page.getByRole("textbox", { name: "Message", exact: true }),
    ).toBeEditable();
    await page.goto("/app/preparation?fiche=1");
    await expect(
      page.getByText("J’ai réussi mon créneau", { exact: true }),
    ).toBeVisible();
    await page.getByLabel(/Me le rappeler/).check();
    await expect.poll(async () => (await read()).lessonReminder).toBe(today());
    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(page.getByText(/Ta leçon a lieu aujourd’hui/)).toBeVisible();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/app/debrief", { waitUntil: "networkidle" });
    await button("On ne l’a pas travaillé").click();
    await button("Analyser ma leçon").click();
    await button("Confirmer mon bilan").click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText(/prise de décision/)).toBeVisible();
    await expect(page.getByText(/Ta leçon a lieu aujourd’hui/)).toHaveCount(0);
    await page.getByRole("link", { name: "Paramètres" }).click();
    await page.getByRole("link", { name: "Mon suivi" }).click();
    await page.locator("summary").filter({ hasText: "C2 ·" }).click();
    const row = page
      .locator("article")
      .filter({ has: page.getByRole("heading", { name: /^C2\.6/ }) });
    await expect(row.getByText(/Avec aide/)).toBeVisible();
    await expect(row.getByText(/Stress · 3 sur 5/)).toBeVisible();
    await row.getByRole("link", { name: /Voir la séance/ }).click();
    await expect(button("Corriger la leçon")).toBeVisible();
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
