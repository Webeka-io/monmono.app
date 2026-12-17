import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { emptyData } from "../lib/model";
import { studentBalances } from "../tests/student-balances";
import { admin } from "./helpers";

const turns = [
  [
    "J’ai fait mon premier créneau ce matin !",
    "Bravo ! Qu’est-ce qui t’a le plus aidé pendant la manœuvre ?",
  ],
  [
    "Mon moniteur m’a montré un repère dans la vitre arrière.",
    "Tu as pu retrouver ce repère au deuxième essai ?",
  ],
  [
    "Oui, mais j’étais trop loin du trottoir.",
    "Tu as déjà réussi à retrouver ton repère. Qu’est-ce que ton moniteur t’a conseillé pour la suite ?",
  ],
  [
    "De prendre mon temps et de regarder autour de moi.",
    "Ça te donne un objectif pour la prochaine fois. À quel moment tu as eu tendance à te presser ?",
  ],
  [
    "Quand une voiture est arrivée derrière moi.",
    "C’est une situation qui peut mettre la pression. Tu aimerais en reparler avec ton moniteur ?",
  ],
  [
    "Oui, j’aimerais refaire un créneau dans une rue calme.",
    "Bonne idée. Tu peux lui proposer de commencer au même endroit pour retrouver tes repères.",
  ],
];

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [768, 1024],
  [1440, 900],
]) {
  test(`Paco à ${width} px, lecture du fil et envoi au clavier`, async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL!).origin;
    if (!origin.startsWith("http://127.0.0.1:"))
      throw Error("Serveur local requis");
    await page.setViewportSize({ width, height });
    const capture = async (state: "chat" | "typing" | "keyboard") => {
      const directory = process.env.PACO_CHAT_SHOTS;
      if (directory)
        await page.screenshot({
          path: join(directory, `paco-${state}-${width}.png`),
          animations: "disabled",
          caret: "hide",
        });
    };

    const db = admin();
    const email = randomUUID() + "@example.test";
    const password = randomUUID();
    const { data: account, error } = await db.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    const user_id = account.user.id;
    const reply = Promise.withResolvers<void>();
    try {
      const data = emptyData();
      data.profile.ready = true;
      data.profile.ai = true;
      expect(
        (await db.from("profiles").insert({ user_id, data })).error,
      ).toBeNull();
      expect(
        (await db.from("entitlements").upsert({ user_id, pilot: true })).error,
      ).toBeNull();

      const now = Date.now();
      const messages = turns.flatMap(([question, answer], i) => {
        const pair = {
          id: randomUUID(),
          status: "complete",
          created_at: new Date(now - (turns.length - i) * 60_000).toISOString(),
        };
        return [
          { ...pair, role: "user", content: question },
          { ...pair, role: "assistant", content: answer },
        ];
      });
      const posts: unknown[] = [];
      const answer =
        "Demande-lui de te laisser décrire tes repères à voix haute avant de commencer.";
      await page.route("**/api/quotas", (route) =>
        route.fulfill({ json: studentBalances(false) }),
      );
      await page.route("**/api/transcribe", (route) =>
        route.fulfill({ json: { seconds: 90, bytes: 4_000_000 } }),
      );
      await page.route("**/api/chat", async (route) => {
        const request = route.request();
        if (request.method() === "GET")
          return route.fulfill({
            json: { conversationId: user_id, configured: true, messages },
          });
        expect(request.method()).toBe("POST");
        expect(request.headers()["x-student"]).toBe(user_id);
        posts.push(request.postDataJSON());
        await reply.promise;
        return route.fulfill({
          contentType: "application/x-ndjson",
          body: JSON.stringify({ delta: answer }) + '\n{"done":true}\n',
        });
      });
      const session = await page.request.post("/auth/session", {
        headers: { origin },
        data: { mode: "login", email, password, next: "/app/paco" },
      });
      expect(session.ok()).toBe(true);
      await page.goto("/app/paco");
      const nav = page.getByRole("navigation", { name: "Espace élève" });
      const log = page.getByRole("log");
      const draft = page.getByRole("textbox", { name: "Message", exact: true });
      const typing = page.getByRole("status", { name: "Paco écrit" });
      const first = log.getByText(messages[0].content, { exact: true });
      const last = log.getByText(messages.at(-1)!.content, { exact: true });
      await expect(draft).toBeEditable();
      await expect(draft).toHaveAttribute("placeholder", "Message");
      await expect(
        page.getByRole("heading", { name: "Paco", level: 1, exact: true }),
      ).toBeInViewport();
      await expect(
        nav.getByRole("link", { name: "Paco", exact: true }),
      ).toHaveAttribute("aria-current", "page");
      await expect(
        page.getByText(
          /Préparer ma question|Notre discussion|Préparer ma leçon|À demander au moniteur|Parle à Paco/,
        ),
      ).toHaveCount(0);
      await expect(page.locator("#preparation")).toHaveCount(0);
      await page.evaluate(() => document.fonts.ready);
      await expect(nav).toBeInViewport({ ratio: 0.99 });
      await expect(draft).toBeInViewport({ ratio: 0.99 });
      await expect(last).toBeInViewport();
      await expect(first).not.toBeInViewport();
      await expect(typing).toHaveCount(0);
      const bar = (await nav.boundingBox())!;
      const start = (await draft.boundingBox())!;
      if (width <= 1050) {
        expect(bar.y + bar.height).toBeCloseTo(height, 0);
        expect(start.y + start.height).toBeLessThanOrEqual(bar.y);
        await expect(nav.getByRole("link")).toHaveCount(5);
        await expect(nav.getByText("Ma progression")).toBeVisible();
      } else {
        expect(bar.y + bar.height).toBeLessThanOrEqual(
          (await log.boundingBox())!.y,
        );
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await capture("chat");

      // Remonter le fil sans déplacer la navigation ni la zone de saisie.
      await log.hover();
      await page.mouse.wheel(0, -3000);
      await expect(first).toBeInViewport();
      await expect(last).not.toBeInViewport();
      expect((await draft.boundingBox())!.y).toBeCloseTo(start.y, 0);
      expect((await nav.boundingBox())!.y).toBeCloseTo(bar.y, 0);

      const line = "Je vais lui proposer.";
      const question = line + "\nComment retenir mes repères ?";
      await draft.fill(line);
      await draft.press("Shift+Enter");
      await expect(draft).toHaveValue(line + "\n");
      expect(posts).toHaveLength(0);
      await page.keyboard.insertText("Comment retenir mes repères ?");
      if (width <= 1050) {
        // Certains claviers ne réduisent que la zone visible du navigateur.
        const keyboard = async (height: number | null) => {
          await page.evaluate((visible) => {
            const viewport = window.visualViewport!;
            if (visible === null) Reflect.deleteProperty(viewport, "height");
            else
              Object.defineProperty(viewport, "height", {
                value: visible,
                configurable: true,
              });
            viewport.dispatchEvent(new Event("resize"));
          }, height);
        };
        await keyboard(360);
        const reduced = (await nav.boundingBox())!;
        const field = (await draft.boundingBox())!;
        expect(reduced.y + reduced.height).toBeCloseTo(360, 0);
        expect(field.y + field.height).toBeLessThanOrEqual(reduced.y);
        expect((await log.boundingBox())!.height).toBeGreaterThan(80);
        await capture("keyboard");
        await keyboard(null);
        expect((await nav.boundingBox())!.y).toBeCloseTo(bar.y, 0);
      }
      await draft.press("Enter");
      const sent = log.getByText(question, { exact: true });
      const received = log.getByText(answer, { exact: true });
      await expect
        .poll(() => posts)
        .toEqual([
          { id: expect.any(String), conversationId: user_id, text: question },
        ]);
      await expect(sent).toBeInViewport();
      await expect(typing).toBeInViewport();
      await expect(typing.locator(":scope > span")).toHaveCount(3);
      await expect(received).toHaveCount(0);
      await capture("typing");

      reply.resolve();
      await expect(received).toBeInViewport();
      await expect(typing).toHaveCount(0);
      await expect(sent).toHaveCount(1);
      await expect(draft).toHaveValue("");
      await expect(draft).toBeEditable();
      await expect(draft).toBeInViewport({ ratio: 0.99 });
      await expect(nav).toBeInViewport({ ratio: 0.99 });
      expect(posts).toHaveLength(1);
      await nav.getByRole("link", { name: "Ma progression" }).click();
      await expect(page).toHaveURL(/\/app\/progression$/);
      await expect(
        nav.getByRole("link", { name: "Ma progression" }),
      ).toHaveAttribute("aria-current", "page");
    } finally {
      reply.resolve();
      await db.auth.admin.deleteUser(user_id);
    }
  });
}
