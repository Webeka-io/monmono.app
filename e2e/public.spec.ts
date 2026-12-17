import { test, expect } from "@playwright/test";
import { guestKey } from "../lib/guest";
import { title, description } from "../app/metadata";
import { withStudent } from "./helpers";

test("Le conseil et son suivi restent lisibles sans compte, sans micro ni requête payante", async ({
  page,
}) => {
  const unexpected: string[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
      value: () => {
        document.documentElement.dataset.micro = "requested";
        return Promise.reject(new Error("Pas de micro pour la démonstration"));
      },
    });
  });
  page.on("request", (r) => {
    const url = new URL(r.url());
    if (
      /\.(mp4|webm|mp3|wav|m4a)$/.test(url.pathname) ||
      (/^\/api\//.test(url.pathname) &&
        url.pathname !== "/api/marketing/consent" &&
        url.pathname !== "/api/session") ||
      /openai|elevenlabs|ai-gateway/.test(url.hostname)
    )
      unexpected.push(url.pathname);
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page).toHaveTitle(title);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute(
    "content",
    description,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://www.monmono.app/",
  );
  const starts = page.getByRole("link", { name: "Commencer avec Paco" });
  await expect(starts).toHaveCount(2);
  for (const link of await starts.all())
    await expect(link).toHaveAttribute(
      "href",
      "/inscription?next=%2Fapp%2Fpaco",
    );
  await page.getByRole("link", { name: "Voir un exemple" }).click();
  await expect(page).toHaveURL(/\/#exemple$/);
  const example = page.getByRole("region", { name: "Exemple de conversation" });
  await expect(example).toBeInViewport();
  await expect(example).toContainText("J’ai réussi mon créneau");
  await expect(example).toContainText(
    "demande à ton moniteur de te laisser annoncer ton repère",
  );
  await expect(example).toContainText(
    "Expliquer mon repère pendant un créneau avant l’indication du moniteur.",
  );
  await expect(example.locator("button, input, video, audio")).toHaveCount(0);
  await expect(page.locator("video, audio, dialog")).toHaveCount(0);
  await expect(page.getByText(/Alors Inès/)).toBeVisible();
  const follow = page.getByRole("group", { name: "Exemple de suivi d’Inès" });
  await follow.getByRole("button", { name: "Objectifs" }).click();
  await expect(page.getByText(/Retrouver mon repère/)).toBeVisible();
  await follow.getByRole("button", { name: "Progression" }).click();
  await expect(page.getByText(/J’ai annoncé mon repère/)).toBeVisible();
  await expect(page.locator("#faq details")).toHaveCount(5);
  await page.locator("#faq summary").last().press("Enter");
  await expect(page.locator("#faq details[open] p")).toContainText("à l’arrêt");
  await page.goto("/#rubriques");
  await expect(page.locator("#rubriques")).toBeInViewport();
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-micro",
    "requested",
  );
  expect(
    await page.evaluate((key) => localStorage.getItem(key), guestKey),
  ).toBeNull();
  expect(unexpected).toEqual([]);
});

test("Le défi invité conserve correction, replay, vidéo sous-titrée, sources et examen", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Défis gratuits" }).click();
  await expect(page).toHaveURL(/\/defis$/);
  await page.getByLabel("Revoir la scène").click();
  await expect
    .poll(() =>
      page.locator("video").evaluate((v: HTMLVideoElement) => v.currentTime),
    )
    .toBeGreaterThan(0);
  await page.getByText("Je tourne en premier").click();
  await expect(page.getByText("Minute, je balise")).toBeVisible();
  await expect(page.locator(".source")).toHaveAttribute("href", /legifrance/);
  await page.getByText("Rejouer").click();
  await page.getByText("Je laisse passer le cycliste").click();
  await expect(page.getByText("Bien joué")).toBeVisible();
  await page.getByText("Voir la correction vidéo").click();
  const video = page.locator("video");
  await expect(video).toHaveAttribute("src", "/monmono/reel.mp4");
  await expect(video.locator("track")).toHaveAttribute(
    "src",
    "/monmono/reel.vtt",
  );
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0);
  await video.evaluate((v: HTMLVideoElement) => v.pause());
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(video).toBeInViewport();
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) => v.paused && v.currentTime),
    )
    .toBeGreaterThan(0);
  await page.getByRole("link", { name: "À l’examen" }).click();
  await expect(page.locator(".source")).toHaveAttribute("href", /F2828/);
  await page.getByText("Tester mes connaissances").click();
  await page.getByText("20 points").click();
  await expect(page.getByText("Bien joué")).toBeVisible();
  await expect(page.getByText("Garder mon résultat avec Paco")).toBeVisible();
});

