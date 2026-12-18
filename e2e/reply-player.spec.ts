import { randomUUID } from "node:crypto";
import { test, expect, type Page } from "@playwright/test";
import { withStudent } from "./helpers";
import type { ReplyVoices } from "../lib/reply-types";
import { studentBalances } from "../tests/student-balances";

// Let Playwright intercept every simulated provider request, including WebKit
// requests issued after the application shell would normally claim the page.
test.use({ serviceWorkers: "block" });

const turns = [
  [
    "J’ai réussi mon créneau, mais il me disait quand tourner.",
    "Tu as réussi avec un peu d’aide. Au prochain créneau, propose à ton moniteur de te laisser expliquer ton repère avant qu’il te le donne.",
  ],
  ["Ok merci !", "Avec plaisir, à la prochaine !"],
  [
    "J’hésite à m’engager au giratoire.",
    "À l’entrée d’un giratoire, compare tes observations avec celles de ton moniteur. Explique-lui ce qui te fait attendre ou t’engager.",
  ],
  ["D’accord.", "On garde ce repère pour ta prochaine leçon."],
  [
    "Et pour mes contrôles ?",
    "À l’arrêt, compare ce que montrent tes rétroviseurs avec ce que tu vois en tournant la tête. Montre à ton moniteur ce que tu as repéré.",
  ],
];

// Same five-second silent MPEG-1 Layer III fixture as the local transport.
// Playback, speed, seek and duration all use the real browser codec.
function clip() {
  const frame = Buffer.alloc(417);
  frame.set([0xff, 0xfb, 0x90, 0]);
  return Buffer.concat(Array(192).fill(frame));
}

async function setup(page: Page) {
  await page.route("**/api/quotas", (route) =>
    route.fulfill({ json: studentBalances(false) }),
  );
  await page.route("**/api/transcribe", (route) =>
    route.fulfill({ json: { seconds: 30, bytes: 4_000_000 } }),
  );
}

function pair(id: string, index: number) {
  return turns[index].map((content, n) => ({
    id,
    content,
    created_at: new Date().toISOString(),
    role: n ? "assistant" : "user",
    status: "complete",
  }));
}

