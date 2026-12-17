import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { emptyData } from "../lib/model";

async function capture(page: Page, name: string) {
  if (process.env.PACO_CAPTURE !== "true") return;
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.screenshot({
    path: test.info().outputPath(name + ".png"),
    animations: "disabled",
  });
}

async function success(page: Page) {
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.getByRole("button", { name: "Relever un défi" }).click();
  await page.getByText("Je tourne en premier").click();
  await expect(page.getByText("Installer Mon Mono")).toHaveCount(0);
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.getByText("Je laisse passer le cycliste").click();
}

test("Manifest, installation volontaire, report du visiteur et secours hors ligne", async ({
  page,
  context,
}) => {
  const sw = await page.request.get("/sw.js");
  expect(sw.headers()["content-type"]).toMatch(/javascript/);
  expect(sw.headers()["cache-control"]).toContain("no-store");
  expect(sw.headers()["service-worker-allowed"]).toBe("/");
  const meta = await page.request.get("/manifest.webmanifest");
  expect(await meta.json()).toMatchObject({
    name: "Mon Mono",
    id: "/",
    start_url: "/app",
    scope: "/",
    display: "standalone",
  });
  await success(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
    "href",
    "/manifest.webmanifest",
  );
  await expect(page.getByText("Installer Mon Mono")).toBeVisible();
  await page.evaluate(() => {
    const event = Object.assign(
      new Event("beforeinstallprompt", { cancelable: true }),
      {
        prompt: async () => sessionStorage.setItem("prompt", "yes"),
        userChoice: Promise.resolve({ outcome: "dismissed" }),
      },
    );
    dispatchEvent(event);
  });
  expect(
    await page.evaluate(() => sessionStorage.getItem("prompt")),
  ).toBeNull();
  await page.getByText("Installer Mon Mono").click();
  expect(await page.evaluate(() => sessionStorage.getItem("prompt"))).toBe(
    "yes",
  );
  await expect(page.getByText("Installer Mon Mono")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Voir la correction vidéo", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Rejouer", exact: true }).click();
  await page.getByText("Je laisse passer le cycliste").click();
  await expect(page.getByText("Installer Mon Mono")).toHaveCount(0);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  const names = await page.evaluate(async () =>
    Promise.all(
      (await caches.keys()).map(async (key) =>
        (await (await caches.open(key)).keys()).map(
          (req) => new URL(req.url).pathname,
        ),
      ),
    ),
  );
  expect(names.flat().sort()).toEqual(
    [
      "/hors-ligne.html",
      "/monmono/DMSans_400Regular.woff",
      "/monmono/Poppins_700Bold.woff",
      "/monmono/icon-192.png",
      "/monmono/notification.png",
      "/monmono/paco-conseil.webp",
    ].sort(),
  );
  await context.setOffline(true);
  await page.goto("/app", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Tu es hors connexion" }),
  ).toBeVisible();
  await capture(page, "hors-ligne");
  await context.setOffline(false);
  await page.getByText("Réessayer").click();
  await expect(page).toHaveURL(/\/connexion/);
});

test("Aide Safari et invitation masquée en mode autonome", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "platform", { value: "MacIntel" }),
  );
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "maxTouchPoints", { value: 5 }),
  );
  await success(page);
  await page.getByText("Installer Mon Mono").click();
  await expect(page.getByText(/Sur l’écran d’accueil → Ajouter/)).toBeVisible();
  await capture(page, "safari-aide");
  await page.getByText("Plus tard").click();
  await expect(page.getByText("Installer Mon Mono")).toHaveCount(0);
  await page.evaluate(() => localStorage.removeItem("monmono-install-until"));
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "standalone", { value: true }),
  );
  await success(page);
  await expect(page.getByText("Installer Mon Mono")).toHaveCount(0);
});

