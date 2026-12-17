import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { admin } from "./helpers";
import { emptyData } from "../lib/model";

const local =
  "http://127.0.0.1:" +
  (process.env.MM_LOCAL_PORT === "3011" ? "3011" : "3000");
const site = "https://www.monmono.app";
const preview = "https://preview.example.invalid";
const sdk = "https://connect.facebook.net/en_US/fbevents.js";
const id = "1890399708873126";
const storage = "mm-ad-choice";
const premium = existsSync("app/premium/page.tsx");

// A missing route must fail closed even for redirects, speculative connects
// or a browser extension. All app resources come from the loopback server.
test.use({
  serviceWorkers: "block",
  launchOptions: {
    executablePath:
      process.env.CHROMIUM_PATH ||
      (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
    args: [
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost",
      "--disable-background-networking",
    ],
  },
});

// Keep interception active while the tabs close. A final asset may still
// be coming from the local server when the last assertion has completed.
test.afterEach(async ({ context }) => {
  await Promise.all(context.pages().map((page) => page.close()));
  await context.unrouteAll({ behavior: "wait" });
});

type Choice = "unknown" | "refused" | "accepted";
type Options = {
  choice?: Choice;
  version?: number;
  at?: number;
  enabled?: boolean;
  unavailable?: boolean;
  blocked?: boolean;
  delayed?: boolean;
};

// Install the interception before any navigation, including the second tab.
// The SDK double drains the real bootstrap queue and simulates a tracking
// request with what a browser script can see, including the URL and referrer.
async function isolate(context: BrowserContext, options: Options = {}) {
  const calls: unknown[][] = [];
  const views: { page: string; referrer: string; event: string }[] = [];
  const blocked: string[] = [];
  let loads = 0;
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const proof = {
    choice: options.choice ?? "unknown",
    version: options.version ?? 2,
    at: options.at ?? Date.now(),
    enabled: options.enabled ?? true,
  };
  if (proof.choice !== "unknown") {
    await context.addInitScript(
      ({ key, stored }) => {
        if (!localStorage.getItem(key))
          localStorage.setItem(key, JSON.stringify(stored));
      },
      {
        key: storage,
        stored: { choice: proof.choice, at: proof.at, version: proof.version },
      },
    );
  }
  await context.exposeFunction("__inspectMeta", (args: unknown[]) => {
    calls.push(args);
  });
  await context.route("**/*", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (url.href === sdk) {
      loads++;
      if (options.blocked) return route.abort("blockedbyclient");
      if (options.delayed) await gate;
      return route.fulfill({
        contentType: "application/javascript",
        body: `
        (() => {
          const fbq=window.fbq;
          if (!fbq) return;
          fbq.callMethod=function(...args){
            window.__inspectMeta(args);
            if(args[0]==="track"||args[0]==="trackSingle"){
              document.cookie="_fbp=fb.1.1700000000000.123; Path=/; Secure";
              document.cookie="_fbc=fb.1.1700000000000.mock; Path=/; Domain=.monmono.app; Secure";
              const query=new URLSearchParams({ev:args.at(-1),dl:location.href,rl:document.referrer});
              new Image().src="https://www.facebook.com/tr/?"+query;
            }
          };
          for(const entry of fbq.queue.splice(0)) fbq.callMethod(...entry);
        })();
      `,
      });
    }
    if (url.origin === "https://www.facebook.com" && url.pathname === "/tr/") {
      views.push({
        page: url.searchParams.get("dl") ?? "",
        referrer: url.searchParams.get("rl") ?? "",
        event: url.searchParams.get("ev") ?? "",
      });
      return route.fulfill({ status: 204 });
    }
    if (![site, preview, local].includes(url.origin)) {
      blocked.push(url.hostname);
      return route.abort("blockedbyclient");
    }
    if (url.pathname === "/api/marketing/consent") {
      if (options.unavailable)
        return route.fulfill({ status: 503, json: { enabled: false } });
      if (request.method() === "POST") {
        const body = request.postDataJSON();
        expect(["accepted", "refused"]).toContain(body.choice);
        expect(body.version).toBe(2);
        proof.choice = body.choice;
        proof.version = 2;
        proof.at = Date.now();
      }
      return route.fulfill({
        json: proof,
        headers: { "cache-control": "private,no-store" },
      });
    }
    const headers = request.headers();
    if (headers.origin === site) headers.origin = local;
    const response = await route.fetch({
      headers,
      url: local + url.pathname + url.search,
      maxRedirects: 0,
    });
    return route.fulfill({ response });
  });
  return {
    calls,
    views,
    blocked,
    proof,
    release,
    loads: () => loads,
    async count(n: number) {
      await expect.poll(() => views.length).toBe(n);
      expect(views.every((v) => v.event === "PageView")).toBe(true);
      expect(calls.filter((args) => args[0] === "track")).toEqual(
        Array.from({ length: n }, () => ["track", "PageView"]),
      );
      expect(blocked).toEqual([]);
    },
    async untouched() {
      expect(loads).toBe(0);
      expect(calls).toEqual([]);
      expect(views).toEqual([]);
      expect(blocked).toEqual([]);
      expect(
        (await context.cookies()).filter((c) => /^_fb[pc]$/.test(c.name)),
      ).toEqual([]);
    },
  };
}

