import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { withStudent } from "./helpers";

for (const pilot of [false, true]) {
  test(`Vocaux · soldes privés ${pilot ? "pilote" : "découverte"} sans génération`, async ({
    page,
  }) => {
    let calls = 0;
    page.on("request", (req) => {
      if (new URL(req.url()).pathname === "/api/voice/listen") calls++;
    });
    await withStudent(
      page,
      async (id) => {
        const read = (user = id) =>
          page.request.get("/api/quotas", {
            headers: { "x-student": user, "x-paco-replies": "1" },
          });
        expect((await read(randomUUID())).status()).toBe(403);
        const response = await read();
        expect(response.status()).toBe(200);
        expect(response.headers()["cache-control"]).toContain("no-store");
        const { replies } = await response.json();
        expect(replies).toMatchObject({
          tier: pilot ? "pilot" : "free",
          count: 0,
          characters: 0,
          countLimit: pilot ? 200 : 5,
          characterLimit: pilot ? 30000 : 1000,
          start: pilot ? expect.any(String) : null,
          end: pilot ? expect.any(String) : null,
        });
        await page.goto("/app/parametres#mon-abonnement");
        const line = page
          .locator(".paco-usage > div")
          .filter({ hasText: "Vocaux du fil" });
        await expect(line).toContainText(pilot ? "200 sur 200" : "5 sur 5");
        await expect(line).toContainText(
          pilot ? /30\s000 sur 30\s000/ : /1\s000 sur 1\s000/,
        );
        await expect(line).toContainText(
          pilot ? /Du .* au .* exclu/ : "À vie sur ce compte",
        );
        await page.goto("/premium");
        await expect(
          page.getByRole("row", { name: /Vocaux de Paco dans le fil/ }),
        ).toContainText(/200 vocaux et 30\s000 caractères/);
        expect((await (await read()).json()).replies).toEqual(replies);
        expect(calls).toBe(0);
      },
      pilot,
    );
  });
}
