import { test, expect, type Page } from "@playwright/test";
import { admin, signup } from "./helpers";
import { guestKey, guestLifetime } from "../lib/guest";

async function start(page: Page, stage: string) {
  await page.getByLabel("Où en es-tu ?").selectOption(stage);
  await page.getByLabel("Type de boîte").selectOption("auto");
  await page.getByRole("button", { name: "Accéder à mon espace" }).click();
  await expect(page).toHaveURL(/\/app$/);
  const report = await (await page.request.get("/api/export")).json();
  expect(report.profiles[0].data.profile).toMatchObject({
    stage,
    gearbox: "auto",
  });
}
async function openHistory(page: Page) {
  await page.getByRole("link", { name: "Paramètres" }).click();
  await page.getByRole("link", { name: "Mon suivi" }).click();
  await expect(page).toHaveURL(
    /\/app\/progression\?tab=progression&section=suivi#suivi$/,
  );
  await expect(page.getByRole("heading", { name: "Mon suivi" })).toBeVisible();
}

test("Première leçon en automatique sans date, brouillon et retour sans perte", async ({
  page,
}) => {
  const { userId } = await signup(page);
  try {
    await start(page, "beginner");
    await expect(
      page.getByRole("link", { name: "Parler à Paco" }),
    ).toBeInViewport();
    await page.getByRole("link", { name: "Parler à Paco" }).click();
    await expect(page).toHaveURL(/intent=commencer/);
    await expect(
      page.getByRole("textbox", { name: "Message", exact: true }),
    ).toBeEditable();
    await page.goto("/app/entrainement");
    await expect(page.getByLabel("Catalogue par thème")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/embrayage/i);
    await page.goto("/app/debrief");
    await page.getByLabel("Mon récit").fill("J’ai réussi à régler mon siège.");
    await page
      .getByRole("button", { name: "Enregistrer le brouillon" })
      .click();
    await expect(page).toHaveURL(/\/app$/);
    await page.goto("/app/suivi");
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
    await page.getByRole("link", { name: "Progression", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/progression$/);
    await expect(
      page.getByRole("tab", { name: "Objectifs", selected: true }),
    ).toBeVisible();
    await expect(invitation).toHaveCount(0);
    await page.goto("/app/progression/route");
    await expect(page).toHaveURL(/\/app\/progression\?tab=progression$/);
    await expect(
      page.getByRole("tab", { name: "Progression", selected: true }),
    ).toBeVisible();
    await expect(invitation).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/embrayage/i);
    await page.getByRole("link", { name: "Accueil", exact: true }).click();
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
    await start(page, "retry");
    await page.goto("/app/entrainement#examen");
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
    await page.goto("/app/entrainement");
    const suggestion = page.locator("main section").first();
    await expect(suggestion.getByText("Hors du rétroviseur")).toBeVisible();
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
      page.locator("article p").filter({
        hasText: "Revoir les contrôles avant un changement de file",
      }),
    ).toBeVisible();
    await page.goto("/app/suivi");
    await expect(
      page.getByText(/Revoir les contrôles avant un changement de file/i),
    ).toBeVisible();
    await page.getByRole("link", { name: "Paramètres" }).click();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Oublier", exact: true }).click();
    await expect(
      page.getByText("Aucune note personnelle enregistrée."),
    ).toBeVisible();
    await page.goto("/app/suivi");
    await expect(page.getByText(/Revoir les contrôles/)).toHaveCount(0);
    await page.goto("/app/entrainement");
    await expect(
      suggestion.getByText("Préparer un examen blanc"),
    ).toBeVisible();
    await expect(suggestion.getByText("Hors du rétroviseur")).toHaveCount(0);
  } finally {
    await admin().auth.admin.deleteUser(userId);
  }
});
