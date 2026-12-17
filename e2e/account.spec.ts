import { test, expect } from "@playwright/test";
import { admin, localOrigin } from "./helpers";
import { randomUUID } from "node:crypto";
import { emptyData, today } from "../lib/model";
test("Deux comptes sur le même navigateur, export, correction, oubli et suppression", async ({
  page,
}) => {
  const db = admin();
  const created = new Set<string>();
  const password = randomUUID();
  const origin = localOrigin;
  async function login(name: string) {
    const email = randomUUID() + "@example.com";
    const {
      data: { user },
    } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    const id = user!.id;
    created.add(id);
    const data = emptyData();
    data.profile.ready = true;
    data.profile.name = name;
    data.notes.push({
      id: randomUUID(),
      date: today(),
      text: "Mémoire " + name,
      skill: null,
      kind: "success",
      origin: "welcome",
    });
    expect(
      (await db.from("profiles").insert({ user_id: id, data })).error,
    ).toBeNull();
    const res = await page.request.post("/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(res.ok()).toBe(true);
    await page.goto("/app/parametres", { waitUntil: "networkidle" });
    return id;
  }
  try {
    const first = await login("Alpha");
    await expect(page.getByText("Mémoire Alpha")).toBeVisible();
    await page.getByText("Se déconnecter").click();
    await expect(page).toHaveURL(origin + "/");
    const second = await login("Bravo");
    await expect(page.getByText("Mémoire Alpha")).toHaveCount(0);
    const body = await (await page.request.get("/api/export")).json();
    expect(body.userId).toBe(second);
    expect(JSON.stringify(body)).not.toContain("Alpha");
    const stale = await page.request.post("/api/student", {
      headers: { origin, "x-student": first },
      data: { revision: 1, data: emptyData() },
    });
    expect(stale.ok()).toBe(false);
    await page.getByRole("button", { name: "Corriger", exact: true }).click();
    await page.getByLabel("Élément à retenir").fill("Nouveau souvenir");
    await page
      .getByRole("button", { name: "Enregistrer la correction" })
      .click();
    await expect(page.getByText("Nouveau souvenir")).toBeVisible();
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Oublier", exact: true }).click();
    await expect(page.getByText("Nouveau souvenir")).toHaveCount(0);
    await page.getByText("Supprimer mon compte", { exact: true }).click();
    await page.getByLabel("Mot de passe actuel").fill("incorrect");
    await page.getByLabel("Tape SUPPRIMER").fill("SUPPRIMER");
    await page.getByText("Supprimer définitivement mon compte").click();
    await expect(page.getByText(/Mot de passe incorrect/)).toBeVisible();
    await page.getByLabel("Mot de passe actuel").fill(password);
    await page.getByText("Supprimer définitivement mon compte").click();
    await expect(page).toHaveURL(origin + "/");
    expect((await page.request.get("/api/export")).status()).toBe(401);
    expect((await db.auth.admin.getUserById(second)).data.user).toBeNull();
    created.delete(second);
    expect(
      (await db.from("profiles").select("user_id").eq("user_id", first)).data,
    ).toHaveLength(1);
  } finally {
    for (const id of created) await db.auth.admin.deleteUser(id);
  }
});
