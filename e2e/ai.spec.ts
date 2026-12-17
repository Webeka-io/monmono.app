import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { emptyData, dataSchema, today } from "../lib/model";

test("Paco sans prestataire, relecture du suivi et préparation persistante", async ({
  page,
}) => {
  test.skip(
    !!process.env.AI_GATEWAY_API_KEY,
    "Cette vérification nécessite un environnement sans fournisseur.",
  );
  const db = admin();
  const email = "historique-" + randomUUID() + "@example.com";
  const password = randomUUID();
  const {
    data: { user },
  } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!user) throw new Error("Création de la fixture locale impossible.");
  const user_id = user.id;
  try {
    const data = emptyData();
    data.profile.ready = true;
    data.prepared = today();
    data.profile.ai = true;
    data.profile.gearbox = "manual";
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
    ).toBeNull();
    expect(
      (await db.from("conversations").insert({ id: user_id, user_id })).error,
    ).toBeNull();
    const pair = {
      id: randomUUID(),
      user_id,
      conversation_id: user_id,
      status: "complete",
    };
    expect(
      (
        await db.from("messages").insert([
          {
            ...pair,
            role: "user",
            content: "Pourquoi les giratoires me stressent ?",
          },
          { ...pair, role: "assistant", content: "Réponse du test local" },
        ])
      ).error,
    ).toBeNull();
    const snapshot = async () => {
      const reply = await db
        .from("profiles")
        .select("data")
        .eq("user_id", user_id)
        .single();
      return dataSchema.parse(reply.data?.data);
    };
    await page.goto("/connexion?next=%2Fapp%2Fpaco");
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page.getByText("Coach IA · Mode limité")).toBeVisible();
    await expect(page.getByText("Réponse du test local")).toBeVisible();
    await page.getByRole("button", { name: "Ajouter à mon suivi" }).click();
    await page
      .getByLabel("Ce que je veux retenir")
      .fill("J’appréhende le giratoire.");
    expect((await snapshot()).notes).toHaveLength(0);
    await page.getByRole("button", { name: "Confirmer l’ajout" }).click();
    await expect(
      page.getByText("Élément ajouté à", { exact: false }),
    ).toBeVisible();
    await page.goto("/app/paco#preparation");
    await expect(
      page.getByRole("textbox", { name: "Message", exact: true }),
    ).toBeEditable();
    await expect(page.getByText("Réponse du test local")).toBeVisible();
    const result = await snapshot();
    expect(result.notes).toHaveLength(1);
    expect(result.notes[0]).toMatchObject({
      text: "J’appréhende le giratoire.",
      kind: "feeling",
      origin: "chat",
    });
    expect(result.prepared).toEqual(today());
    await page.goto("/app/debrief");
    await page.getByLabel("Mon récit").fill("J’ai réussi à me garer.");
    await page.getByRole("button", { name: "Analyser ma leçon" }).click();
    await expect(page.getByText(/L’analyse IA est indisponible/)).toBeVisible();
    await expect(page.getByLabel("Ma réussite")).toHaveValue(
      "J’ai réussi à me garer.",
    );
    expect((await snapshot()).draft?.story).toBe("J’ai réussi à me garer.");
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
});
