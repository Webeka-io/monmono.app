import { randomUUID } from "node:crypto";
import { expect, test, type APIRequestContext } from "@playwright/test";
import { emptyData } from "../lib/model";
import { admin } from "./helpers";

test("Deux pilotes et un visiteur · isolation, effacement et navigation V2", async ({
  page,
  playwright,
  baseURL,
}) => {
  test.setTimeout(150000);
  const db = admin(),
    ids: string[] = [];
  const second = await playwright.request.newContext({ baseURL });
  const headers = (id: string) => ({ origin: baseURL!, "x-student": id });
  async function create(client: APIRequestContext) {
    const email = "isolation-" + randomUUID() + "@example.test",
      password = randomUUID();
    const result = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (!result.data.user) throw Error("Création du compte local");
    const user_id = result.data.user.id;
    ids.push(user_id);
    const data = emptyData();
    Object.assign(data.profile, {
      ready: true,
      gearbox: "auto",
      stage: "beginner",
    });
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").insert({ user_id, pilot: true })).error,
    ).toBeNull();
    expect(
      (
        await client.post("/auth/session", {
          headers: { origin: baseURL! },
          data: { mode: "login", next: "/app", email, password },
        })
      ).status(),
    ).toBe(200);
    return user_id;
  }
  try {
    const first = page.request;
    for (const path of ["/api/oral", "/api/export", "/api/ai/status"])
      expect((await first.get(path)).status()).toBe(401);
    expect((await first.get("/relecture")).status()).toBe(404);
    const a = await create(first),
      b = await create(second);
    const id = randomUUID();
    const start = {
      action: "start",
      mode: "exam",
      id,
      selection: "series",
      numero: "01",
    };
    const result = await first.post("/api/oral", {
      headers: headers(a),
      data: start,
    });
    expect(result.status()).toBe(200);
    const s = (await result.json()).session;
    expect(s.correction).toBeUndefined();
    expect((await second.get("/api/oral?id=" + id)).status()).toBe(404);
    const answer = {
      action: "answer",
      id,
      step: s.step,
      revision: s.revision,
      kind: "mental",
    };
    for (const [user, code] of [
      [a, 403],
      [b, 404],
    ] as const) {
      expect(
        (
          await second.post("/api/oral", {
            headers: headers(user),
            data: answer,
          })
        ).status(),
      ).toBe(code);
    }
    expect(
      (
        await second.post("/api/oral", {
          headers: headers(b),
          data: { ...answer, verdict: "correct" },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await second.post("/api/programme", {
          headers: headers(a),
          data: { action: "reminders", requestId: randomUUID(), days: [4] },
        })
      ).status(),
    ).toBe(400);
    expect((await second.get("/api/export?user_id=" + a)).status()).toBe(200);
    const other = await (await second.get("/api/export?user_id=" + a)).json();
    expect(other.userId).toBe(b);
    expect(other.practice_sessions).toHaveLength(0);
    expect(JSON.stringify(other)).not.toContain(id);
    expect((await second.get("/relecture?fiche=01")).status()).toBe(404);
    expect(
      (
        await second.post("/api/account", {
          headers: headers(a),
          data: { action: "forget-practice", confirmation: "EFFACER" },
        })
      ).status(),
    ).toBe(400);
    const saved = await first.post("/api/oral", {
      headers: headers(a),
      data: answer,
    });
    expect(saved.status()).toBe(200);
    const before = await (await first.get("/api/export")).json();
    expect(before.practice_sessions).toHaveLength(1);
    expect(before.practice_attempts).toHaveLength(0);
    expect(before.practice_sessions[0].state).toBeUndefined();
    await page.goto("/app/entrainement");
    const nav = page.getByRole("navigation", { name: "Choisir une activité" });
    await expect(nav.getByRole("link")).toHaveCount(4);
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(
        page.getByRole("link", { name: "Accueil", exact: true }),
      ).toBeInViewport();
      expect(
        await nav.evaluate((el) => getComputedStyle(el).position),
      ).not.toBe("fixed");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page.getByRole("link", { name: "Paramètres", exact: true }).click();
    await page.getByText("Effacer mon historique d’entraînement").click();
    await page.getByLabel("Tape EFFACER pour confirmer").fill("EFFACER");
    await page
      .getByRole("button", { name: "Effacer ces entraînements" })
      .click();
    await expect(
      page.getByText("Historique d’entraînement effacé."),
    ).toBeVisible();
    const after = await (await first.get("/api/export")).json();
    expect(after.practice_sessions).toHaveLength(0);
    expect(after.entitlements[0].pilot).toBe(true);
    expect(after.profiles).toEqual(before.profiles);
    expect((await first.get("/api/oral?id=" + id)).status()).toBe(404);
  } finally {
    await second.dispose();
    for (const user of ids) await db.auth.admin.deleteUser(user);
  }
});
