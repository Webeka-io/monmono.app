import { test, expect } from "@playwright/test";
import { localOrigin, withStudent } from "./helpers";

for (const saveData of [true, false]) {
  test(
    "Navigation élève, aucune action anticipée · économie de données " +
      saveData,
    async ({ page }) => {
      await page.addInitScript((saveData) => {
        Object.defineProperty(navigator, "connection", {
          value: Object.assign(new EventTarget(), {
            saveData,
            effectiveType: "4g",
            downlink: 9,
          }),
          configurable: true,
        });
      }, saveData);
      await withStudent(page, async () => {
        const calls: string[] = [];
        const bundles: string[] = [];
        const reminders: string[] = [];
        page.on("request", (r) => {
          const { pathname } = new URL(r.url());
          if (pathname === "/api/push" && r.method() === "POST") {
            // ReminderProvider checks the current installation on /app,
            // regardless of the connection or of any navigation intent.
            reminders.push(r.postDataJSON().action);
            return;
          }
          if (pathname.startsWith("/api/"))
            calls.push(r.method() + " " + pathname);
          if (pathname.startsWith("/_next/static/chunks/app/app/paco/page-"))
            bundles.push("paco");
        });
        await page.goto("/app");
        const paco = page.locator('nav a[href="/app/paco"]');
        await paco.focus();
        await page.getByRole("link", { name: "Parler à Paco" }).waitFor();
        if (!saveData) await expect.poll(() => bundles.length).toBe(1);
        else {
          await page.waitForTimeout(700);
          expect(bundles).toHaveLength(0);
        }
        expect(
          calls.filter((s) =>
            /chat|quota|transcribe|voice|journal|billing|attempt|analysis/.test(
              s,
            ),
          ),
        ).toEqual([]);
        await paco.press("Enter");
        const field = page.getByRole("textbox", {
          name: "Message",
          exact: true,
        });
        await expect(field).toBeEditable();
        await field.fill("En préparation");
        await page.locator('nav a[href="/app/progression"]').focus();
        await expect(field).toHaveValue("En préparation");
        for (const api of ["chat", "quotas", "journal"]) {
          expect(calls.filter((s) => s === "GET /api/" + api)).toHaveLength(1);
        }
        expect(calls.filter((s) => s.startsWith("POST "))).toEqual([]);
        expect(reminders.length).toBeLessThanOrEqual(1);
        for (const action of reminders)
          expect(["read", "reconcile"]).toContain(action);
        expect(bundles).toHaveLength(1);
        const goals = page.getByRole("heading", { name: "Mes objectifs" });
        const journal = page.locator(
          'a[href="/app/progression?tab=progression"]',
        );
        const openGoals = async () => {
          await page.locator('nav a[href="/app/progression"]').click();
          await expect(goals).toBeVisible();
          await expect(
            page.getByText(/Tu n’as pas encore d’objectif/),
          ).toBeVisible();
          await expect(journal).toBeVisible();
        };
        await openGoals();
        await page.goBack();
        await expect(field).toBeEditable();
        await openGoals();
        await journal.click();
        await expect(page.getByText(/Raconte ta première leçon/)).toBeVisible();
        await page.locator('nav a[href="/app"]').click();
        // Both views offer “Parler à Paco”. Wait for the new history entry.
        await expect(page).toHaveURL(localOrigin + "/app");
        await expect(
          page.getByRole("link", { name: "Parler à Paco" }),
        ).toHaveAttribute("href", "/app/paco");
        const previous = calls.length;
        await page.goBack();
        await expect(page.getByText(/Raconte ta première leçon/)).toBeVisible();
        const back = calls.slice(previous);
        expect(back.filter((s) => s === "GET /api/journal")).toHaveLength(1);
        expect(back.filter((s) => s.startsWith("POST "))).toEqual([]);
      });
    },
  );
}

test("Un changement de compte dans un autre onglet invalide l’espace au retour", async ({
  page,
}) => {
  for (const screen of ["Accueil", "Paco"]) {
    await test.step(screen, async () => {
      await withStudent(page, async () => {
        await page.goto("/app");
        const link = page.getByRole("link", { name: "Parler à Paco" });
        await expect(link).toBeVisible();
        // Le lien de l’accueil est rendu côté serveur. Exercer l’onglet déjà
        // interactif avant de simuler la déconnexion depuis l’autre onglet.
        await page.locator('nav a[href="/app/paco"]').click();
        const draft = page.getByRole("textbox", {
          name: "Message",
          exact: true,
        });
        await draft.fill("Brouillon privé");
        await expect(draft).toHaveValue("Brouillon privé");
        if (screen === "Accueil") {
          await page.goBack();
          await expect(page).toHaveURL(localOrigin + "/app");
          await expect(link).toBeVisible();
        }
        const res = await page.request.post("/auth/logout", {
          headers: { origin: localOrigin },
          maxRedirects: 0,
        });
        expect(res.status()).toBe(303);
        const check = page.waitForResponse(
          (r) =>
            r.url() === localOrigin + "/api/billing/status" &&
            r.request().method() === "POST",
          { timeout: 12000 },
        );
        await page.evaluate(() => window.dispatchEvent(new Event("focus")));
        expect((await check).status()).toBe(403);
        if (screen === "Accueil")
          await expect(page).toHaveURL(localOrigin + "/connexion");
        else
          await expect(page).toHaveURL(
            localOrigin + "/connexion?next=%2Fapp%2Fpaco",
          );
        await expect(draft).toHaveCount(0);
        await expect(
          page.locator("nav[aria-label='Espace élève']"),
        ).toHaveCount(0);
      });
    });
  }
});

