import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { dataSchema, frenchDate, today } from "../lib/model";
import { admin, localOrigin, withStudent } from "./helpers";

test("Un seul objectif complet, même après correction, et une séance passée à confirmer dans le fil", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const db = admin();
    const row = await db
      .from("profiles")
      .select("data,revision")
      .eq("user_id", userId)
      .single();
    if (row.error) throw row.error;
    const data = dataSchema.parse(row.data.data);
    const yesterday = new Date(today() + "T12:00Z");
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const planned = today(yesterday);
    const goal =
      "Expliquer mon repère pendant un créneau avant l’indication du moniteur. Lui demander ensuite de me laisser choisir le moment de tourner.";
    data.profile.nextLesson = planned;
    const goalId = randomUUID();
    data.notes.push({
      id: goalId,
      date: planned,
      kind: "goal",
      text: goal,
      skill: "manoeuvres",
      origin: "chat",
    });
    const result = await page.request.post("/api/student", {
      headers: { origin: localOrigin, "x-student": userId },
      data: { data, revision: row.data.revision },
    });
    expect(result.ok()).toBe(true);
    const calls: string[] = [];
    await page.route(/\/api\/(chat|transcribe|analysis|voice)/, (route) => {
      const req = route.request();
      if (req.method() === "GET") return route.continue();
      // Settings read the consent and remaining minutes via POST.
      if (
        req.url().endsWith("/api/voice/session") &&
        new URL(req.frame().url()).pathname === "/app/parametres" &&
        ["preference", "read"].includes(req.postDataJSON().action)
      )
        return route.continue();
      calls.push(req.url());
      return route.abort();
    });
    const link = (name: string) =>
      page.getByRole("link", { name, exact: true });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const prepare = link("Préparer ma leçon avec Paco");
    const objective = page.getByRole("region", {
      name: "Mon objectif pour la prochaine leçon",
    });
    await page.goto("/app");
    await expect(prepare).toBeInViewport();
    await expect(page.getByText(goal, { exact: true })).toHaveCount(1);
    await expect(objective).toContainText(goal);
    await expect(page.getByRole("main").getByRole("link")).toHaveText([
      "Préparer ma leçon avec Paco",
      "Voir mes objectifs",
    ]);
    await expect(
      page.getByText(frenchDate(planned), { exact: false }),
    ).toHaveCount(0);
    await link("Voir mes objectifs").click();
    await expect(page).toHaveURL(/\/app\/progression\?tab=objectifs$/);
    await expect(page.getByText(goal, { exact: true })).toBeVisible();

    await link("Paramètres").click();
    await button("Corriger").click();
    const corrected = "Annoncer mon repère avant de tourner.";
    await page.getByLabel("Élément à retenir").fill(corrected);
    await button("Enregistrer la correction").click();
    await expect(page.getByText(corrected)).toBeVisible();
    await link("Accueil").click();
    await expect(objective).toContainText(corrected);
    await expect(page.getByText(goal)).toHaveCount(0);
    await prepare.click();
    await expect(page).toHaveURL(`/app/paco?intent=preparer&goalId=${goalId}`);
    const thread = page.getByRole("log");
    await expect(thread).toContainText(corrected);
    await expect(thread).toContainText(
      `La leçon prévue le ${frenchDate(planned)} a-t-elle eu lieu ?`,
    );
    await expect(
      page.getByRole("textbox", { name: "Message", exact: true }),
    ).toHaveValue("");

    await link("Paramètres").click();
    page.once("dialog", (dialog) => dialog.accept());
    await button("Oublier").click();
    await expect(
      page.getByText("Aucune note personnelle enregistrée."),
    ).toBeVisible();
    await link("Accueil").click();
    await expect(link("Parler à Paco")).toBeVisible();
    await expect(objective).toHaveCount(0);
    await expect(link("Voir mon bilan")).toHaveCount(0);
    await link("Parler à Paco").click();
    await expect(thread).toContainText("a-t-elle eu lieu ?");
    await expect(thread).not.toContainText(corrected);
    expect(calls).toEqual([]);
    const profile = await db
      .from("profiles")
      .select("data")
      .eq("user_id", userId)
      .single();
    expect(dataSchema.parse(profile.data?.data).lessons).toHaveLength(0);
  });
});