test("Cinq tours, lecture volontaire, geste supplémentaire et réécoute privée", async ({
  page,
  browserName,
}) => {
  await withStudent(page, async (userId) => {
    await setup(page);
    const messages: ReturnType<typeof pair> = [];
    const voices: ReplyVoices = {};
    const ids: string[] = [];
    const requests: string[] = [];
    const generated = new Set<string>();
    const fixture = clip();
    await page.route("**/api/chat", (route) => {
      const request = route.request();
      if (request.method() === "GET")
        return route.fulfill({
          json: { configured: true, conversationId: userId, messages, voices },
        });
      const { id, text } = request.postDataJSON();
      const i = ids.length;
      expect(text).toBe(turns[i][0]);
      ids.push(id);
      messages.push(...pair(id, i));
      if (i % 2 === 0) voices[id] = "available";
      const answer = turns[i][1];
      if (i === 2 || i === 3)
        return route.fulfill({ json: { answer, voice: voices[id] } });
      return route.fulfill({
        contentType: "application/x-ndjson",
        body: [
          { delta: answer.slice(0, 20) },
          { delta: answer.slice(20) },
          { done: true, voice: voices[id] },
        ]
          .map((event) => JSON.stringify(event) + "\n")
          .join(""),
      });
    });
    await page.route("**/api/voice/listen", (route) => {
      const req = route.request();
      const { id } = req.postDataJSON();
      expect(req.headers()["x-student"]).toBe(userId);
      expect(req.postDataJSON()).toEqual({ id });
      expect(voices[id]).toBeDefined();
      requests.push(id);
      if (voices[id] === "available") {
        generated.add(id);
        voices[id] = "ready";
      }
      return route.fulfill({
        contentType: "audio/mpeg",
        body: fixture,
        headers: { "x-paco-retention": "private" },
      });
    });
    await page.goto("/app/paco");
    const log = page.getByRole("log");
    const message = page.getByRole("textbox", { name: "Message", exact: true });
    const bubble = log.locator('[data-message="assistant"]');
    for (const [i, [text]] of turns.entries()) {
      await message.fill(text);
      await message.press("Enter");
      await expect(message).toHaveValue("");
      await expect(message).toBeEditable();
      await expect(bubble).toHaveCount(i + 1);
    }
    const listen = page.getByRole("button", {
      name: "Écouter Paco",
      exact: true,
    });
    await expect(listen).toHaveCount(3);
    await expect(log.getByText("Voir la transcription")).toHaveCount(3);
    await expect(log.locator("audio[src]")).toHaveCount(0);
    await expect(log.getByRole("slider")).toHaveCount(0);
    for (const [i, [, answer]] of turns.entries()) {
      const transcript = bubble.nth(i).getByText(answer, { exact: true });
      await expect(transcript).toHaveCount(1);
      if (i % 2) await expect(transcript).toBeVisible();
      else {
        await expect(transcript).toBeHidden();
        const toggle = bubble.nth(i).locator("summary");
        await toggle.click();
        await expect(transcript).toBeVisible();
        await toggle.click();
      }
    }
    for (const [width, height] of [
      [375, 812],
      [390, 844],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(message).toBeInViewport();
      await expect(listen.last()).toBeInViewport();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (process.env.PACO_JOURNAL_SHOTS)
        await page.screenshot({
          path: `${process.env.PACO_JOURNAL_SHOTS}/lecteur-${browserName}-${width}.png`,
          animations: "disabled",
          caret: "hide",
        });
    }
    await page.reload();
    await expect(listen).toHaveCount(3);
    expect(requests).toEqual([]);
    // Model the browser requiring a fresh gesture once. The second tap plays
    // the same Blob using the real media element, without a second request.
    await page.evaluate(() => {
      const play = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function () {
        HTMLMediaElement.prototype.play = play;
        return Promise.reject(new DOMException("Test", "NotAllowedError"));
      };
    });
    await listen.first().click();
    await expect(log.getByText(/Vocal prêt/)).toBeVisible();
    await bubble.nth(0).getByRole("button", { name: "Réécouter Paco" }).click();
    const pause = log.getByRole("button", { name: "Mettre en pause" });
    await expect(pause).toHaveCount(1);
    expect(requests).toEqual([ids[0]]);
    await bubble.nth(2).getByRole("button", { name: "Écouter Paco" }).click();
    await expect(
      bubble.nth(2).getByRole("button", { name: "Mettre en pause" }),
    ).toBeVisible();
    await expect(pause).toHaveCount(1);
    await pause.click();
    const slider = bubble.nth(2).getByRole("slider");
    await expect(slider).toHaveAttribute("aria-valuetext", /sur 0:05/);
    await slider.press("End");
    await slider.press("Home");
    await expect(slider).toHaveAttribute("aria-valuetext", "0:00 sur 0:05");
    await page.reload();
    await expect(listen).toHaveCount(3);
    await listen.first().click();
    await pause.click();
    expect(requests).toEqual([ids[0], ids[2], ids[0]]);
    expect([...generated]).toEqual([ids[0], ids[2]]);
  });
});

test("Historique, cache de session, refus d’accès et plafond lisible une fois", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    await setup(page);
    const ids = turns.map(() => randomUUID());
    const voices: ReplyVoices = {
      [ids[0]]: "session",
      [ids[1]]: "available",
      [ids[2]]: "available",
      [ids[4]]: "available",
    };
    const fixture = clip();
    let tries = 0;
    await page.route("**/api/chat", (route) =>
      route.fulfill({
        json: {
          configured: true,
          conversationId: userId,
          voices,
          messages: ids.flatMap(pair),
        },
      }),
    );
    await page.route("**/api/voice/listen", (route) => {
      tries++;
      const { id } = route.request().postDataJSON();
      if (voices[id] === "cached") return route.fulfill({ status: 204 });
      if (id === ids[0]) {
        voices[id] = "cached";
        return route.fulfill({
          contentType: "audio/mpeg",
          body: fixture,
          headers: { "x-paco-retention": "session" },
        });
      }
      if (id === ids[1])
        return route.fulfill({ status: 409, json: { error: "indisponible" } });
      return route.fulfill({ status: 429, json: { code: "quota" } });
    });
    await page.goto("/app/paco");
    const bubble = page.locator('[data-message="assistant"]');
    const play = (n: number) =>
      bubble.nth(n).getByRole("button", { name: "Écouter Paco" });
    const pause = page.getByRole("button", { name: "Mettre en pause" });
    await expect(bubble.nth(3).getByText(turns[3][1])).toBeVisible();
    for (const i of [0, 1]) {
      await expect(play(i)).toBeVisible();
      await expect(bubble.nth(i)).not.toContainText(
        /ElevenLabs|Vercel|\bIA\b|Réécoute limitée|Vocal privé conservé/i,
      );
    }
    await play(0).click();
    await pause.click();
    await page.getByRole("link", { name: "Accueil", exact: true }).click();
    await expect(page).toHaveURL(/\/app$/);
    await page.getByRole("link", { name: "Paco", exact: true }).click();
    await bubble.nth(0).getByRole("button", { name: "Réécouter Paco" }).click();
    await pause.click();
    expect(tries).toBe(2);
    await page.reload();
    await expect(bubble.nth(0).getByText(turns[0][1])).toBeVisible();
    await expect(play(0)).toHaveCount(0);
    await play(1).click();
    await expect(bubble.nth(1).getByText(turns[1][1])).toBeVisible();
    await expect(bubble.nth(1)).toContainText("Vocal indisponible");
    for (const i of [2, 4]) {
      await play(i).click();
      await expect(bubble.nth(i).getByText(turns[i][1])).toBeVisible();
      await expect(
        page.getByText("Tu as utilisé tes vocaux. On continue par écrit."),
      ).toHaveCount(1);
    }
    expect(tries).toBe(5);
  });
});

