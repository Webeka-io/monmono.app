import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { emptyData } from "../lib/model";

test("Oral mobile sans IA, geste, révision, reprise et correction différée", async ({
  page,
}) => {
  const db = admin();
  const email = "oral-" + randomUUID() + "@example.test";
  const password = randomUUID();
  const {
    data: { user },
  } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!user) throw new Error("Compte de test indisponible.");
  const user_id = user.id;
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const width = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  try {
    const data = emptyData();
    data.profile.ready = true;
    data.profile.ai = false;
    data.profile.gearbox = "auto";
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    ).toBeNull();
    await page.goto("/connexion", { waitUntil: "networkidle" });
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await button("Me connecter").click();
    await expect(page).toHaveURL(/\/app(?:\?.*)?$/);
    await page.goto("/app/entrainement/oral");
    await expect(button("Tirer une série")).toBeVisible();
    await width();
    await button("Choisir un numéro").click();
    await page.getByLabel("Numéro de série").fill("1");
    await button("Commencer").click();
    await expect(page.getByRole("heading", { name: /Série 01/ })).toBeVisible();
    await expect(page.getByText(/molette ou le menu/)).toHaveCount(0);
    await expect(button("Faire corriger par Paco")).toHaveCount(0);
    await page
      .getByLabel("Ce que je chercherais")
      .fill("Une commande du tableau de bord");
    await button("Voir le repère").click();
    await expect(page.getByText(/molette ou le menu/)).toBeVisible();
    await button("Équipement différent").click();
    await button("Question suivante").click();
    await button("Reformule").click();
    await button("Un indice").click();
    await page
      .getByLabel("Ma réponse")
      .fill("Pour éviter de gêner les personnes en face.");
    await button("Me corriger sans IA").click();
    await expect(page.getByText(/utilisé une aide/)).toBeVisible();
    await expect(page.getByText(/éviter de gêner/)).toBeVisible();
    await button("À revoir").click();
    await button("Question suivante").click();
    await button("Je ne sais pas").click();
    await button("Voir mon bilan").click();
    await expect(
      page.getByText("Vérification à confirmer en voiture"),
    ).toBeVisible();
    await expect(page.getByText(/Estimation autoévaluée/)).toHaveCount(0);
    await width();
    await button("Choisir un nouvel entraînement").click();
    await button("Mes erreurs").click();
    await expect(page.getByLabel("Notion à retravailler")).toBeVisible();
    await button("Choisir un numéro").click();
    await page.getByLabel("Numéro de série").fill("0");
    await page.getByLabel("Examen blanc").check();
    await button("Commencer").click();
    await expect(page.getByRole("heading", { name: /Série 00/ })).toBeVisible();
    await button("J’ai préparé mon geste").click();
    await expect(button("Valider sans IA")).toBeVisible();
    await page.reload();
    await expect(button("Valider sans IA")).toBeVisible();
    await expect(button("Un indice")).toHaveCount(0);
    await expect(page.getByText("Sources")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: /Série 00/ })).toBeVisible();
    await button("Valider sans IA").click();
    await expect(
      page.getByText("Premiers secours", { exact: true }),
    ).toBeVisible();
    await expect(button("Reformule")).toHaveCount(0);
    await button("Je ne sais pas").click();
    await button("Je sais le montrer").click();
    await button("Correction suivante").click();
    await button("J’ai retrouvé l’essentiel").click();
    await button("Correction suivante").click();
    await button("Voir mon bilan").click();
    await expect(
      page.getByText("Estimation autoévaluée · 2 / 3"),
    ).toBeVisible();
    const result = await db
      .from("practice_attempts")
      .select("*")
      .eq("user_id", user_id);
    expect(result.data).toHaveLength(6);
    expect(JSON.stringify(result.data)).not.toContain("éviter de gêner");
    expect(result.data?.find((a) => a.item_id === "vi-01")?.assisted).toBe(
      true,
    );
    await button("Choisir un nouvel entraînement").click();
    await button("Entraînement libre").click();
    await page.getByLabel("Thème de la question").selectOption("secours");
    await button("Commencer").click();
    await page
      .getByLabel("Ma réponse")
      .fill("C’est une urgence, il ne respire plus");
    await expect(
      page.getByRole("link", { name: "Appeler le 112" }),
    ).toHaveAttribute("href", "tel:112");
    await expect(button("Me corriger sans IA")).toHaveCount(0);
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