const banner = (page: Page) =>
  page.getByRole("region", { name: "Cookies publicitaires" });
const manage = (page: Page) =>
  page.getByRole("button", { name: "Gérer mes cookies" }).first();
const settings = (page: Page) =>
  page.getByRole("dialog", { name: "Cookies publicitaires" });
async function noSdk(page: Page) {
  await expect(
    page.locator('[src*="facebook."],link[href*="facebook."]'),
  ).toHaveCount(0);
  expect(await page.evaluate(() => "fbq" in window || "_fbq" in window)).toBe(
    false,
  );
}
async function choose(page: Page, name: "Tout accepter" | "Tout refuser") {
  await manage(page).click();
  await settings(page).getByRole("button", { name }).click();
}
const go = (page: Page, path = "/") =>
  page.goto(site + path, {
    waitUntil: path.startsWith("/app") ? "load" : "networkidle",
  });

for (const width of [390, 1280]) {
  test(
    "Cookies · refus au clavier et choix conservé à " + width,
    async ({ context, page }) => {
      const meta = await isolate(context);
      await page.setViewportSize({ width, height: 844 });
      await go(page);
      const region = banner(page);
      await expect(region).toBeVisible();
      await expect(region).toHaveCSS("position", "fixed");
      const bounds = await region.boundingBox();
      expect(844 - bounds!.y - bounds!.height).toBeLessThan(32);
      for (const label of ["Commencer avec Paco", "Voir un exemple"]) {
        const cta = page.getByText(label, { exact: true }).first();
        await expect(cta).toBeInViewport();
        await cta.click({ trial: true });
      }
      await expect(
        region.getByRole("link", { name: "En savoir plus" }),
      ).toHaveAttribute("href", "/confidentialite#cookies-publicitaires");
      const refuse = region.getByRole("button", { name: "Tout refuser" });
      const accept = region.getByRole("button", { name: "Tout accepter" });
      await expect(accept).toBeEnabled();
      await expect(refuse).toBeEnabled();
      await expect(region).not.toContainText(/Meta|pixel|Facebook|Instagram/i);
      await refuse.hover();
      await expect(refuse).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await page.mouse.move(0, 0);
      await expect(accept).toHaveCSS("background-color", "rgb(66, 217, 254)");
      const [r, a] = await Promise.all([
        refuse.boundingBox(),
        accept.boundingBox(),
      ]);
      expect(r?.height).toBe(a?.height);
      expect(Math.abs(r!.width - a!.width)).toBeLessThanOrEqual(1);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      await region.evaluate((element) =>
        element.scrollIntoView({ block: "center", behavior: "instant" }),
      );
      await expect(refuse).toBeInViewport();
      await expect(accept).toBeInViewport();
      if (process.env.PACO_CAPTURE === "true")
        await page.screenshot({
          path: test.info().outputPath("cookies-" + width + ".png"),
          animations: "disabled",
          caret: "hide",
        });
      await noSdk(page);
      await meta.untouched();
      await manage(page).click();
      await expect(settings(page)).not.toContainText(
        /Meta|pixel|Facebook|Instagram/i,
      );
      await expect(
        settings(page).getByRole("button", { name: "Tout refuser" }),
      ).toHaveCSS("background-color", "rgb(255, 255, 255)");
      await settings(page).getByRole("button", { name: "Fermer" }).click();
      await expect(region).toBeVisible();
      await meta.untouched();
      await refuse.focus();
      await expect(refuse).toBeFocused();
      await page.keyboard.press("Enter");
      await expect.poll(() => meta.proof.choice).toBe("refused");
      await expect(region).toBeHidden();
      await page.reload({ waitUntil: "networkidle" });
      await expect(region).toBeHidden();
      const choice = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key) ?? "null"),
        storage,
      );
      expect(choice).toMatchObject({
        choice: "refused",
        version: 2,
        at: expect.any(Number),
      });
      await meta.untouched();
      await noSdk(page);
    },
  );
}