test.describe("Session de l’élève au premier affichage", () => {
  test.use({ serviceWorkers: "block" });

  test("Déconnexion entre le HTML privé et l’hydratation, sans retour de focus", async ({
    page,
    browserName,
  }) => {
    await withStudent(page, async (userId) => {
      const scripts = Promise.withResolvers<void>();
      let held = 0;
      const checks: string[] = [];
      page.on("response", (response) => {
        const request = response.request();
        if (request.method() !== "POST") return;
        const path = new URL(response.url()).pathname;
        if (path !== "/api/push" && path !== "/api/billing/status") return;
        const body = request.postDataJSON();
        const expected =
          request.headers()["x-student"] === userId &&
          (path === "/api/push"
            ? ["read", "reconcile"].includes(body.action)
            : body.local === true);
        checks.push(
          expected ? path + " " + response.status() : "appel inattendu",
        );
      });
      const link = page.getByRole("link", { name: "Parler à Paco" });
      async function pause() {
        held++;
        await scripts.promise;
      }
      // WebKit garde le statut de chargement tant que les modules sont
      // suspendus. Intercepter alors le HTML privé déjà rendu, avant que
      // WebKit puisse exécuter le moindre gestionnaire du document.
      const holdHTML = browserName === "webkit";
      if (holdHTML) {
        await page.route(
          "**/app",
          async (route) => {
            const response = await route.fetch();
            if ((await response.text()).includes("Parler à Paco"))
              await pause();
            await route.fulfill({ response });
          },
          { times: 1 },
        );
      } else {
        await page.route(/\/_next\/static\/.*\.js(\?.*)?$/, async (route) => {
          await pause();
          await route.continue();
        });
      }
      const visit = page.goto("/app", { waitUntil: "commit" });
      try {
        if (!holdHTML) {
          await visit;
          await expect(link).toBeVisible();
        }
        await expect.poll(() => held).toBeGreaterThan(0);
        const logout = await page.request.post("/auth/logout", {
          headers: { origin: localOrigin },
          maxRedirects: 0,
        });
        expect(logout.status()).toBe(303);
        expect(checks).toEqual([]);
        scripts.resolve();
        if (holdHTML) {
          await visit;
          await expect(link).toBeVisible();
        }
        await expect
          .poll(() => checks)
          .toEqual(["/api/push 403", "/api/billing/status 403"]);
        await expect(page).toHaveURL(localOrigin + "/connexion");
        await expect(link).toHaveCount(0);
        await expect(
          page.locator("nav[aria-label='Espace élève']"),
        ).toHaveCount(0);
      } finally {
        scripts.resolve();
        await visit.catch(() => {});
        await page.unrouteAll({ behavior: "wait" });
      }
    });
  });

  test("Un refus des rappels suivi d’une panne Auth préserve la saisie Paco", async ({
    page,
  }) => {
    await withStudent(page, async () => {
      const status = Promise.withResolvers<void>();
      let localCheck = false;
      await page.route("**/api/push", (route) =>
        route.fulfill({ status: 403, json: {} }),
      );
      await page.route("**/api/billing/status", async (route) => {
        const request = route.request();
        localCheck =
          request.method() === "POST" && request.postDataJSON().local === true;
        await status.promise;
        await route.fulfill({ status: 503, json: {} });
      });
      try {
        await page.goto("/app");
        await expect.poll(() => localCheck).toBe(true);
        await page.locator('nav a[href="/app/paco"]').click();
        const draft = page.getByRole("textbox", {
          name: "Message",
          exact: true,
        });
        await draft.fill("Mon brouillon");
        const response = page.waitForResponse(
          localOrigin + "/api/billing/status",
        );
        status.resolve();
        const unavailable = await response;
        expect(unavailable.status()).toBe(503);
        await unavailable.finished();
        await expect(draft).toHaveValue("Mon brouillon");
        await draft.press("End");
        await draft.pressSequentially(" !");
        await expect(draft).toHaveValue("Mon brouillon !");
        await expect(page).toHaveURL(localOrigin + "/app/paco");
      } finally {
        status.resolve();
        await page.unrouteAll({ behavior: "wait" });
      }
    });
  });
});