async function student(page: Page, baseURL: string) {
  const db = admin(),
    email = randomUUID() + "@example.test",
    password = "test-" + randomUUID();
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const userId = data.user.id;
  const cleanup = async () => {
    await db.auth.admin.deleteUser(userId);
  };
  try {
    const profile = emptyData();
    profile.profile.ready = true;
    profile.profile.name = "Pia";
    expect(
      (await db.from("profiles").insert({ user_id: userId, data: profile }))
        .error,
    ).toBeNull();
    const response = await page.request.post("/auth/session", {
      headers: { origin: baseURL },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(response.ok()).toBe(true);
    return cleanup;
  } catch (error) {
    await cleanup();
    throw error;
  }
}

test("Un succès enregistré, choix des sujets et test intercepté sur appareil simulé", async ({
  page,
  baseURL,
}) => {
  const cleanup = await student(page, baseURL!);
  try {
    let active = false,
      approved = false,
      fail = true;
    const actions: string[] = [];
    await page.addInitScript(() => {
      Object.defineProperty(window, "Notification", {
        value: {
          permission: "default",
          requestPermission: async () => {
            sessionStorage.setItem(
              "gesture",
              String(navigator.userActivation.isActive),
            );
            return sessionStorage.getItem("answer") ?? "granted";
          },
        },
      });
      // Aucun appel au service Push de Chromium, même en cas de régression de la route.
      Object.defineProperty(PushManager.prototype, "getSubscription", {
        value: async () => null,
      });
      Object.defineProperty(PushManager.prototype, "subscribe", {
        value: async () => ({
          toJSON: () => ({
            endpoint: "dummy",
            keys: { auth: "fake", p256dh: "fake" },
          }),
          unsubscribe: async () =>
            sessionStorage.setItem("unsubscribed", "yes"),
        }),
      });
    });
    await page.route("**/api/push", async (route) => {
      const { action, settings } = route.request().postDataJSON();
      actions.push(action);
      if (action === "enable") {
        if (fail) return route.fulfill({ status: 500, json: {} });
        expect(settings.topics).toEqual(["exam", "lesson"]);
        expect(settings.time).toBe("19:00");
        active = true;
      }
      if (action === "disable-all") active = false;
      await route.fulfill({
        json: {
          settings: settings ?? {
            topics: ["exam", "lesson"],
            timezone: "Europe/Paris",
            time: "19:00",
            detailed: false,
          },
          active,
          primary: active ? "here" : null,
          mode: "test",
          publicKey: "AABB",
          videoAvailable: false,
          denied: false,
          deferUntil: null,
          testAccepted: action === "test" && approved,
        },
      });
    });
    await page.route("**/api/attempt", async (route) => {
      const answer = route.request().postDataJSON();
      if (fail) return route.fulfill({ status: 503, json: {} });
      await route.fulfill({
        json: {
          ...answer,
          correct: true,
          offerReminders: true,
          created_at: new Date().toISOString(),
        },
      });
    });
    await page.goto("/app/entrainement/cycliste", { waitUntil: "networkidle" });
    await page.getByText("Je laisse passer le cycliste").click();
    await expect(page.getByText("Réessayer l’enregistrement")).toBeVisible();
    await expect(page.getByText("On garde le rythme ?")).toHaveCount(0);
    fail = false;
    await page.getByText("Réessayer l’enregistrement").click();
    await expect(page.getByText("On garde le rythme ?")).toBeVisible();
    await page.getByText("Choisir mes rappels").click();
    const form = page.locator("#rappels");
    await expect(form.getByRole("checkbox")).toHaveCount(7);
    await expect(
      form.getByText("Aucune nouvelle vidéo pour le moment"),
    ).toBeVisible();
    const activate = form.getByRole("button", {
      name: "Activer sur cet appareil",
      exact: true,
    });
    await expect(activate).toBeEnabled();
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await form.evaluate((el) => el.scrollIntoView());
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await capture(page, "rappels-" + width);
    }
    expect(
      await page.evaluate(() => sessionStorage.getItem("gesture")),
    ).toBeNull();
    await form.getByLabel(/Veille de l’examen/).uncheck();
    await form.getByLabel(/Après la leçon/).uncheck();
    await expect(activate).toBeDisabled();
    await form.getByLabel(/Veille de l’examen/).check();
    await form.getByLabel(/Après la leçon/).check();
    fail = true;
    await activate.click();
    await expect(form.getByText(/Opération non confirmée/)).toBeVisible();
    expect(
      await page.evaluate(() => sessionStorage.getItem("unsubscribed")),
    ).toBe("yes");
    fail = false;
    await activate.click();
    await expect(form.getByText("Cet appareil est principal")).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem("gesture"))).toBe(
      "true",
    );
    await form.getByText("Recevoir un test").click();
    await expect(form.getByText("Envoi du test non confirmé.")).toBeVisible();
    approved = true;
    await form.getByText("Recevoir un test").click();
    await expect(form.getByText(/Test envoyé/)).toBeVisible();
    await form.getByText("Tout désactiver").click();
    await expect(activate).toBeVisible();
    expect(actions.filter((a) => a === "test")).toHaveLength(2);
    await page.evaluate(() => sessionStorage.setItem("answer", "default"));
    await activate.click();
    await expect(form.getByText(/Aucune autorisation donnée/)).toBeVisible();
    await page.evaluate(() => sessionStorage.setItem("answer", "denied"));
    await activate.click();
    await expect(form.getByText(/Autorisation refusée/)).toBeVisible();
    await expect(activate).toBeDisabled();
    expect(actions.filter((a) => a === "denied")).toHaveLength(1);
    expect(actions.filter((a) => a === "enable")).toHaveLength(2);
  } finally {
    await cleanup();
  }
});

test("Sans notifications, les réglages, l’installation et le suivi restent accessibles", async ({
  page,
  baseURL,
}) => {
  const cleanup = await student(page, baseURL!);
  try {
    await page.addInitScript(() => {
      Object.defineProperty(window, "Notification", { value: undefined });
      Reflect.deleteProperty(Navigator.prototype, "serviceWorker");
    });
    await page.goto("/app/parametres", { waitUntil: "networkidle" });
    const form = page.locator("#rappels");
    await expect(
      form.getByText(/notifications ne sont pas disponibles ici/),
    ).toBeVisible();
    await expect(
      form.getByRole("button", {
        name: "Activer sur cet appareil",
        exact: true,
      }),
    ).toBeDisabled();
    await expect(
      form.getByRole("button", { name: "Tout désactiver" }),
    ).toBeEnabled();
    const install = page.getByText("Installer Mon Mono");
    await expect(install).toBeVisible();
    await page.evaluate(() => {
      const event = Object.assign(
        new Event("beforeinstallprompt", { cancelable: true }),
        {
          prompt: async () => {},
          userChoice: Promise.resolve({ outcome: "accepted" }),
        },
      );
      dispatchEvent(event);
    });
    await install.click();
    await expect(install).toHaveCount(0);
    await page.getByRole("link", { name: "Progression", exact: true }).click();
    await expect(page).toHaveURL(/\/app\/progression/);
  } finally {
    await cleanup();
  }
});