test("Cookies · la fenêtre reste accessible après rotation et défilement", async ({
  context,
  page,
}) => {
  const meta = await isolate(context);
  await go(page);
  const popup = banner(page);
  for (const [width, height] of [
    [320, 568],
    [844, 390],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(popup).toBeInViewport({ ratio: 1 });
    await expect(
      popup.getByRole("button", { name: "Tout refuser" }),
    ).toBeInViewport({ ratio: 1 });
    await expect(
      popup.getByRole("button", { name: "Tout accepter" }),
    ).toBeInViewport({ ratio: 1 });
    const top = (await popup.boundingBox())!.y;
    await page.evaluate(() =>
      window.scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    expect((await popup.boundingBox())!.y).toBe(top);
    await manage(page).click({ trial: true });
  }
  await meta.untouched();
});
test("Cookies · la notice donne les détails sans déclencher de mesure", async ({
  page,
  context,
}) => {
  const meta = await isolate(context);
  await go(page);
  await banner(page).getByRole("link", { name: "En savoir plus" }).click();
  await expect(page).toHaveURL(site + "/confidentialite#cookies-publicitaires");
  const notice = page.locator("#cookies-publicitaires");
  await expect(notice).toContainText("ton premier abonnement payant");
  await expect(notice).toContainText("_fbp");
  await expect(manage(page)).toBeVisible();
  await meta.untouched();
});
test("Pixel · fermer le bandeau ne vaut pas accord", async ({
  page,
  context,
}) => {
  const meta = await isolate(context);
  await go(page);
  await banner(page).getByRole("button", { name: "Fermer le bandeau" }).click();
  await expect(banner(page)).toBeHidden();
  await go(page);
  await expect(banner(page)).toBeVisible();
  expect(meta.proof.choice).toBe("unknown");
  await meta.untouched();
});

test("Pixel · accord, exemple, suivi, ancre, rechargement et retrait", async ({
  page,
  context,
}) => {
  const meta = await isolate(context);
  await go(page);
  await meta.untouched();
  await banner(page).getByRole("button", { name: "Tout accepter" }).click();
  await meta.count(1);
  expect(meta.calls).toEqual([
    ["set", "autoConfig", false, id],
    ["init", id],
    ["track", "PageView"],
  ]);
  expect(meta.loads()).toBe(1);
  expect(meta.views[0]).toEqual({
    event: "PageView",
    page: site + "/",
    referrer: "",
  });
  await page.getByRole("link", { name: "Voir un exemple" }).click();
  await expect(page.locator("#rubriques")).toBeInViewport();
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole("button", { name: "Objectifs" }).click();
  await expect(page.getByText(/Retrouver mon repère/)).toBeVisible();
  await page.getByRole("button", { name: "Progression" }).click();
  await page.locator("summary").first().click();
  await page.evaluate(() => {
    location.hash = "faq";
  });
  await expect(page).toHaveURL(site + "/#faq");
  await meta.count(1);
  await page.evaluate(() => history.replaceState(history.state, "", "/"));
  await page.reload({ waitUntil: "networkidle" });
  await meta.count(2);
  expect(meta.loads()).toBe(2);
  await page.evaluate(() => {
    document.cookie = "necessary=ok; Path=/; Secure";
    localStorage.setItem("draft-example", "retained");
  });
  await choose(page, "Tout refuser");
  await expect
    .poll(() => meta.calls.some((a) => a[0] === "consent" && a[1] === "revoke"))
    .toBe(true);
  await expect.poll(() => meta.proof.choice).toBe("refused");
  await expect
    .poll(
      async () =>
        (await context.cookies(site)).filter((c) => /^_fb[pc]$/.test(c.name))
          .length,
    )
    .toBe(0);
  await go(page);
  expect(await page.evaluate(() => localStorage.getItem("draft-example"))).toBe(
    "retained",
  );
  expect(
    (await context.cookies(site)).some((c) => c.name === "necessary"),
  ).toBe(true);
  await meta.count(2);
  await noSdk(page);
});

test("Pixel · vues publiques distinctes en navigation, précédent et suivant", async ({
  context,
  page,
}) => {
  test.skip(!premium, "Page Premium absente de cette révision.");
  const meta = await isolate(context, { choice: "accepted" });
  await page.setViewportSize({ width: 1280, height: 844 });
  await go(page);
  await meta.count(1);
  await page.locator('a[href="/premium"]').last().click();
  await expect(page).toHaveURL(site + "/premium");
  await meta.count(2);
  await page.goBack({ waitUntil: "networkidle" });
  await meta.count(3);
  await page.goForward({ waitUntil: "networkidle" });
  await meta.count(4);
  expect(meta.views.map((v) => v.page)).toEqual([
    site + "/",
    site + "/premium",
    site + "/",
    site + "/premium",
  ]);
});

test("Pixel · retrait dans un autre onglet avant la fin du chargement", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted", delayed: true });
  await page.goto(site + "/", { waitUntil: "domcontentloaded" });
  await expect.poll(meta.loads).toBe(1);
  const other = await context.newPage();
  try {
    await go(other, "/confidentialite");
    await noSdk(other);
    await choose(other, "Tout refuser");
    await expect.poll(() => meta.proof.choice).toBe("refused");
  } finally {
    meta.release();
  }
  await page.waitForLoadState("networkidle");
  await go(page);
  await noSdk(page);
  expect(meta.loads()).toBe(1);
  await meta.count(0);
});

test("Pixel · aucune vue rétroactive lors d’un changement de choix", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "refused" });
  await go(page);
  await meta.untouched();
  const path = premium ? "/premium" : "/";
  await go(page, path);
  await choose(page, "Tout accepter");
  await meta.count(1);
  expect(meta.views[0].page).toBe(site + path);
});

