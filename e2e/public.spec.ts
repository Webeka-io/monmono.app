import { test, expect } from "@playwright/test";

test("La présentation s’adapte à l’écran et garde sa position à la rotation", async ({
  page,
}) => {
  const folder = "/monmono/presentation/";
  const requests = new Set<string>();
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith(folder) && path.endsWith(".mp4")) requests.add(path);
  });
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/", { waitUntil: "networkidle" });
  const watch = page.getByRole("button", { name: "Voir la vidéo" });
  const video = page.locator("dialog video");
  expect(requests.size).toBe(0);
  await watch.click();
  await expect(video).toHaveAttribute("src", folder + "paysage.mp4");
  await expect(video.locator("track")).toHaveAttribute(
    "src",
    folder + "paco.fr.vtt",
  );
  await expect
    .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
    .toBeGreaterThan(0);
  expect([...requests]).toEqual([folder + "paysage.mp4"]);
  await video.evaluate((v: HTMLVideoElement) => {
    v.pause();
    v.currentTime = 12;
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(video).toHaveAttribute("src", folder + "site.mp4");
  await expect
    .poll(() =>
      video.evaluate(
        (v: HTMLVideoElement) =>
          v.videoHeight > v.videoWidth && v.paused && v.currentTime,
      ),
    )
    .toBe(12);
  await video.evaluate((v: HTMLVideoElement) => v.play());
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(video).toHaveAttribute("src", folder + "paysage.mp4");
  await expect
    .poll(() =>
      video.evaluate((v: HTMLVideoElement) =>
        v.videoWidth > v.videoHeight && !v.paused ? v.currentTime : 0,
      ),
    )
    .toBeGreaterThan(12);
  await page.keyboard.press("Escape");
  await expect(watch).toBeFocused();
  await expect(video).toHaveCount(0);
});

test("Défi public, correction, replay, vidéo sous-titrée, sources et FAQ", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("video")).toHaveCount(0);
  const challenge = page.getByText("Relever un défi");
  await challenge.click();
  const modal = page.locator("dialog");
  await modal.getByLabel("Revoir la scène").click();
  await expect
    .poll(() =>
      modal
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0);
  await modal.getByText("Je tourne en premier").click();
  await expect(modal.getByText("Minute, je balise")).toBeVisible();
  await expect(modal.locator(".source")).toHaveAttribute("href", /legifrance/);
  await modal.getByText("Rejouer").click();
  await modal.getByText("Je laisse passer le cycliste").click();
  await expect(modal.getByText("Bien joué")).toBeVisible();
  await modal.getByText("Voir la correction vidéo").click();
  await expect(modal.locator("video")).toHaveAttribute(
    "src",
    "/monmono/reel.mp4",
  );
  await expect(modal.locator("track")).toHaveAttribute(
    "src",
    "/monmono/reel.vtt",
  );
  await expect
    .poll(() =>
      modal
        .locator("video")
        .evaluate((v) => (v as HTMLVideoElement).currentTime),
    )
    .toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(challenge).toBeFocused();
  await expect(page.locator("video")).toHaveCount(0);
  await page.getByText("À l’examen", { exact: true }).click();
  await expect(modal.locator(".source")).toHaveAttribute("href", /F2828/);
  await modal.getByText("Tester mes connaissances").click();
  await modal.getByText("20 points").click();
  await expect(modal.getByText("Bien joué")).toBeVisible();
  await modal.getByLabel("Fermer").click();
  await page.locator("summary").first().click();
  await expect(page.locator("details[open] p")).toBeVisible();
  await expect(page.getByText("profil démo")).toHaveCount(0);
});
for (const width of [320, 390, 768, 1280, 1440])
  test("Navigation à " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/", { waitUntil: "networkidle" });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (width <= 800) {
      await page.locator(".hamburger").focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("navigation").locator("a").first(),
      ).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(page.locator(".hamburger")).toBeFocused();
    } else await expect(page.getByRole("navigation")).toBeVisible();
  });
