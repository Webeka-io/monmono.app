/** Local component fixture, no HTTP server, Stripe account or credentials.
 * pnpm exec tsx tests/billing-settings.verify.ts <output-directory>
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { readFile, mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";
import { studentBalances } from "./student-balances";
import { type Membership } from "../lib/billing/offer";

const active: Membership = {
  checkout: false,
  offerCode: "premium_3m",
  portal: true,
  subscribed: true,
  active: true,
  status: "active",
  cancellation: false,
  end: "2027-01-17T11:00:00Z",
  pending: false,
  receipt: false,
  pilot: false,
  mode: "test",
  support: "https://support.invalid/",
  withdrawal: "https://retractation.invalid/",
};

async function run() {
  const output = process.argv[2];
  if (!output) throw Error("Choisis un dossier pour les captures.");
  await mkdir(output, { recursive: true });
  // Use the existing tsx compiler to mount the *actual* client component.
  const load = createRequire(import.meta.url);
  const { buildSync } = createRequire(load.resolve("tsx"))("esbuild");
  const bundle = buildSync({
    stdin: {
      contents: `
    import {createRoot} from "react-dom/client";
    import {Subscription} from "./app/app/parametres/Subscription";
    createRoot(document.querySelector("#card")).render(
      <Subscription initial={window.snapshot} userId="fixture" email="eleve@example.invalid"
        portalError={false} discovery={<button>Découvrir Premium</button>}/>
    );`,
      loader: "tsx",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    platform: "browser",
    loader: { ".css": "empty" },
    jsx: "automatic",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
  }).outputFiles[0].text;
  const css =
    (await readFile("app/globals.css", "utf8")).replace(/^@import.*$/gm, "") +
    "\n" +
    (await readFile("app/app/parametres/subscription.css", "utf8")) +
    (await readFile("components/paco-balance.css", "utf8"));
  const browser = await chromium.launch({
    executablePath:
      process.env.CHROMIUM_PATH ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
  });
  try {
    const page = await browser.newPage({
      locale: "fr-FR",
      timezoneId: "Europe/Paris",
    });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let state = active;
    let fault: "none" | "pending" | "offline" = "none";
    const posts: string[] = [];
    await page.route("**/*", async (route) => {
      const request = route.request(),
        url = new URL(request.url());
      if (url.host !== "settings.invalid") return route.abort();
      if (url.pathname === "/") {
        return route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><html lang="fr"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><title>Paramètres · simulation</title><style>${css}</style></head>
   <body><div class="student"><main class="workspace stack"><h1>Paramètres</h1><div id="card"></div>
   <p class="muted">Simulation locale · Compte fictif · Aucun paiement</p></main></div>
   <script>window.snapshot=${JSON.stringify(state)}</script><script src="/mount.js"></script></body></html>`,
        });
      }
      if (url.pathname === "/mount.js")
        return route.fulfill({ body: bundle, contentType: "text/javascript" });
      if (/^\/monmono\/[\w-]+\.woff$/.test(url.pathname))
        return route.fulfill({ path: "public" + url.pathname });
      if (url.pathname === "/api/quotas") {
        assert.equal(request.headers()["x-student"], "fixture");
        return route.fulfill({
          json: studentBalances(!state.active && !state.pilot),
        });
      }
      if (request.method() !== "POST") return route.abort();
      if (url.pathname === "/api/billing/withdrawal") {
        assert.equal(request.headers()["x-student"], "fixture");
        const body = request.postDataJSON();
        assert.ok(["submit", "status"].includes(body.action));
        return route.fulfill({
          json: {
            available: true,
            offer: state.offerCode,
            version: 4,
            ticket:
              body.action === "submit"
                ? {
                    id: "fixture",
                    at: "2027-01-14T11:00Z",
                    state: "pending",
                    mode: "test",
                  }
                : null,
          },
        });
      }
      assert.equal(request.headers()["x-student"], "fixture");
      if (url.pathname === "/api/voice/session")
        return route.fulfill({
          json: {
            plan: state.active ? "premium" : "free",
            remaining: state.active ? 688 : 75,
            label: state.active
              ? "20 min incluses par mois"
              : "2 min offertes à vie",
            renewal: state.end,
            available: true,
          },
        });
      const action = url.pathname.split("/").at(-1)!;
      posts.push(action);
      if (action === "status")
        return route.fulfill({ json: { billing: state } });
      assert.ok(["cancel", "reactivate"].includes(action));
      assert.deepEqual(request.postDataJSON(), {
        confirmed: true,
        periodEnd: state.end,
        ...(action === "reactivate" ? { priceCents: 2499 } : {}),
      });
      if (fault === "offline") return route.abort();
      if (fault === "pending")
        return route.fulfill({
          status: 202,
          json: { ok: false, pending: true },
        });
      state = { ...state, cancellation: action === "cancel", receipt: true };
      return route.fulfill({ json: { ok: true, effectiveAt: state.end } });
    });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const cancel = button("Résilier votre contrat");
    const check = button("Confirmer la résiliation");
    const start = async (next: Membership) => {
      state = next;
      await page.goto("https://settings.invalid/");
      await expect(
        page.getByText(
          next.active ? "11 min 28 s restantes" : "1 min 15 s restantes",
        ),
      ).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
    };
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 920 });
      const shot = async (name: string) => {
        assert.equal(
          await page.evaluate(
            () => document.documentElement.scrollWidth > innerWidth,
          ),
          false,
          name + " " + width,
        );
        await page.screenshot({
          path: join(output, `parametres-${name}-${width}.png`),
          fullPage: true,
        });
      };
      await start(active);
      await expect(page.getByText(/Prochain prélèvement de/)).toBeVisible();
      await expect(button("Découvrir Premium")).toHaveCount(0);
      await expect(
        page.locator("form[action='/api/billing/portal'] input[name=student]"),
      ).toHaveValue("fixture");
      await expect(
        page.getByText(/Prochain prélèvement de 24,99 € TTC/),
      ).toBeVisible();
      await expect(page.getByText("Premium 3 mois")).toBeVisible();
      await expect(page.getByText("6 sur 30")).toBeVisible();
      await expect(page.getByText(/au moins 80/)).toBeVisible();
      await expect(button("Renoncer au contrat ici")).toBeVisible();
      await shot("actif");
      posts.length = 0;
      await cancel.focus();
      await page.keyboard.press("Enter");
      await expect(
        page.getByRole("heading", { name: "Résilier votre contrat" }),
      ).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(check).toBeFocused();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Enter");
      await expect(cancel).toBeFocused();
      assert.deepEqual(posts, []);
      await cancel.click();
      await shot("confirmation");
      await check.evaluate((e) => {
        if (!(e instanceof HTMLButtonElement)) throw Error("Bouton attendu");
        e.click();
        e.click();
      });
      await expect(page.getByText(/Résiliation enregistrée/)).toBeVisible();
      await expect(page.getByText(/Prochain prélèvement/)).toHaveCount(0);
      await expect(page.getByText("Renouvellement désactivé")).toBeVisible();
      await expect(
        page.getByRole("link", { name: /justificatif/ }),
      ).toHaveAttribute("href", "/api/billing/receipt");
      assert.deepEqual(posts, ["cancel"]);
      await expect(
        page.getByText(/Accès Premium jusqu’au 17 janvier/),
      ).toBeVisible();
      await shot("resilie");
      await button("Réactiver le renouvellement").click();
      await expect(page.getByText(/Aucun prélèvement immédiat/)).toBeVisible();
      await button("Confirmer la réactivation").click();
      await expect(page.getByText(/Renouvellement réactivé/)).toBeVisible();
      assert.deepEqual(posts, ["cancel", "reactivate"]);
    }
    await button("Renoncer au contrat ici").click();
    await button("Confirmer ma demande de rétractation").click();
    await expect(
      page.getByText("Demande de rétractation · Reçue"),
    ).toBeVisible();
    await expect(cancel).toBeVisible();
    await start({ ...active, portal: false, pilot: true });
    await expect(cancel).toBeVisible();
    await expect(button("Découvrir Premium")).toHaveCount(0);
    fault = "pending";
    await cancel.click();
    await check.click();
    await expect(page.getByText(/Demande de résiliation reçue/)).toBeVisible();
    await expect(page.getByText(/Résiliation enregistrée/)).toHaveCount(0);
    fault = "offline";
    await start(active);
    await cancel.click();
    await check.click();
    await expect(page.getByText(/Vérification impossible/)).toBeVisible();
    await expect(cancel).toHaveCount(0);
    await button("Vérifier mon abonnement").click();
    await expect(cancel).toBeVisible();
    await start({ ...active, status: "past_due" });
    await expect(page.getByText(/régulariser/)).toBeVisible();
    await expect(button("Découvrir Premium")).toHaveCount(0);
    const free = {
      ...active,
      active: false,
      status: null,
      checkout: true,
      subscribed: false,
      end: null,
      portal: false,
    };
    await start(free);
    await expect(button("Découvrir Premium")).toBeVisible();
    await start({ ...free, pilot: true });
    await expect(button("Découvrir Premium")).toHaveCount(0);
    assert.deepEqual(errors, []);
    console.log(
      "5 largeurs, 15 captures simulées, gestion et incidents vérifiés.",
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
