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
        await page.getByRole("link", { name: "Raconter ma leçon" }).waitFor();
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
        await page.locator('nav a[href="/app/progression"]').click();
        await expect(page.getByText(/Raconte ta première leçon/)).toBeVisible();
        await page.goBack();
        await expect(field).toBeEditable();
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
        const link = page.getByRole("link", { name: "Raconter ma leçon" });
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
