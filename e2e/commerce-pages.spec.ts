import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

const local = "http://127.0.0.1:3000";
test.use({
  baseURL: local,
  storageState: { cookies: [], origins: [] },
  serviceWorkers: "block",
});

for (const width of [320, 390, 1366]) {
  test(
    "Pages commerciales publiques sans paiement · " + width + " px",
    async ({ page, context }) => {
      const blocked: string[] = [];
      // Stop forbidden requests before dispatch, including prefetches and forms.
      await context.route("**/*", (route) => {
        const request = route.request();
        const url = new URL(request.url());
        if (
          url.origin !== local ||
          !["GET", "HEAD"].includes(request.method()) ||
          /^\/api\/(billing|stripe|checkout)(\/|$)/.test(url.pathname)
        ) {
          blocked.push(request.method() + " " + url.origin + url.pathname);
          return route.abort("blockedbyclient");
        }
        return route.continue();
      });

      await page.setViewportSize({ width, height: width > 500 ? 900 : 844 });
      const visibleLink = (path: string) =>
        page
          .locator(
            `a[href="${path}"]:visible, a[href="https://www.monmono.app${path}"]:visible`,
          )
          .first();
      async function visit(path: string) {
        const response = await page.goto(path, { waitUntil: "networkidle" });
        expect(response?.status(), path).toBe(200);
        await expect(page).toHaveURL(local + path);
        await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
        const overflow = await page.evaluate(async () => {
          await document.fonts.ready;
          const root = document.documentElement;
          return root.scrollWidth - root.clientWidth;
        });
        expect(overflow, path + " à " + width + " px").toBeLessThanOrEqual(0);
        expect(blocked).toEqual([]);
      }

      await visit("/premium");
      const comparison = page.locator("#comparatif");
      await expect(comparison.getByRole("rowheader").first()).toHaveText(
        "Bilan manuel et objectif de séance",
      );
      await expect(
        comparison.getByRole("row", { name: /Messages vocaux/ }),
      ).toBeVisible();
      await expect(
        comparison.getByRole("row", { name: /Appels en direct/ }),
      ).toBeVisible();
      await expect(comparison).toContainText(
        "Seuls les appels en direct consomment des minutes.",
      );
      for (const path of ["/cgv", "/assistance", "/retractation"]) {
        await expect(visibleLink(path)).toBeVisible();
      }

      await visit("/premium?billing=cancelled");
      await expect(
        page.getByRole("link", { name: "Reprendre mon activité" }),
      ).toHaveAttribute("href", "/#exemple");

      await visit("/cgv");
      for (const amount of ["9,99", "24,99", "39,99"]) {
        await expect(page.locator("body")).toContainText(
          new RegExp(`(?:^|[^0-9])${amount}\\s*€`),
          { useInnerText: true },
        );
      }

      await visit("/assistance");
      await expect(visibleLink("/auth/oubli")).toBeVisible();

      await visit("/retractation");
      await expect(visibleLink("/app/parametres#mon-abonnement")).toBeVisible();
      const model = page.locator("a[download]:visible");
      await expect(model).toBeVisible();
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        model.click(),
      ]);
      expect(await download.failure()).toBeNull();
      const content = await readFile(await download.path());
      expect(content.byteLength).toBeGreaterThan(0);
      expect(content.toString("utf8", 0, 100)).not.toMatch(
        /<(!doctype html|html)/i,
      );
      if (/\.txt$/i.test(download.suggestedFilename())) {
        expect(content.toString("utf8")).toMatch(/rétract/i);
      }
      expect(blocked).toEqual([]);
    },
  );
}
