import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { emptyLesson, practiceProgress } from "../lib/coach";
import { dataSchema, emptyData } from "../lib/model";
import { admin } from "./helpers";

async function openRoad(page: Page, baseURL: string) {
  const db = admin();
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  const { data: account, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const user_id = account.user.id;
  const clean = () => db.auth.admin.deleteUser(user_id);
  try {
    const data = emptyData();
    data.profile.ready = true;
    data.profile.gearbox = "manual";
    const first = emptyLesson(randomUUID(), "2026-03-01");
    first.goal = "Décider quand m’engager";
    first.skill = "giratoires";
    const second = emptyLesson(randomUUID(), "2026-03-02");
    second.followUp = {
      id: first.id,
      skill: first.skill,
      result: "alone",
      text: "",
    };
    second.goal = "Penser à mes angles morts";
    second.skill = "controles";
    data.lessons.push(first, second);
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    const login = await page.request.post("/auth/session", {
      headers: { origin: new URL(baseURL).origin },
      data: { mode: "login", email, password, next: "/app/progression/route" },
    });
    expect(login.ok()).toBe(true);
    await page.goto("/app/progression/route");
    await expect(page).toHaveURL(/\/app\/progression\?tab=progression$/);
    await page.evaluate(() => document.fonts.ready);
    return {
      clean,
      revision: async () =>
        (
          await db
            .from("profiles")
            .select("revision")
            .eq("user_id", user_id)
            .single()
        ).data?.revision,
    };
  } catch (error) {
    await clean();
    throw error;
  }
}

// Les anciens favoris ouvrent le journal. Le défilement et la lecture
// d’une leçon restent sans effet sur la progression validée.
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [430, 932],
  [768, 1024],
  [1440, 900],
]) {
  test(`Ancienne route à ${width} px, onglet Progression et mouvement réduit`, async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width, height });
    const writes: string[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/api/") && req.method() !== "GET")
        writes.push(req.url());
    });
    const { clean, revision } = await openRoad(page, baseURL!);
    try {
      const initial = await revision();
      expect(initial).toBe(1);
      const nav = page.getByRole("navigation", { name: "Espace élève" });
      const journal = page.getByRole("heading", { name: "Mes bilans" });
      for (const reducedMotion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion });
        await page.reload();
        await expect(
          page.getByRole("heading", { name: "Où tu en es" }),
        ).toBeInViewport();
        await expect(
          page.getByText("Penser à mes angles morts", { exact: true }),
        ).toBeVisible();
        await expect(
          page.getByText(/Raconte ta dernière leçon à Paco/),
        ).toBeVisible();
        await expect(
          page.locator(
            "[data-track], [data-car], [data-confetti], details[id^=bilan-]",
          ),
        ).toHaveCount(0);
        await expect(nav.getByRole("link")).toHaveText([
          "Accueil",
          "Paco",
          "Progression",
        ]);
        await expect(
          nav.getByRole("link", { name: "Progression" }),
        ).toHaveAttribute("aria-current", "page");
        await journal.scrollIntoViewIfNeeded();
        await expect(journal).toBeInViewport();
        await expect(page.locator('a[href*="vue="]')).toHaveCount(0);
        await expect(page.locator("#suivi")).toHaveJSProperty("open", false);
        await expect(
          page
            .getByRole("navigation", { name: "Suivi de mes leçons" })
            .getByRole("link", { name: "Progression" }),
        ).toHaveAttribute("aria-current", "page");
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBe(width);
      }
      for (const view of ["conduite", "defis"]) {
        await page.goto("/app/progression?vue=" + view);
        await expect(page).toHaveURL(/\/app\/progression\?tab=progression$/);
        await expect(journal).toBeVisible();
        await expect(
          page.getByText("Penser à mes angles morts", { exact: true }),
        ).toBeVisible();
        await expect(
          page.getByRole("heading", { name: "Ma progression" }),
        ).toHaveCount(0);
        await expect(
          page.getByRole("group", { name: "Vue de la progression" }),
        ).toHaveCount(0);
        await expect(
          page.getByRole("link", { name: /^(Conduite|Défis)$/ }),
        ).toHaveCount(0);
      }
      const exported = await (await page.request.get("/api/export")).json();
      const profile = dataSchema.parse(exported.profiles[0].data);
      expect(profile.lessons).toHaveLength(2);
      const states = practiceProgress(profile);
      expect(states.has("embrayage")).toBe(true);
      expect(states.get("giratoires")).toBe("resolved");
      expect(states.get("controles")).toBe("active");
      expect(states.get("manoeuvres")).toBe("unknown");
      expect(writes).toEqual([]);
      expect(await revision()).toBe(initial);
      await nav.getByRole("link", { name: "Accueil" }).click();
      await expect(page).toHaveURL(/\/app$/);
    } finally {
      await clean();
    }
  });
}