test("Une session change les liens sans dévoiler le profil ni son historique", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    await page.goto("/", { waitUntil: "networkidle" });
    const paco = page.getByRole("link", { name: "Retrouver Paco" });
    await expect(paco).toHaveCount(2);
    await expect(paco.first()).toHaveAttribute("href", "/app/paco");
    await expect(
      page.getByRole("link", { name: "Mon espace" }),
    ).toHaveAttribute("href", "/app");
    expect(await page.content()).not.toContain(userId);
    await expect(page.locator("body")).not.toContainText("Camille");
    await paco.first().click();
    await expect(page).toHaveURL(/\/app\/paco$/);
  });
});

for (const width of [320, 360, 390, 768, 1280, 1440])
  test("Navigation et premier écran à " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    await expect(page.locator("h1")).toHaveText(
      "Entre deux leçons, garde le fil avec Paco.",
    );
    await expect(page.locator(".copy .primary")).toBeInViewport({ ratio: 1 });
    await page.locator(".copy .primary").click({ trial: true });
    const nav = page.getByRole("navigation", { name: "Navigation principale" });
    if (width <= 850) {
      const toggle = page.locator(".hamburger");
      await expect(nav).toBeHidden();
      await toggle.press("Enter");
      await expect(nav.locator("a").first()).toBeFocused();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
    }
    await expect(nav.locator("a")).toHaveText([
      "Comment ça marche ?",
      "Premium",
      "FAQ",
    ]);
    await expect(nav).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (width <= 850) {
      await page.keyboard.press("Escape");
      await expect(nav).toBeHidden();
      await expect(page.locator(".hamburger")).toBeFocused();
      await page.keyboard.press("Enter");
    }
    await nav.getByText("FAQ").click();
    await expect(page.locator("#faq-title")).toBeInViewport();
    await page.getByRole("link", { name: "Mon Mono, retour en haut" }).click();
    await expect(page.locator("h1")).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  });

test.describe("Liens publiés", () => {
  test.use({ serviceWorkers: "block" });

  test("Les séries et les épisodes gardent leurs corrections et les sous-titres de la bonne version", async ({
    page,
    baseURL,
  }) => {
    const local = new URL(baseURL!).origin;
    await page.route("**/*", (route) =>
      new URL(route.request().url()).origin === local
        ? route.continue()
        : route.abort(),
    );
    await page.goto("/");
    await page.getByRole("link", { name: "Vidéos de Paco" }).click();
    await expect(page).toHaveURL(local + "/videos-paco");
    for (const path of ["?serie=02&etape=2", "?episode=ve-02&etape=1"]) {
      await page.goto("/videos-paco" + path);
      await page.getByRole("link", { name: "Voir la correction" }).click();
      await expect(page).toHaveURL(
        local + "/videos-paco" + path + "&phase=correction",
      );
      const video = page.locator("video");
      const captions = new URL(
        (await video.locator("track").getAttribute("src"))!,
        local,
      );
      expect(captions.origin).toBe(local);
      expect(captions.pathname).toBe("/videos-paco/sous-titres");
      expect(captions.searchParams.get("phase")).toBe("correction");
      const version = captions.searchParams.get("v");
      expect(version).toMatch(/^[a-f0-9]{64}$/);
      await expect(video).toHaveAttribute(
        "src",
        new RegExp(version + "\\.mp4$"),
      );
      const subtitles = await page.request.get(captions.href);
      expect(subtitles.ok()).toBe(true);
      expect(await subtitles.text()).toMatch(/^WEBVTT/);
      await page.getByRole("link", { name: "Revoir la question" }).click();
      await expect(page).toHaveURL(local + "/videos-paco" + path);
    }
  });
});
