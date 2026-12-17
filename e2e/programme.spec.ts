import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { admin } from "./helpers";
import { emptyData } from "../lib/model";

test("Programme, rappels, manœuvres et reprise après l’examen sans IA", async ({
  page,
  baseURL,
}) => {
  test.setTimeout(150000);
  const local = admin();
  const email = "programme-" + randomUUID() + "@example.test",
    password = randomUUID();
  const {
    data: { user },
  } = await local.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (!user) throw Error("Compte de test indisponible.");
  const user_id = user.id;
  const root = "/app/entrainement";
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const fits = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  try {
    const data = emptyData();
    data.profile.ready = true;
    data.profile.exam = "2024-06-10";
    data.profile.gearbox = "auto";
    expect(
      (await local.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await local.from("entitlements").insert({ user_id, pilot: true })).error,
    ).toBeNull();
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await button("Me connecter").click();
    await expect(page).toHaveURL(/\/app$/);
    await page.setViewportSize({ width: 320, height: 680 });
    await page.goto(root + "/programme");
    await expect(page.locator("main details")).toHaveCount(4);
    await page.locator("#C2 summary").click();
    await fits();
    await page
      .getByRole("link", { name: /Ronds-points et giratoires/ })
      .click();
    await expect(page.locator("h1")).toHaveText("Ronds-points et giratoires");
    expect(await page.content()).not.toContain(
      "Tu as repéré la voiture. La difficulté",
    );
    await fits();
    // A single, already authorised catalogue row, no playable media. The
    // suggestion must only appear once a correction has been persisted.
    const suggested = page.getByRole("link", { name: /Giratoire de test/ });
    let requests = 0;
    await page.route("**/api/videos", async (route) => {
      requests++;
      expect(route.request().postDataJSON()).toEqual({ action: "catalogue" });
      expect(route.request().headers()["x-student"]).toBe(user_id);
      await route.fulfill({
        json: {
          videos: [
            {
              id: "paco-app-14",
              title: "Giratoire de test",
              group: "C2",
              skill: "giratoires",
              gearbox: "all",
              format: "defi",
              version: randomUUID(),
              duration: 45000,
              position: 10000,
              answered: false,
              seen: false,
              saved: false,
              feeling: null,
              updatedAt: new Date().toISOString(),
            },
          ],
          activities: [],
        },
      });
    });
    await expect(suggested).toHaveCount(0);
    await page.getByRole("button", { name: /La durée depuis/ }).click();
    // Perdre la première réponse réseau après l'écriture réelle en base.
    await page.route(
      "**/api/programme",
      async (route) => {
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        await route.abort("connectionreset");
      },
      { times: 1 },
    );
    const post = page.waitForRequest(
      (r) => r.url().endsWith("/api/programme") && r.method() === "POST",
    );
    await button("Vérifier ma réponse").press("Enter");
    await expect(page.getByText(/Connexion interrompue/)).toBeVisible();
    await expect(suggested).toHaveCount(0);
    expect(requests).toBe(0);
    await button("Vérifier ma réponse").press("Enter");
    await expect(page.getByRole("heading", { name: "À revoir" })).toBeFocused();
    await expect(
      page.getByText(/Tu as repéré la voiture. La difficulté/),
    ).toBeVisible();
    await expect(suggested).toBeVisible();
    await expect(suggested).toHaveAttribute(
      "href",
      "/app/videos?id=paco-app-14&theme=giratoires",
    );
    await expect(suggested.getByRole("progressbar")).toHaveAttribute(
      "value",
      "10000",
    );
    await fits();
    await page.unroute("**/api/videos");
    const command = (await post).postDataJSON();
    const headers = { "x-student": user_id, origin: baseURL! };
    const repeat = (changes: Record<string, unknown>) =>
      page.request.post("/api/programme", {
        headers,
        data: { ...command, ...changes },
      });
    expect((await repeat({})).status()).toBe(200);
    expect((await repeat({ choice: 2 })).status()).toBe(409);
    expect((await repeat({ correct: true })).status()).toBe(400);
    expect(
      (await repeat({ itemId: "absent", requestId: randomUUID() })).status(),
    ).toBe(404);
    expect(
      (
        await local
          .from("practice_attempts")
          .select("id")
          .eq("user_id", user_id)
      ).data,
    ).toHaveLength(1);
    await page.getByRole("link", { name: "Essayer l’autre situation" }).click();
    await expect(
      page.getByRole("heading", { name: "Le klaxon et la camionnette" }),
    ).toBeVisible();
    await expect(suggested).toHaveCount(0);
    await page.getByRole("button", { name: /Ma propre vue/ }).click();
    await button("Vérifier ma réponse").click();
    await expect(
      page.getByRole("heading", { name: "Bonne réponse !" }),
    ).toBeFocused();
    await expect(page.getByText("Inconnu", { exact: true })).toBeVisible();
    await expect(
      page.getByText(/Premiers essais réussis sans aide · 1 sur 2/),
    ).toBeVisible();
    await page.goto(root + "/erreurs");
    await expect(page.getByText(/Rappel 1 le/)).toBeVisible();
    await page.getByText("Régler mes rappels").click();
    await page.getByLabel("Jours après une erreur").fill("2, 5, 9");
    await button("Enregistrer mes rappels").click();
    await expect(page.getByText("Rappels mis à jour.")).toBeVisible();
    await page.reload();
    await page.getByText("Régler mes rappels").click();
    await expect(page.getByLabel("Jours après une erreur")).toHaveValue(
      "2, 5, 9",
    );
    await fits();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(root + "/manoeuvres");
    await expect(page.locator("main a.exercise-card")).toHaveCount(7);
    await page.getByRole("link", { name: /Créneau/ }).click();
    await button("Préparer cette manœuvre").click();
    await expect(page.getByText(/Fiche préparée/)).toBeVisible();
    await page.reload();
    await button("Aide verbale").click();
    await button("Enregistrer mon retour").click();
    await expect(
      page.getByText("Retour enregistré pour cette manœuvre."),
    ).toBeVisible();
    await fits();
    await page.goto(root + "/examen");
    await expect(page.locator("main details[id^=exam-]")).toHaveCount(8);
    await button("Je dois repasser l’épreuve").click();
    await page.getByLabel(/Retour reçu/).fill("J’ai hésité dans le giratoire.");
    await page.getByLabel(/Ajouter un objectif/).selectOption("C2.6");
    const result = page.waitForRequest(
      (r) => r.url().endsWith("/api/programme") && r.method() === "POST",
    );
    await button("Confirmer mon retour").click();
    await expect(page.getByText("Mon plan de reprise")).toBeVisible();
    const exam = (await result).postDataJSON();
    expect(
      (
        await page.request.post("/api/programme", {
          headers,
          data: { ...exam, requestId: randomUUID() },
        })
      ).status(),
    ).toBe(409);
    await page.reload();
    await expect(
      page.getByRole("link", { name: /Ronds-points et giratoires/ }),
    ).toHaveAttribute("href", root + "/programme/C2.6");
    await button("Modifier mon retour").click();
    await page.getByRole("button", { name: /Retirer Ronds-points/ }).click();
    await page.getByLabel(/Ajouter un objectif/).selectOption("C3.5");
    await button("Confirmer mon retour").click();
    await expect(
      page.getByRole("link", { name: /Entrée, circulation/ }),
    ).toBeVisible();
    await fits();
    await page.setViewportSize({ width: 768, height: 960 });
    await page.goto(root + "/programme/C1.6");
    await expect(page.locator("main")).toContainText("boîte automatique");
    await expect(page.locator("main")).not.toContainText(/embrayage/);
    await fits();
    await page.setViewportSize({ width: 1280, height: 800 });
    await fits();
    expect(
      (
        await local
          .from("entitlements")
          .update({ pilot: false })
          .eq("user_id", user_id)
      ).error,
    ).toBeNull();
    expect((await repeat({})).status()).toBe(403);
    await page.reload();
    await expect(page.getByText("Avec Pilote ou Premium")).toBeVisible();
    await expect(page.locator("main")).not.toContainText("boîte automatique");
  } finally {
    await local.auth.admin.deleteUser(user_id);
  }
});
