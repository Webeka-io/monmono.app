import { test, expect } from "@playwright/test";
import { admin, localOrigin, mailLink, signup } from "./helpers";

test("Confirmation, récupération Mailpit et refus d’une session supprimée", async ({
  page,
}) => {
  const account = await signup(page, false);
  const db = admin();
  let deleted = false;
  try {
    const origin = new URL(page.url()).origin;
    expect(origin).toBe(localOrigin);
    const headers = { origin };
    const student = await page.request.get("/api/export");
    expect(student.status()).toBe(200);
    expect((await student.json()).userId).toBe(account.userId);
    expect(student.headers()["cache-control"]).toContain("no-store");
    await page.goto("/auth/nouveau");
    await expect(
      page.getByText("Ce lien a expiré.", { exact: false }),
    ).toBeVisible();

    await page.goto("/bienvenue");
    const response = page.waitForResponse(
      (res) => new URL(res.url()).pathname === "/auth/logout",
    );
    await page.getByRole("button", { name: "Se déconnecter" }).click();
    const logout = await response;
    expect(logout.status()).toBe(303);
    expect((await page.request.get("/api/export")).status()).toBe(401);

    await page.goto("/auth/oubli", { waitUntil: "networkidle" });
    await page.getByLabel("Adresse e-mail").fill(account.email);
    await page.getByRole("button", { name: "Envoyer le lien" }).click();
    await expect(page.getByText("Vérifie tes e-mails")).toBeVisible();
    await page.goto(await mailLink(account.email, "recovery"), {
      waitUntil: "networkidle",
    });
    await expect(page).toHaveURL(origin + "/auth/nouveau");
    const password = account.password + "-modifie";
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await page
      .getByRole("button", { name: "Enregistrer le mot de passe" })
      .click();
    await expect(page).toHaveURL(origin + "/bienvenue");
    const stale = await page.request.post("/auth/session", {
      headers,
      data: { mode: "reset", password: account.password },
    });
    expect(stale.status()).toBe(401);
    await page.request.post("/auth/logout", { headers });
    await page.goto("/connexion?next=%2F%2Fexample.org", {
      waitUntil: "networkidle",
    });
    await page.getByLabel("Adresse e-mail").fill(account.email);
    await page
      .getByLabel("Mot de passe", { exact: true })
      .fill(account.password);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page.locator("main").getByRole("alert")).toContainText(
      "ne correspond pas",
    );
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page).toHaveURL(origin + "/bienvenue");
    const { error } = await db.auth.admin.deleteUser(account.userId);
    expect(error).toBeNull();
    deleted = true;
    expect((await page.request.get("/api/export")).status()).toBe(401);
    await page.goto("/app");
    await expect(page).toHaveURL(/\/connexion/);
  } finally {
    if (!deleted) await db.auth.admin.deleteUser(account.userId);
  }
});

test("Retour autorisé, lien invalide et protection des changements de session", async ({
  page,
}) => {
  await page.goto("/auth/callback?next=%2Fapp%2Fdebrief");
  await expect(page.locator("main").getByRole("alert")).toContainText(
    "Ce lien",
  );
  await page.getByRole("link", { name: "Je m’inscris" }).click();
  await expect(page).toHaveURL(/\/inscription\?next=%2Fapp%2Fdebrief$/);
  for (const uri of ["/auth/logout", "/auth/session"]) {
    const response = await page.request.post(uri, {
      headers: { origin: "https://example.test" },
    });
    expect(response.status()).toBe(403);
  }
});

test("L’exemple mène à l’inscription puis à Paco après confirmation et accueil", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Voir un exemple" }).first().click();
  await expect(page).toHaveURL(/#exemple$/);
  await page.getByRole("link", { name: "Commencer avec Paco" }).first().click();
  const account = await signup(page, false, "paco");
  try {
    await expect(
      page.getByRole("checkbox", { name: /Autoriser l’IA/ }),
    ).not.toBeChecked();
    await page.getByRole("button", { name: "Accéder à mon espace" }).click();
    await expect(page).toHaveURL(/\/app\/paco$/);
    const report = await (await page.request.get("/api/export")).json();
    expect(report.profiles[0].data.profile).toMatchObject({
      ready: true,
      ai: false,
    });
    expect(report.profiles[0].data.lessons).toHaveLength(0);
    expect(report.exercise_attempts).toHaveLength(0);
  } finally {
    await admin().auth.admin.deleteUser(account.userId);
  }
});
