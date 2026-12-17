import { test, expect, type Page } from "@playwright/test";
import { admin, signup } from "./helpers";
import { guestKey, guestLifetime } from "../lib/guest";

async function start(page: Page, stage: string) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.waitForLoadState("networkidle");
  await button("Passer").click();
  await button(stage).click();
  await button("Continuer").click();
  await button("Boîte automatique").click();
  await button("Continuer").click();
}

async function skipUntilReview(page: Page, questions: RegExp[]) {
  for (const question of questions) {
    await expect(page.getByRole("heading", { name: question })).toBeVisible();
    await page.getByRole("button", { name: "Passer", exact: true }).click();
  }
  await expect(
    page.getByRole("heading", { name: "Ton premier bilan" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Valider mon bilan" }).click();
  await expect(page).toHaveURL(/\/app$/);
}

async function openHistory(page: Page) {
  await page.getByRole("link", { name: "Paramètres" }).click();
  await page.getByRole("link", { name: "Mon suivi" }).click();
  await expect(page).toHaveURL(/\/app\/suivi$/);
  await expect(page.getByRole("heading", { name: "Mon suivi" })).toBeVisible();
}

test("Première leçon en automatique sans date, brouillon et retour sans perte", async ({
  page,
}) => {
  const { userId } = await signup(page);
  try {
    await start(page, "Je n’ai jamais conduit");
    await skipUntilReview(page, [
      /te sens-tu avant/,
      /date de ta prochaine leçon/,
      /examen est déjà prévu/,
    ]);
    await expect(page.getByText("Aucune date renseignée.")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Préparer ta première leçon" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Entraînement", exact: true }).click();
    await expect(page.getByLabel("Catalogue par thème")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/embrayage/i);
    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await page
      .getByRole("link", { name: "Je viens de finir ma leçon" })
      .click();
    await page.getByLabel("Mon récit").fill("J’ai réussi à régler mon siège.");
    await page
      .getByRole("button", { name: "Enregistrer le brouillon" })
      .click();
    await expect(page).toHaveURL(/\/app$/);
    await page.reload();
    await page.getByRole("link", { name: "Reprendre mon débrief" }).click();
    await expect(page.getByLabel("Mon récit")).toHaveValue(
      "J’ai réussi à régler mon siège.",
    );
    await page.getByRole("button", { name: "Analyser ma leçon" }).click();
    await expect(page.getByLabel("Ma réussite")).toHaveValue(
      "J’ai réussi à régler mon siège.",
    );
    await expect(page.getByLabel("Thème à reprendre")).not.toContainText(
      /embrayage/i,
    );
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Abandonner" }).click();
    await expect(page).toHaveURL(/\/app$/);
    await page.evaluate(
      ({ key, lifetime }) => {
        localStorage.setItem(
          key,
          JSON.stringify({
            id: crypto.randomUUID(),
            exercise_id: "cycliste",
            version: 1,
            choice: 1,
            expires: Date.now() + lifetime,
          }),
        );
      },
      { key: guestKey, lifetime: guestLifetime },
    );
    await page.reload();
    const invitation = page.getByText("Garder ton résultat ?");
    await expect(invitation).toBeVisible();
    await page.getByRole("link", { name: "Ma progression" }).click();
    await expect(page).toHaveURL(/\/app\/progression$/);
    await expect(
      page.getByRole("heading", { name: "Ma progression" }),
    ).toBeVisible();
    await expect(invitation).toHaveCount(0);
    await page.getByRole("link", { name: "Ma route" }).click();
    await expect(page.getByRole("navigation")).toHaveCount(0);
    await expect(invitation).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/embrayage/i);
    await page.locator('a[href="/app"]').click();
    await expect(page).toHaveURL(/\/app$/);
    await expect(invitation).toBeVisible();
    await page.getByRole("button", { name: "Continuer sans résultat" }).click();
    await openHistory(page);
    await expect(
      page.getByText("Aucune leçon confirmée pour le moment."),
    ).toBeVisible();
  } finally {
    await admin().auth.admin.deleteUser(userId);
  }
});

test("Nouvel essai après échec, reformulation avant enregistrement et recommandation", async ({
  page,
}) => {
  const { userId } = await signup(page);
  try {
    await start(page, "Je repasse mon permis");
    await skipUntilReview(page, [
      /combien d’heures/,
      /déjà réussi/,
      /reprendre après ton examen/,
      /sens-tu au volant/,
      /dit ton moniteur/,
      /date de ta prochaine leçon/,
      /examen est déjà prévu/,
    ]);
    await page.getByRole("link", { name: "Préparer mon passage" }).click();
    await page
      .getByLabel("Commentaires de l’examen")
      .fill("Contrôles trop tardifs");
    await page.getByRole("button", { name: "Relire mon commentaire" }).click();
    await page
      .getByLabel("Relis et reformule ta difficulté")
      .fill("Penser aux angles morts");
    await expect(
      page.locator("#examen").getByRole("combobox", { name: "Thème" }),
    ).toHaveValue("controles");
    await page.getByRole("button", { name: "Valider ce point" }).click();
    await expect(page.getByText("Point ajouté à ton suivi.")).toBeVisible();
    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Penser aux angles morts" }),
    ).toBeVisible();
    await page.reload();
    await expect(page.getByText("Hors du rétroviseur")).toBeVisible();
    await openHistory(page);
    await expect(page.getByText("Penser aux angles morts")).toBeVisible();
    await expect(page.getByText("Contrôles trop tardifs")).toHaveCount(0);

    await page.getByRole("link", { name: "Paramètres" }).click();
    await page.getByRole("button", { name: "Corriger", exact: true }).click();
    await page
      .getByLabel("Élément à retenir")
      .fill("Revoir les contrôles avant un changement de file");
    await page
      .getByRole("button", { name: "Enregistrer la correction" })
      .click();
    await expect(
      page.getByText("Revoir les contrôles avant un changement de file", {
        exact: true,
      }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(
      page.getByRole("heading", {
        name: "Revoir les contrôles avant un changement de file",
      }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Paramètres" }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Oublier", exact: true }).click();
    await expect(
      page.getByText("Aucune note personnelle enregistrée."),
    ).toBeVisible();
    await page.goto("/app");
    await expect(page.getByText("Préparer un examen blanc")).toBeVisible();
    await expect(page.getByText("Hors du rétroviseur")).toHaveCount(0);
  } finally {
    await admin().auth.admin.deleteUser(userId);
  }
});