test("Intention explicite, ancien lien et arrêt de sécurité avant tout envoi", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    await setup(page);
    const goalId = randomUUID();
    const goal = "Expliquer mon repère avant que le moniteur me guide.";
    const requests: { text: string; intent: string; goalId?: string }[] = [];
    await page.route("**/api/journal*", (route) =>
      route.fulfill({
        json: {
          days: [],
          goals: [{ id: goalId, goal, active: true }],
          preferences: { journal: true, written_only: false },
        },
      }),
    );
    await page.route("**/api/chat", (route) => {
      const req = route.request();
      if (req.method() === "GET")
        return route.fulfill({
          json: {
            configured: true,
            conversationId: userId,
            voices: {},
            messages: [],
          },
        });
      requests.push(req.postDataJSON());
      return route.fulfill({ json: { answer: "Je t’écoute." } });
    });
    const text = page.getByRole("textbox", { name: "Message", exact: true });
    const log = page.getByRole("log");
    for (const intent of ["preparer", "bilan", "raconter"]) {
      const url =
        intent === "raconter"
          ? "?intent=raconter"
          : `?intent=${intent}&goalId=${goalId}`;
      const count = requests.length;
      await page.goto("/app/paco" + url);
      await expect(log).toContainText(
        intent === "raconter"
          ? "Comment s’est passée ta dernière leçon ?"
          : goal,
      );
      expect(requests).toHaveLength(count);
      await text.fill("J’ai besoin de ton aide.");
      await text.press("Enter");
      await expect(
        log.getByText("Je t’écoute.", { exact: true }),
      ).toBeVisible();
      expect(requests).toHaveLength(count + 1);
      expect(requests.at(-1)?.intent).toBe(intent);
      expect(requests.at(-1)?.goalId).toBe(
        intent === "raconter" ? undefined : goalId,
      );
    }
    await page.goto("/app/paco?intent=preparer&goalId=" + randomUUID());
    await text.fill("Je conduis en ce moment.");
    await text.press("Enter");
    await expect(log).toContainText("stationné en sécurité");
    await expect(log).not.toContainText(goal);
    await expect(text).toHaveCount(0);
    expect(requests).toHaveLength(3);
  });
});

