import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { emptyLesson } from "../lib/coach";
import { emptyData } from "../lib/model";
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
      data: { mode: "login", email, password, next: "/app/progression" },
    });
    expect(login.ok()).toBe(true);
    await page.goto("/app/progression");
    await page.getByRole("link", { name: "Ma route" }).click();
    await expect(page).toHaveURL(/\/app\/progression\/route$/);
    await expect(page.locator("[data-track]")).toHaveAttribute("d", /^M/);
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

// Scroll the actual page. Wait for the browser to dispatch scroll and for the
// car's frame to run before measuring it, without simulating scroll events.
async function drive(page: Page, fraction: number) {
  return page.evaluate(async (progress) => {
    const root = document.documentElement;
    window.scrollTo(0, (root.scrollHeight - innerHeight) * progress);
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => done())),
    );
    const car = document.querySelector<SVGSVGElement>("[data-car]")!;
    const box = car.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const line = document
      .querySelector(progress === 1 ? "[data-finish]" : "[data-start]")!
      .getBoundingClientRect();
    const angle = new DOMMatrix(getComputedStyle(car).transform).b;
    const collisions = Array.from(
      document.querySelectorAll("h2, [data-state] li"),
    ).filter((label) => {
      const r = label.getBoundingClientRect();
      return (
        r.left < box.right &&
        r.right > box.left &&
        r.top < box.bottom &&
        r.bottom > box.top
      );
    });
    return {
      x,
      angle,
      scroll: window.scrollY,
      onScreen:
        box.left >= 0 &&
        box.right <= innerWidth &&
        box.top >= 0 &&
        box.bottom <= innerHeight,
      distance: Math.hypot(
        x - line.x - line.width / 2,
        y - line.y - line.height / 2,
      ),
      collisions: collisions.map((el) => el.textContent),
      overflow: root.scrollWidth > root.clientWidth,
    };
  }, fraction);
}

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  test(`Route à ${width} px, virages, damier, retour et mouvement réduit`, async ({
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
      const stages = page.locator("[data-stage]");
      await expect(stages).toHaveCount(4);
      await expect(stages.first()).toContainText("Embrayage");
      const second = stages.nth(1);
      await expect(second.locator('[data-state="resolved"]')).toContainText(
        "Giratoires",
      );
      await expect(second.locator('[data-state="active"]')).toContainText(
        "Angles morts",
      );
      await expect(second.locator('[data-state="unknown"]')).toContainText(
        "Manœuvres",
      );
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await expect(page.getByRole("link")).toHaveCount(1);
      const original = await stages.allTextContents();
      const start = await drive(page, 0);
      expect(start.distance).toBeLessThan(1);
      expect(Math.abs(start.angle)).toBeLessThan(0.01);
      const confetti = page.locator("[data-confetti]");
      const turns = [];
      for (let step = 1; step <= 24; step++) {
        const sample = await drive(page, step / 24);
        turns.push(sample.angle);
        expect(sample.scroll).toBeGreaterThan(start.scroll);
        expect(sample.overflow).toBe(false);
        expect(sample.onScreen).toBe(true);
        expect(sample.collisions).toEqual([]);
        if (step === 24) expect(sample.distance).toBeLessThan(1);
        else await expect(confetti).toHaveCount(0);
      }
      expect(Math.min(...turns)).toBeLessThan(-0.4);
      expect(Math.max(...turns)).toBeGreaterThan(0.4);
      await expect(confetti).toBeVisible();
      await expect(confetti).toHaveCSS("pointer-events", "none");
      await expect(confetti).toHaveCount(0, { timeout: 3500 });
      expect((await drive(page, 0)).distance).toBeLessThan(1);
      expect((await drive(page, 1)).distance).toBeLessThan(1);
      await expect(confetti).toHaveCount(0);
      expect(await stages.allTextContents()).toEqual(original);

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload();
      await expect(page.locator("[data-track]")).toHaveAttribute("d", /^M/);
      const parked = await drive(page, 0);
      expect(parked.distance).toBeLessThan(1);
      // The stationary car stays at the start in document coordinates.
      expect((await drive(page, 0.6)).distance).toBeLessThan(1);
      await drive(page, 1);
      await expect(confetti).toHaveCount(0);
      expect(await stages.allTextContents()).toEqual(original);
      expect(writes).toEqual([]);
      expect(await revision()).toBe(initial);
      await page.getByRole("link", { name: /Retour à l’accueil/ }).click();
      await expect(page).toHaveURL(/\/app$/);
    } finally {
      await clean();
    }
  });
}