test("Pixel · accepter dans un autre onglet ne mesure pas la page précédente", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "refused" });
  await go(page);
  const other = await context.newPage();
  await go(other, "/premium");
  await choose(other, "Tout accepter");
  await meta.count(1);
  await page.bringToFront();
  await page.waitForLoadState("networkidle");
  await noSdk(page);
  expect(meta.views.map((view) => view.page)).toEqual([site + "/premium"]);
});
test("Pixel · la preuve serveur est contrôlée à la fin du chargement", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted", delayed: true });
  await page.goto(site + "/", { waitUntil: "domcontentloaded" });
  await expect.poll(meta.loads).toBe(1);
  meta.proof.choice = "refused";
  meta.release();
  await page.waitForLoadState("networkidle");
  await meta.count(0);
  await noSdk(page);
});
test("Pixel · renouveler son accord après retrait sur la même page", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted" });
  await go(page);
  await meta.count(1);
  await choose(page, "Tout refuser");
  await expect(settings(page)).toBeHidden();
  await noSdk(page);
  await choose(page, "Tout accepter");
  await meta.count(2);
  expect(meta.loads()).toBe(2);
});
test("Pixel · frontière de document et espace élève, aucun identifiant divulgué", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted" });
  await go(page);
  await meta.count(1);
  await page.evaluate(() =>
    document.documentElement.setAttribute("data-before-login", "true"),
  );
  await page.locator('a[href="/connexion"]').first().click();
  await expect(page).toHaveURL(site + "/connexion");
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-before-login",
    "true",
  );
  await noSdk(page);
  const db = admin(),
    email = randomUUID() + "@example.test",
    password = randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user = account.data.user.id;
  try {
    const student = emptyData();
    Object.assign(student.profile, {
      ready: true,
      gearbox: "auto",
      stage: "learning",
      name: "ExemplePrivé",
    });
    const inserted = await db
      .from("profiles")
      .insert({ user_id: user, data: student });
    if (inserted.error) throw inserted.error;
    const login = await context.request.post(local + "/auth/session", {
      headers: { origin: local },
      data: { mode: "login", email, password, next: "/app" },
      maxRedirects: 0,
    });
    expect(login.ok()).toBe(true);
    const auth = (await context.cookies(local)).filter((c) =>
      c.name.startsWith("sb-"),
    );
    expect(auth.length).toBeGreaterThan(0);
    await context.addCookies(
      auth.map((c) => ({ ...c, domain: "www.monmono.app", secure: true })),
    );
    await go(page, "/app");
    await expect(page).toHaveURL(site + "/app");
    await noSdk(page);
    await go(page, "/app/parametres");
    await expect(
      page.getByRole("heading", { name: "Paramètres", exact: true }),
    ).toBeVisible();
    await expect(manage(page)).toBeVisible();
    await noSdk(page);
    if (premium) {
      await go(page, "/premium?billing=returned");
      await noSdk(page);
    }
    await go(page, "/app/parametres?billing=error#mon-abonnement");
    await expect(manage(page)).toBeVisible();
    await noSdk(page);
    expect(meta.loads()).toBe(1);
    await meta.count(1);
    const events = JSON.stringify([meta.calls, meta.views]);
    for (const sensitive of [
      email,
      user,
      "ExemplePrivé",
      "billing=",
      "/app/",
      "/connexion",
    ])
      expect(events).not.toContain(sensitive);
  } finally {
    // Stop the page's background requests before disposing its loopback
    // responses. Keep interception in place until the tab has closed.
    await page.close();
    await context.unrouteAll({ behavior: "wait" });
    await db.auth.admin.deleteUser(user);
  }
});

