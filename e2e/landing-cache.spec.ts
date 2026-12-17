import { createHash } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { localOrigin, withStudent } from "./helpers";

async function fingerprint(page: Page, rsc: boolean) {
  const response = await page.request.get("/", {
    headers: rsc ? { RSC: "1" } : {},
  });
  const headers = response.headers();
  expect(response.status()).toBe(200);
  expect(headers["content-type"]).toContain(
    rsc ? "text/x-component" : "text/html",
  );
  expect(headers["cache-control"]).toContain("s-maxage=");
  expect(headers["cache-control"]).not.toMatch(/private|no-store/);
  expect(headers["set-cookie"] === undefined).toBe(true);
  expect(headers.vary).toMatch(/\brsc\b/i);
  // Only digests go into assertion messages, never a document or cookie.
  return createHash("sha256")
    .update(await response.body())
    .digest("hex");
}

test("Accueil public, HTML et RSC identiques pour invité, A, B puis invité", async ({
  page,
}) => {
  const verify = async (id?: string) => {
    const hashes = await Promise.all([
      fingerprint(page, false),
      fingerprint(page, true),
    ]);
    const session = await page.request.get("/api/session");
    expect(session.headers()["cache-control"]).toMatch(/private.*no-store/);
    expect(await session.json()).toEqual({ connected: !!id });
    const destination = await page.request.get("/api/session?result=1", {
      maxRedirects: 0,
    });
    expect(destination.status()).toBe(303);
    expect(destination.headers()["cache-control"]).toMatch(/private.*no-store/);
    expect(destination.headers().location).toBe(id ? "/app" : "/inscription");
    const start = await page.request.get("/api/session?start=paco", {
      maxRedirects: 0,
    });
    expect(start.status()).toBe(303);
    expect(start.headers()["cache-control"]).toMatch(/private.*no-store/);
    expect(start.headers().location).toBe(
      id ? "/app/paco" : "/inscription?next=%2Fapp%2Fpaco",
    );
    const account = await page.request.get("/api/export");
    expect(account.headers()["cache-control"]).toMatch(/private.*no-store/);
    if (id) expect((await account.json()).userId === id).toBe(true);
    else expect(account.status()).toBe(401);
    await page.goto("/");
    const entry = page.locator(".login");
    await expect(entry).toHaveAttribute("href", id ? "/app" : "/connexion");
    await expect(entry).toHaveText(id ? "Mon espace" : "Se connecter");
    return hashes;
  };
  const initial = await verify();
  await withStudent(page, async (a) => {
    expect(await verify(a)).toEqual(initial);
    await withStudent(page, async (b) => {
      expect(a === b).toBe(false);
      expect(await verify(b)).toEqual(initial);
      const logout = await page.request.post("/auth/logout", {
        headers: { origin: localOrigin },
        maxRedirects: 0,
      });
      expect(logout.status()).toBe(303);
      expect(await verify()).toEqual(initial);
    });
  });
});

test("Une réponse de session tardive ne bloque ni le défi ni son import", async ({
  page,
}) => {
  await withStudent(page, async () => {
    const gate = Promise.withResolvers<void>();
    await page.route("**/api/session", async (route) => {
      await gate.promise;
      await route.abort();
    });
    try {
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.locator(".copy .primary")).toHaveAttribute(
        "href",
        "/api/session?start=paco",
      );
      await page.getByRole("link", { name: "Défis gratuits" }).click();
      await page.getByText("Je laisse passer le cycliste").click();
      await page.getByText("Garder mon résultat avec Paco").click();
      await expect(page).toHaveURL(localOrigin + "/app");
      await expect(page.getByText("Garder ton résultat ?")).toBeVisible();
    } finally {
      gate.resolve();
      await page.unrouteAll({ behavior: "ignoreErrors" });
    }
  });
  // Le cookie d'un compte supprimé n'est plus une session valide.
  await page.goto("/");
  await expect(page.locator(".login")).toHaveAttribute("href", "/connexion");
});

test.describe("Avant hydratation", () => {
  test.use({ javaScriptEnabled: false });
  test("Le lien natif mène au bon écran même sans JavaScript", async ({
    page,
  }) => {
    await page.goto("/");
    await page.locator(".copy .primary").click();
    await expect(page).toHaveURL(
      localOrigin + "/inscription?next=%2Fapp%2Fpaco",
    );
    await page.goto("/");
    await page.locator(".login").click();
    await expect(page).toHaveURL(localOrigin + "/connexion");
    await withStudent(page, async () => {
      await page.goto("/");
      await page.locator(".copy .primary").click();
      await expect(page).toHaveURL(localOrigin + "/app/paco");
      await page.goto("/");
      await page.locator(".login").click();
      await expect(page).toHaveURL(localOrigin + "/app");
    });
  });
});
