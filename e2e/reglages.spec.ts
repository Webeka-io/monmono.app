import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { localOrigin, withStudent } from "./helpers";

test("Le lien élève survit à la reconnexion, les anciens raccourcis restent accessibles", async ({
  page,
}) => {
  await withStudent(page, async (_userId, login) => {
    await page.context().clearCookies();
    const target = "/app/paco?intent=commencer";
    await page.goto(target, { waitUntil: "networkidle" });
    await expect(page).toHaveURL(/\/connexion\?next=/);
    expect(new URL(page.url()).searchParams.get("next")).toBe(target);
    await page.getByLabel("Adresse e-mail").fill(login.email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(login.password);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page).toHaveURL(/\/app\/paco\?intent=commencer$/);
    await expect(
      page.getByRole("textbox", { name: "Message", exact: true }),
    ).toBeEditable();
    await page.goto("/app/progression/route");
    await expect(page).toHaveURL(/\/app\/progression\?tab=progression$/);
    await page.goto("/app/preparation");
    await expect(page).toHaveURL(/\/app\/paco\?intent=preparer$/);
    await page.goto("/app/suivi");
    await expect(
      page.getByRole("heading", { name: "Temps de conduite" }),
    ).toBeVisible();
  });
});

test("Un favori Défis ouvre Mes bilans même après reconnexion", async ({
  page,
}) => {
  await withStudent(
    page,
    async (_userId, login) => {
      await page.context().clearCookies();
      await page.goto("/app/progression?vue=defis&date=2026-03-19");
      await expect(page).toHaveURL(/\/connexion\?next=/);
      expect(new URL(page.url()).searchParams.get("next")).toBe(
        "/app/progression?tab=progression&date=2026-03-19",
      );
      await page.getByLabel("Adresse e-mail").fill(login.email);
      await page
        .getByLabel("Mot de passe", { exact: true })
        .fill(login.password);
      await page.getByRole("button", { name: "Me connecter" }).click();
      await expect(page).toHaveURL(
        /\/app\/progression\?tab=progression&date=2026-03-19$/,
      );
      await expect(
        page.getByRole("heading", { name: "Mes bilans" }),
      ).toBeVisible();
      await expect(page.getByText("Résultats des défis")).toHaveCount(0);
    },
    false,
  );
});

test("Désactiver les bilans efface les faits avec confirmation et conserve les messages", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const headers = { origin: localOrigin, "x-student": userId };
    const chat = async () =>
      (await page.request.get("/api/chat", { headers })).json();
    const journal = async () =>
      (await page.request.get("/api/journal", { headers })).json();
    expect((await chat()).configured).toBe(false);
    await page.goto("/app/parametres#journal");
    const toggle = page.getByRole("checkbox", { name: "Bilans automatiques" });
    await toggle.click();
    await expect(toggle).toBeChecked();
    const id = randomUUID();
    const send = () =>
      page.request.post("/api/chat", {
        headers,
        data: {
          id,
          conversationId: userId,
          text: "Aujourd’hui, j’ai réussi une insertion avec aide.",
        },
      });
    expect((await send()).ok()).toBe(true);
    expect((await journal()).days).toHaveLength(1);
    page.once("dialog", (dialog) => dialog.dismiss());
    await toggle.click();
    await expect(toggle).toBeChecked();
    expect((await journal()).days).toHaveLength(1);
    page.once("dialog", (dialog) => dialog.accept());
    await toggle.click();
    await expect(toggle).not.toBeChecked();
    expect((await journal()).days).toHaveLength(0);
    expect((await chat()).messages).toHaveLength(2);
    await toggle.click();
    await expect(toggle).toBeChecked();
    expect((await send()).ok()).toBe(true);
    expect((await journal()).days).toHaveLength(0);
    await page.goto("/app");
    await expect(
      page.getByRole("link", { name: "Parler à Paco" }),
    ).toBeVisible();
  });
});

test("La reconnexion retrouve le suivi déplié, les filtres vidéo et la résiliation", async ({
  page,
}) => {
  await withStudent(page, async (_userId, login) => {
    const suivi = "/app/progression?tab=progression&section=suivi#suivi";
    const video = "/app/videos?id=paco-app-14&theme=giratoires";
    const billing = "/app/parametres#mon-abonnement";
    for (const [source, target] of [
      ["/app/suivi", suivi],
      [suivi, suivi],
      [video, video],
      [billing, billing],
    ]) {
      // Un favori avec le même fragment peut ne provoquer aucun rechargement.
      await page.goto("about:blank");
      await page.context().clearCookies();
      await page.goto(source);
      await expect(page).toHaveURL(/\/connexion\?next=/);
      expect(new URL(page.url()).searchParams.get("next")).toBe(target);
      await page.getByLabel("Adresse e-mail").fill(login.email);
      await page
        .getByLabel("Mot de passe", { exact: true })
        .fill(login.password);
      await page.getByRole("button", { name: "Me connecter" }).click();
      await expect(page).toHaveURL(localOrigin + target);
      if (target === suivi) {
        await expect(page.locator("details#suivi[open]")).toBeVisible();
        await expect(
          page.getByRole("heading", { name: "Temps de conduite" }),
        ).toBeVisible();
      }
      if (target === billing) {
        const subscription = page.getByRole("region", {
          name: "Mon abonnement",
          exact: true,
        });
        await expect(subscription).toBeVisible();
        await expect(subscription).toHaveAttribute("id", "mon-abonnement");
        await expect(page.locator("#mon-abonnement")).toHaveCount(1);
      }
    }
  });
});

test("Les favoris d’exercice conservent le repère et sa variante à la connexion", async ({
  page,
}) => {
  for (const target of [
    "/app/entrainement/cycliste",
    "/app/entrainement/programme/C2.6?exercice=mm-c2-6-s2",
    "/app/debrief?objectif=C2.6",
  ]) {
    await page.goto(target);
    await expect(page).toHaveURL(/\/connexion\?next=/);
    expect(new URL(page.url()).searchParams.get("next")).toBe(target);
  }
});