test("Pixel · le lien de campagne est nettoyé avant la première vue", async ({
  context,
  page,
}) => {
  const meta = await isolate(context);
  const marker = "testOnlyCampaign_12456";
  await go(page, "/?fbclid=" + marker);
  await meta.untouched();
  await banner(page).getByRole("button", { name: "Tout accepter" }).click();
  await expect(page).toHaveURL(site + "/");
  await meta.count(1);
  expect(meta.views[0].page).toBe(site + "/");
  expect(JSON.stringify(meta.calls)).not.toContain(marker);
  await page.evaluate(() =>
    history.replaceState(history.state, "", "/?utm_medium=example"),
  );
  await page.waitForLoadState("networkidle");
  await meta.count(1);
});

test("Pixel · URL sensible, paramètre de paiement et fragment bloqués", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted" });
  for (const path of [
    "/?email=test%40example.test",
    "/?session_id=cs_test_demo",
    "/#access_token=secret",
    "/connexion",
    "/inscription",
    "/auth/oubli",
  ]) {
    await go(page, path);
    await noSdk(page);
  }
  await meta.untouched();
});

for (const [label, options] of [
  ["preuve serveur indisponible", { unavailable: true }],
  ["interrupteur serveur désactivé", { enabled: false }],
  ["accord expiré", { at: Date.now() - 190 * 86400000 }],
  ["ancienne version", { version: 1 }],
  ["preview", { enabled: true }],
  ["hors connexion", { enabled: true }],
] as const) {
  test("Pixel bloqué · " + label, async ({ context, page }) => {
    const meta = await isolate(context, { choice: "accepted", ...options });
    if (label === "hors connexion")
      await context.addInitScript(() =>
        Object.defineProperty(navigator, "onLine", { get: () => false }),
      );
    await page.goto((label === "preview" ? preview : site) + "/", {
      waitUntil: "networkidle",
    });
    await expect(
      page.getByRole("link", { name: "Voir un exemple" }),
    ).toBeVisible();
    await noSdk(page);
    await meta.untouched();
  });
}

test("Pixel · bloqueur respecté, exemple disponible", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted", blocked: true });
  await go(page);
  await page.getByRole("link", { name: "Voir un exemple" }).click();
  await expect(page.locator("#rubriques")).toBeInViewport();
  expect(meta.loads()).toBe(1);
  await meta.count(0);
});

test("Pixel · la démonstration et le début d’inscription ne valident aucune conversion", async ({
  context,
  page,
}) => {
  const meta = await isolate(context, { choice: "accepted" });
  await go(page);
  await meta.count(1);
  await page.getByRole("link", { name: "Voir un exemple" }).click();
  await page.getByRole("link", { name: "Commencer avec Paco" }).first().click();
  await expect(page).toHaveURL(site + "/inscription?next=%2Fapp%2Fpaco");
  await noSdk(page);
  await meta.count(1);
  expect(JSON.stringify(meta.calls)).not.toMatch(
    /Inès|repère|créneau|CompleteRegistration|InitiateCheckout|Subscribe/,
  );
});

test.describe("Public sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("Aucune image de suivi de secours", async ({ page, context }) => {
    const meta = await isolate(context);
    await go(page);
    await expect(
      page.getByRole("link", { name: "Voir un exemple" }),
    ).toBeAttached();
    await meta.untouched();
  });
});