test("Une déconnexion dans une autre fenêtre retire le lecteur et le fil pendant un envoi", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    await setup(page);
    const id = randomUUID();
    let plays = 0;
    const other = await page.context().newPage();
    const waiting = Promise.withResolvers<void>();
    const logout = Promise.withResolvers<void>();
    try {
      await page.route("**/api/chat", async (route) => {
        if (route.request().method() === "GET")
          return route.fulfill({
            json: {
              configured: true,
              conversationId: userId,
              voices: { [id]: plays ? "cached" : "session" },
              messages: pair(id, 0),
            },
          });
        await waiting.promise;
        return route.abort();
      });
      await page.route("**/api/voice/listen", (route) => {
        plays++;
        if (plays > 1) return route.fulfill({ status: 204 });
        return route.fulfill({
          contentType: "audio/mpeg",
          headers: { "x-paco-retention": "session" },
          body: clip(),
        });
      });
      await other.route("**/auth/logout", async (route) => {
        await logout.promise;
        await route.continue();
      });
      await other.goto("/app/parametres");
      await page.bringToFront();
      await page.goto("/app/paco");
      await page.getByRole("button", { name: "Écouter Paco" }).click();
      const pause = page.getByRole("button", { name: "Mettre en pause" });
      await pause.click();
      await page.evaluate(() => {
        window.dispatchEvent(new Event("blur"));
        window.dispatchEvent(new Event("focus"));
      });
      await page.getByRole("button", { name: "Réécouter Paco" }).click();
      await pause.click();
      expect(plays).toBe(2);
      const message = page.getByRole("textbox", {
        name: "Message",
        exact: true,
      });
      await message.fill("J’ai aussi une question sur les contrôles.");
      await message.press("Enter");
      await expect(page.getByLabel("Paco écrit")).toBeVisible();
      // Hold the form POST open. Hiding the private tree cannot depend on
      // an expired cookie or the next navigation to another tab.
      await other
        .getByRole("button", { name: "Se déconnecter" })
        .evaluate((b: HTMLButtonElement) => b.click());
      await expect(page.getByText(/La session a changé/)).toBeVisible();
      await expect(page.getByRole("log")).toHaveCount(0);
      await expect(page.locator("audio")).toHaveCount(0);
      await expect(page.getByText(turns[0][1])).toHaveCount(0);
      logout.resolve();
      await expect(other).toHaveURL(/:\d+\/$/);
    } finally {
      waiting.resolve();
      logout.resolve();
      await other.close();
    }
  });
});

test("Au retour dans la fenêtre, une panne préserve le brouillon, une session expirée l’efface", async ({
  page,
}) => {
  await withStudent(page, async () => {
    await setup(page);
    await page.goto("/app/paco");
    const message = page.getByRole("textbox", { name: "Message", exact: true });
    await message.fill("Brouillon privé");
    const focus = () =>
      page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await page.route("**/api/billing/status", (route) => route.abort(), {
      times: 1,
    });
    const offline = page.waitForEvent("requestfailed", (r) =>
      r.url().endsWith("/api/billing/status"),
    );
    await focus();
    await offline;
    await expect(message).toHaveValue("Brouillon privé");
    // Isolate the billing identity check from the journal and chat refreshes.
    await page.route("**/api/journal*", (route) => route.abort());
    await page.route("**/api/chat", (route) => route.abort());
    await page.context().clearCookies();
    await focus();
    await expect(page).toHaveURL(/\/connexion/);
    await expect(message).toHaveCount(0);
  });
});
