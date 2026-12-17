import { test, expect } from "@playwright/test";
import { admin, signup } from "./helpers";
import { guestKey, today } from "../lib/model";
import { giratoirePrompt, decision } from "../lib/coach";
test("Lucas reprend son défi, ses bilans et sa progression", async ({
  page,
}) => {
  test.setTimeout(150000);
  const click = async (name: string) =>
    page.getByText(name, { exact: true }).click();
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Défis gratuits" }).click();
  await expect(page).toHaveURL(/\/defis$/);
  await page.getByText("Je laisse passer le cycliste").click();
  await click("Garder mon résultat avec Paco");
  await expect(page).toHaveURL(/inscription/);
  const guest = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    guestKey,
  );
  const { userId, email, password } = await signup(page);
  const headers = { origin: new URL(page.url()).origin, "x-student": userId };
  const report = async () => {
    const r = await page.request.get("/api/export");
    expect(r.status()).toBe(200);
    return await r.json();
  };
  try {
    await button("Ajouter à mon compte").click();
    await expect(page.getByText("Garder ton résultat ?")).toHaveCount(0);
    expect(
      await page.evaluate((key) => localStorage.getItem(key), guestKey),
    ).toBeNull();
    expect(
      (await page.request.post("/api/attempt", { headers, data: guest })).ok(),
    ).toBeTruthy();
    expect((await report()).exercise_attempts).toHaveLength(1);
    await page.getByLabel("Prénom ou pseudo").fill("Lucas");
    await page.getByLabel("Où en es-tu ?").selectOption("learning");
    await page.getByLabel("Type de boîte").selectOption("manual");
    await expect(
      page.getByRole("checkbox", { name: /Autoriser l’IA/ }),
    ).not.toBeChecked();
    await button("Accéder à mon espace").click();
    await expect(page).toHaveURL(/\/app$/);
    await page.getByLabel("Paramètres", { exact: true }).click();
    await page.getByLabel("Heures déjà réalisées").fill("12");
    const friday = new Date(today() + "T12:00Z");
    friday.setUTCDate(friday.getUTCDate() + ((5 - friday.getUTCDay() + 7) % 7));
    await page
      .getByLabel("Prochaine leçon")
      .fill(friday.toISOString().slice(0, 10));
    await page
      .getByRole("checkbox", { name: /Participer à la mesure/ })
      .check();
    await button("Enregistrer mes préférences").click();
    await expect(page.getByText("Préférences enregistrées.")).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Heures déjà réalisées")).toHaveValue("12");
    await page.goto("/app/debrief");
    const story =
      "J’ai fait deux heures. J’ai réussi mon créneau tout seul. Mon moniteur m’a dit que je regardais trop tard dans les giratoires.";
    await page
      .getByRole("textbox", { name: "Mon récit", exact: true })
      .fill(story);
    await button("Enregistrer le brouillon").click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/app/suivi");
    await click("Reprendre mon débrief");
    await expect(
      page.getByRole("textbox", { name: "Mon récit", exact: true }),
    ).toHaveValue(story);
    expect((await report()).profiles[0].data.lessons).toHaveLength(0);
    await button("Analyser ma leçon").click();
    await expect(page.getByText(giratoirePrompt)).toBeVisible();
    await expect(page.getByText(/créneau/)).toBeVisible();
    await click(decision);
    await expect(page.getByLabel("Ma réussite")).toHaveValue(/créneau/);
    await expect(page.getByLabel("Ma difficulté")).toHaveValue(decision);
    await expect(page.getByLabel("Remarque du moniteur")).toHaveValue(
      /trop tard/,
    );
    await expect(page.getByLabel("Durée en minutes")).toHaveValue("120");
    await page
      .getByLabel("Mon ressenti")
      .fill("Je doute au moment de m’engager.");
    const confirmation = page.waitForRequest(
      (r) =>
        r.url().endsWith("/api/student") &&
        r.postDataJSON().event === "debrief",
    );
    await button("Confirmer mon bilan").click();
    const payload = (await confirmation).postDataJSON();
    await expect(page).toHaveURL(/\/app$/);
    expect(
      (
        await page.request.post("/api/student", { headers, data: payload })
      ).ok(),
    ).toBeTruthy();
    expect((await report()).profiles[0].data.lessons).toHaveLength(1);
    await page.getByLabel("Paramètres", { exact: true }).click();
    await button("Se déconnecter").click();
    await expect(page).not.toHaveURL(/parametres/);
    await page.goto("/connexion");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await button("Me connecter").click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByText(/prise de décision/)).toBeVisible();
    if (process.env.CAPTURE)
      await page.screenshot({ path: process.env.CAPTURE, fullPage: true });
    await page.goto("/app/entrainement");
    await click("Pourquoi cet exercice ?");
    await expect(page.getByText(/Objectif que tu as validé/)).toBeVisible();
    await page.getByText("Repérer ou décider ?").first().click();
    await page.getByText("Interpréter ce que je vois pour décider").click();
    await expect(page.getByText(/Résultat théorique enregistré/)).toBeVisible();
    const state = await report();
    expect(state.exercise_attempts).toHaveLength(2);
    expect(state.profiles[0].data.lessons).toEqual(payload.data.lessons);
    await page.getByText("Retour à mon suivi").click();
    await expect(page).toHaveURL(
      /\/app\/progression\?tab=progression&section=suivi#suivi$/,
    );
    await expect(page.getByText(/Déclaré à l’arrivée · 12 h/)).toBeVisible();
    await expect(page.getByText(/Durées ajoutées · 120 min/)).toBeVisible();
    for (const outcome of ["On ne l’a pas travaillé", "J’ai réussi seul"]) {
      await click("Faire mon débrief");
      await expect(page.getByText(/encore dû intervenir/)).toBeVisible();
      await click(outcome);
      await button("Analyser ma leçon").click();
      await button("Confirmer mon bilan").click();
      await expect(page).toHaveURL(/\/app$/);
      if (outcome === "On ne l’a pas travaillé")
        await expect(page.getByText(/prise de décision/)).toBeVisible();
      else await expect(page.getByText(/prise de décision/)).toHaveCount(0);
      await page.getByRole("link", { name: "Paramètres" }).click();
      await page.getByRole("link", { name: "Mon suivi" }).click();
      await expect(page).toHaveURL(
        /\/app\/progression\?tab=progression&section=suivi#suivi$/,
      );
    }
    expect((await report()).profiles[0].data.lessons).toHaveLength(3);
    await page
      .locator("summary")
      .filter({ hasText: /Leçon du/ })
      .first()
      .click();
    page.once("dialog", (d) => d.accept());
    await page
      .getByRole("button", { name: "Supprimer la leçon" })
      .first()
      .click();
    await expect
      .poll(async () => (await report()).profiles[0].data.lessons.length)
      .toBe(2);
  } finally {
    await admin().auth.admin.deleteUser(userId);
  }
});
