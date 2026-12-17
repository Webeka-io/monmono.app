import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { utterance } from "../lib/vocal/utterance";
import { inspectAudio } from "../lib/ai/audio";
import { today } from "../lib/model";
import { studentBalances } from "../tests/student-balances";
import { localOrigin, withStudent } from "./helpers";

// Let Playwright intercept every simulated provider request, including WebKit
// requests issued after the application shell would normally claim the page.
test.use({ serviceWorkers: "block" });

const origin = localOrigin;
const widths = [
  [320, 568],
  [375, 812],
  [390, 844],
  [430, 932],
  [1440, 900],
] as const;

async function checkLayout(page: Page, name: string, action: string) {
  const nav = page.getByRole("navigation", { name: "Espace élève" });
  await expect(nav.getByRole("link")).toHaveText([
    "Accueil",
    "Paco",
    "Progression",
  ]);
  await expect(nav).toMatchAriaSnapshot(`
    - navigation "Espace élève":
      - link "Accueil"
      - link "Paco"
      - link "Progression"
  `);
  await page.evaluate(() => document.fonts.ready);
  if (name === "premiere-visite" || name === "accueil")
    await page
      .locator('img[alt="Paco"]')
      .evaluate((portrait: HTMLImageElement) => portrait.decode());
  for (const [width, height] of widths) {
    await page.setViewportSize({ width, height });
    await expect(nav).toBeInViewport({ ratio: 0.99 });
    await expect(
      (action === "Progression" ? nav : page).getByRole("link", {
        name: action,
        exact: true,
      }),
    ).toBeInViewport();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    if (name === "premiere-visite" || name === "accueil") {
      await expect(page.getByText(/Raconter ma (dernière )?leçon/)).toHaveCount(
        0,
      );
      await expect(page.locator("main a.primary")).toHaveCount(1);
      await expect(
        page.locator(
          "main section:has(> a.primary) + section[aria-labelledby=objectif]",
        ),
      ).toHaveCount(name === "accueil" ? 1 : 0);
    }
    if (process.env.PACO_JOURNAL_SHOTS) {
      await page.screenshot({
        path:
          process.env.PACO_JOURNAL_SHOTS + "/" + name + "-" + width + ".png",
        animations: "disabled",
        caret: "hide",
      });
    }
  }
  await page.setViewportSize({ width: 390, height: 844 });
}

test("Nouvel élève, navigation clavier et aucun envoi à l’ouverture", async ({
  page,
}) => {
  await withStudent(
    page,
    async () => {
      const paid: string[] = [];
      page.on("request", (r) => {
        if (
          r.method() === "POST" &&
          /\/api\/(chat|transcribe|analysis|voice)/.test(r.url())
        )
          paid.push(r.url());
      });
      await page.goto("/app");
      const start = page.getByRole("link", { name: "Parler à Paco" });
      await expect(page.getByText(/Salut, moi c’est Paco/)).toBeVisible();
      await checkLayout(page, "premiere-visite", "Parler à Paco");
      const nav = page.getByRole("navigation", { name: "Espace élève" });
      await nav.getByRole("link", { name: "Accueil" }).focus();
      await page.keyboard.press("Tab");
      await expect(nav.getByRole("link", { name: "Paco" })).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(
        nav.getByRole("link", { name: "Progression" }),
      ).toBeFocused();
      await page.keyboard.press("Enter");
      const goals = page.getByRole("tab", { name: "Objectifs" });
      const reports = page.getByRole("tab", { name: "Progression" });
      await expect(page.getByRole("tab")).toHaveText([
        "Objectifs",
        "Progression",
      ]);
      await expect(goals).toHaveAttribute("aria-selected", "true");
      await expect(
        page.getByText(/Tu n’as pas d’objectif en cours/),
      ).toBeVisible();
      await checkLayout(page, "premier-objectif", "Parler à Paco");
      await goals.focus();
      await page.keyboard.press("ArrowRight");
      await expect(reports).toBeFocused();
      await expect(page).toHaveURL(/tab=progression$/);
      await page.keyboard.press("Home");
      await expect(goals).toBeFocused();
      await expect(page).toHaveURL(/tab=objectifs$/);
      await page.keyboard.press("End");
      await expect(reports).toBeFocused();
      await expect(page.getByText(/Raconte ta première leçon/)).toBeVisible();
      await page.goBack();
      await expect(goals).toHaveAttribute("aria-selected", "true");
      await page.goForward();
      await expect(reports).toHaveAttribute("aria-selected", "true");
      await page.reload();
      await expect(reports).toHaveAttribute("aria-selected", "true");
      await checkLayout(page, "premier-bilan", "Parler à Paco");
      await nav.getByRole("link", { name: "Accueil" }).click();
      await expect(page).toHaveURL(/\/app$/);
      await expect(page.getByText(/Salut, moi c’est Paco/)).toBeVisible();
      await expect(start).toHaveAttribute("href", "/app/paco");
      await start.press("Enter");
      await expect(page).toHaveURL(/\/app\/paco$/);
      await expect(
        page.getByRole("textbox", { name: "Message", exact: true }),
      ).toBeEditable();
      await expect(page.getByRole("log")).toBeVisible();
      expect(paid).toEqual([]);
    },
    false,
  );
});

test("Dictée corrigée, bilan du jour, rectification et reprise sans ressaisie", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const headers = { origin, "x-student": userId };
    const journal = async () => {
      const res = await page.request.get("/api/journal", { headers });
      expect(res.ok()).toBe(true);
      expect(res.headers()["cache-control"]).toContain("no-store");
      return res.json();
    };
    const limits = { seconds: 30, bytes: 4_000_000 };
    const transcript = "Aujourd’hui j’ai réussi une insertion sans aide.";
    const corrected = "Aujourd’hui, j’ai réussi un créneau sans aide.";
    const uploads: string[] = [];
    const posts: { id: string; text: string; vocal?: boolean }[] = [];
    const balances = studentBalances(false);
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: balances }),
    );
    await page.route("**/api/transcribe", async (route) => {
      const req = route.request();
      if (req.method() === "GET") return route.fulfill({ json: limits });
      expect(req.headers()["x-student"]).toBe(userId);
      uploads.push(req.headers()["x-paco-request"]);
      const body = new Response(new Uint8Array(req.postDataBuffer()!), {
        headers: { "content-type": req.headers()["content-type"] },
      });
      const clip = (await body.formData()).get("audio");
      expect(clip).toBeInstanceOf(File);
      expect(
        (await inspectAudio(clip as File, limits)).duration,
      ).toBeGreaterThan(0);
      if (uploads.length === 1)
        return route.fulfill({
          status: 503,
          json: { error: "Transcription interrompue." },
        });
      return route.fulfill({ json: { text: transcript } });
    });
    // The local chat route and database handle every message. The test stops
    // before submitting anything if this server can contact a paid provider.
    const chat = await (
      await page.request.get("/api/chat", { headers })
    ).json();
    expect(chat.configured).toBe(false);
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().endsWith("/api/chat"))
        posts.push(r.postDataJSON());
    });
    await page.goto("/app/paco");
    const draft = page.getByRole("textbox", { name: "Message", exact: true });
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const start = button("Enregistrer un vocal");
    await button("Activer mes bilans").click();
    await expect
      .poll(async () => (await journal()).preferences.journal)
      .toBe(true);
    await draft.fill("Mon brouillon");
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Test", "NotAllowedError");
      };
    });
    await start.click();
    await expect(page.getByText(/Micro inaccessible/)).toBeVisible();
    await expect(draft).toHaveValue("Mon brouillon");
    await expect(draft).toBeEditable();
    // Native Chromium MediaRecorder with a synthetic source, never a real mic.
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const context = new AudioContext();
        const audio = context.createMediaStreamDestination();
        const tone = context.createOscillator();
        tone.connect(audio);
        tone.start();
        await context.resume();
        return audio.stream;
      };
    });
    await start.click();
    await button("Annuler").click();
    await expect(draft).toHaveValue("Mon brouillon");
    await start.click();
    await expect(page.getByRole("timer")).toContainText(/0:0[1-9]/);
    await button("Arrêter").click();
    await button("Écouter mon vocal").click();
    await button("Mettre en pause").click();
    expect(uploads).toHaveLength(0);
    await button("Transcrire et relire avant l’envoi").click();
    await expect(page.getByText("Transcription interrompue.")).toBeVisible();
    await expect(draft).toHaveValue("Mon brouillon");
    await expect(draft).toBeEditable();
    await draft.clear();
    await start.click();
    await expect(page.getByRole("timer")).toContainText(/0:0[1-9]/);
    await button("Arrêter").click();
    await button("Transcrire et relire avant l’envoi").click();
    await expect(draft).toHaveValue(transcript);
    expect(uploads).toHaveLength(2);
    expect(uploads[0]).not.toBe(uploads[1]);
    expect(posts).toHaveLength(0);
    expect((await journal()).days).toEqual([]);
    const send = async (text: string) => {
      await draft.fill(text);
      const response = page.waitForResponse(
        (r) => r.url().endsWith("/api/chat") && r.request().method() === "POST",
      );
      await draft.press("Enter");
      expect((await response).ok()).toBe(true);
      await expect(draft).toHaveValue("");
      await expect(draft).toBeEditable();
    };
    await send(corrected);
    expect(posts).toEqual([
      expect.objectContaining({ text: corrected, vocal: true }),
    ]);
    const initial = await journal();
    expect(initial.days).toHaveLength(1);
    expect(initial.days[0].date).toBe(today());
    expect(initial.days[0].facts[0].turn).toBe(posts[0].id);
    expect(JSON.stringify(initial)).not.toContain("insertion");
    await send("En fait il m’a guidé.");
    const updated = await journal();
    expect(updated.days[0].facts[0]).toMatchObject({
      help: "help",
      replaces: posts[0].id,
    });
    const log = page.getByRole("log");
    await log.getByText("Transcription", { exact: true }).click();
    await expect(log.getByText(corrected, { exact: true })).toBeVisible();
    await checkLayout(page, "paco", "Paco");
    await send("Ce matin j’ai réussi un créneau avec de l’aide.");
    expect(posts).toHaveLength(3);
    const latest = await journal();
    expect(latest.days).toHaveLength(1);
    expect(latest.days[0].version).toBeGreaterThan(initial.days[0].version);
    const exported = await (await page.request.get("/api/export")).json();
    expect(exported.paco_days).toHaveLength(1);
    expect(exported.messages).toHaveLength(6);
    expect(JSON.stringify(exported)).not.toContain(transcript);
    expect(exported.profiles[0].data.lessons).toHaveLength(0);

    const other = await page.context().browser()!.newPage({ baseURL: origin });
    try {
      await withStudent(other, async (id) => {
        const headers = { origin, "x-student": id };
        const staleHeaders = { origin, "x-student": userId };
        const read = await other.request.get("/api/journal", { headers });
        expect((await read.json()).days).toEqual([]);
        expect(
          (
            await other.request.get("/api/journal", { headers: staleHeaders })
          ).status(),
        ).toBe(403);
        const erase = await other.request.post("/api/journal", {
          headers,
          data: {
            date: latest.days[0].date,
            version: latest.days[0].version,
            changes: null,
          },
        });
        expect(erase.status()).toBe(409);
        const stolen = await other.request.post("/api/voice/listen", {
          headers: staleHeaders,
          data: { id: posts[0].id },
        });
        expect(stolen.status()).toBe(409);
        const foreign = await other.request.post("/api/voice/listen", {
          headers,
          data: { id: posts[0].id },
        });
        expect(foreign.status()).toBe(409);
        expect(
          (
            await other.request.post("/api/voice/listen", {
              headers,
              data: { id: posts[0].id, text: "Texte libre" },
            })
          ).status(),
        ).toBe(409);
      });
    } finally {
      await other.close();
    }
    await page.goto("/app");
    await expect(page.getByText(/créneau/i).first()).toBeVisible();
    await checkLayout(page, "accueil", "Préparer ma leçon avec Paco");
    const goal = latest.goals.find((item: { active: boolean }) => item.active);
    expect(goal).toBeDefined();
    await expect(
      page.getByRole("heading", {
        name: "Mon objectif pour la prochaine leçon",
      }),
    ).toBeVisible();
    await expect(page.getByText(goal.goal, { exact: true })).toHaveCount(1);
    await expect(
      page.getByRole("link", { name: "Préparer ma leçon avec Paco" }),
    ).toHaveAttribute("href", "/app/paco?intent=preparer&goalId=" + goal.id);
    await page.getByRole("link", { name: "Voir mes objectifs" }).click();
    await expect(page).toHaveURL(/tab=objectifs$/);
    await expect(page.getByText(goal.goal, { exact: true })).toBeVisible();
    await expect(
      page.getByText(goal.criterion, { exact: false }),
    ).toBeVisible();
    await checkLayout(page, "objectifs", "Faire le point avec Paco");
    await page.getByRole("link", { name: "Faire le point avec Paco" }).click();
    await expect(page).toHaveURL(
      new RegExp("intent=bilan&goalId=" + goal.id + "$"),
    );
    await expect(page.getByRole("log")).toContainText(goal.goal);
    expect(posts).toHaveLength(3);
    await page.goto("/app");
    await page.getByRole("link", { name: "Voir mon bilan" }).click();
    await expect(page).toHaveURL(
      origin + "/app/progression?tab=progression&date=" + today(),
    );
    await expect(
      page.getByRole("tab", { name: "Progression", selected: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Voir tous mes bilans" }),
    ).toHaveAttribute("href", "/app/progression?tab=progression");
    await expect(page.locator("#bilan-" + today())).toContainText(goal.goal);
    await expect(
      page.getByRole("heading", { name: "Où tu en es" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "En reparler avec Paco" }),
    ).toBeVisible();
    await expect(page.getByText(/Avec aide/i).first()).toBeVisible();
    await expect(page.getByText(/Réussi seul/i)).toHaveCount(0);
    await checkLayout(page, "progression", "Progression");
    await page.getByRole("link", { name: "En reparler avec Paco" }).click();
    await expect(page).toHaveURL(/intent=revoir/);
    await expect(page.getByRole("log")).toContainText(corrected);
    await expect(page.getByRole("log")).toContainText(
      /Sur quel moment veux-tu revenir/,
    );
    expect(posts).toHaveLength(3);
    const stale = await page.request.post("/api/journal", {
      headers,
      data: {
        date: initial.days[0].date,
        version: initial.days[0].version,
        changes: null,
      },
    });
    expect(stale.ok()).toBe(false);
    expect((await journal()).days).toEqual(latest.days);
    await page.goto("/app/progression?tab=progression");
    const details = page.getByText("Origine et corrections");
    await details.click();
    await expect(page.getByText(/En fait il m’a guidé/)).toBeVisible();
    await button("Corriger").click();
    const date = new Date(today() + "T12:00Z");
    date.setUTCDate(date.getUTCDate() - 1);
    const yesterday = today(date);
    await page.getByLabel("Date de conduite").fill(yesterday);
    await page
      .getByLabel("Contenu du bilan")
      .fill("J’ai réussi une insertion avec aide.");
    await button("Enregistrer").click();
    await expect(page.getByText(/Bilan enregistré/)).toBeVisible();
    expect((await journal()).days.map((d: { date: string }) => d.date)).toEqual(
      [yesterday],
    );
    await page.goto("/app");
    await expect(page.getByText(/Insertions/)).toBeVisible();
    await expect(page.getByText(/créneau/i)).toHaveCount(0);
    await expect(
      page.getByRole("link", { name: "Voir mes objectifs" }),
    ).toHaveCount(0);
    expect((await journal()).goals).toHaveLength(0);
    expect(posts).toHaveLength(3);
    await page.goto("/app/progression");
    await expect(
      page.getByText(/Tu n’as pas d’objectif en cours/),
    ).toBeVisible();
    await expect(page.getByText(goal.goal)).toHaveCount(0);
    await page.goto("/app/progression?date=" + yesterday);
    await expect(page.locator("#bilan-" + yesterday)).toHaveJSProperty(
      "open",
      true,
    );
    await page.getByRole("link", { name: "Voir tous mes bilans" }).click();
    await expect(page).toHaveURL(origin + "/app/progression?tab=progression");
    await expect(page.locator("#bilan-" + yesterday)).toHaveJSProperty(
      "open",
      true,
    );
    await details.click();
    page.once("dialog", (dialog) => dialog.accept());
    await button("Supprimer le bilan").click();
    await expect(page.getByText(/Raconte ta première leçon/)).toBeVisible();
    await page.goto("/app/progression");
    await expect(
      page.getByText(/Tu n’as pas d’objectif en cours/),
    ).toBeVisible();
    await expect(page.getByText(goal.goal)).toHaveCount(0);
    await page.goto("/app");
    await expect(
      page.getByRole("link", { name: "Parler à Paco" }),
    ).toBeVisible();
    expect((await journal()).days).toHaveLength(0);
  });
});

test("Écoute volontaire, pause, réécoute et repli texte après rechargement", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const id = randomUUID();
    let attempts = 0;
    const pair = {
      id,
      status: "complete",
      created_at: new Date().toISOString(),
    };
    const text =
      "Refais un créneau avec ton moniteur et explique quand tu corriges ta trajectoire.";
    await page.route("**/api/chat", (route) =>
      route.fulfill({
        json: {
          configured: true,
          conversationId: userId,
          voices: attempts ? {} : { [id]: "available" },
          messages: [
            { ...pair, role: "user", content: "Comment revoir mon créneau ?" },
            { ...pair, role: "assistant", content: text },
          ],
        },
      }),
    );
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: studentBalances(false) }),
    );
    await page.route("**/api/transcribe", (route) =>
      route.fulfill({ json: { seconds: 30, bytes: 4_000_000 } }),
    );
    const gate = Promise.withResolvers<void>();
    await page.route("**/api/voice/listen", async (route) => {
      attempts++;
      expect(route.request().headers()["x-student"]).toBe(userId);
      expect(route.request().postDataJSON()).toEqual({ id });
      await gate.promise;
      // WAV fixture, five seconds measured by the browser. No synthetic speech.
      const recorder = utterance();
      const tone = new Float32Array(320).fill(0.02);
      const silence = new Float32Array(320);
      for (let i = 0; i < 211; i++) recorder.push(tone);
      for (let i = 0; i < 38; i++) recorder.push(silence);
      const wav = recorder.push(silence)!;
      await route.fulfill({
        contentType: wav.type,
        body: Buffer.from(await wav.arrayBuffer()),
      });
    });
    try {
      await page.goto("/app/paco");
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      const listen = button("Écouter Paco");
      await expect(listen).toBeVisible();
      const transcription = page.getByText("Voir la transcription", {
        exact: true,
      });
      const written = page.getByText(text, { exact: true });
      await expect(written).toBeHidden();
      await transcription.focus();
      await transcription.press("Enter");
      await expect(written).toBeVisible();
      await transcription.click();
      await expect(written).toBeHidden();
      expect(attempts).toBe(0);
      await listen.evaluate((el: HTMLButtonElement) => {
        el.click();
        el.click();
      });
      await expect(page.getByText(/Préparation du vocal…/)).toBeVisible();
      await expect(listen).toBeDisabled();
      gate.resolve();
      const pause = button("Mettre en pause");
      await pause.click();
      await expect(
        page.getByRole("slider", { name: "Position du vocal" }),
      ).toHaveAttribute("aria-valuetext", /sur 0:05/);
      const speed = page.getByRole("button", { name: /Changer la vitesse/ });
      for (const rate of ["1,5×", "2×", "1×"]) {
        await speed.click();
        await expect(speed).toHaveText(rate);
      }
      await button("Réécouter Paco").click();
      await pause.click();
      await page.reload();
      await expect(page.getByText(text, { exact: true })).toHaveCount(1);
      await expect(listen).toHaveCount(0);
      await expect(page.locator("audio")).toHaveCount(0);
      expect(attempts).toBe(1);
      await button("Infos de la conversation").click();
      const writtenOnly = page.getByRole("checkbox", {
        name: "Réponses écrites uniquement",
      });
      await writtenOnly.click();
      await expect(writtenOnly).toBeChecked();
      await expect(writtenOnly).toBeEnabled();
      await page.keyboard.press("Escape");
      await expect(button("Enregistrer un vocal")).toBeVisible();
      await page.goto("/app/parametres");
      await expect(writtenOnly).toBeChecked();
    } finally {
      gate.resolve();
    }
  });
});

test("Hors connexion, interruption du flux et reprise du même tour", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const ids: string[] = [];
    const answer = "Refais le geste avec ton moniteur et explique tes repères.";
    await page.route("**/api/quotas", (route) =>
      route.fulfill({ json: studentBalances(false) }),
    );
    await page.route("**/api/chat", (route) => {
      const req = route.request();
      if (req.method() === "GET")
        return route.fulfill({
          json: { configured: true, conversationId: userId, messages: [] },
        });
      ids.push(req.postDataJSON().id);
      return route.fulfill({
        contentType: "application/x-ndjson",
        body:
          JSON.stringify({ delta: answer }) +
          "\n" +
          (ids.length > 1 ? '{"done":true}\n' : ""),
      });
    });
    await page.goto("/app/paco");
    const draft = page.getByRole("textbox", { name: "Message", exact: true });
    const message = "Comment revoir mon créneau ? " + "Mon récit. ".repeat(100);
    await draft.fill(message);
    await page.context().setOffline(true);
    await draft.press("Enter");
    await expect(page.getByText(/Hors connexion/)).toBeVisible();
    await expect(draft).toHaveValue(message);
    await page.context().setOffline(false);
    await expect(page.getByText(/Connexion interrompue/)).toHaveCount(0);
    expect(ids).toHaveLength(0);
    await draft.press("Enter");
    await expect(page.getByText(/Échange interrompu/)).toBeVisible();
    await expect(draft).toHaveValue(message.trim());
    await draft.press("Enter");
    await expect(draft).toBeEditable();
    await expect(page.getByText(answer, { exact: true })).toHaveCount(1);
    expect(ids).toEqual([expect.any(String), ids[0]]);
  });
});

test("Journal en cours de chargement, erreur réseau et reprise sans données inventées", async ({
  page,
}) => {
  await withStudent(page, async () => {
    const gate = Promise.withResolvers<void>();
    try {
      await page.route("**/api/journal*", async (route) => {
        await gate.promise;
        return route.fulfill({ status: 503, json: { error: "Essai local." } });
      });
      await page.goto("/app/progression?tab=progression");
      await expect(
        page.getByRole("status").filter({ hasText: /Ouverture de tes bilans/ }),
      ).toBeVisible();
      gate.resolve();
      await expect(
        page.getByRole("alert").filter({ hasText: /Impossible/ }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Parler à Paco" }),
      ).toHaveCount(0);
      await page.unroute("**/api/journal*");
      await page.getByRole("button", { name: "Réessayer" }).click();
      await expect(
        page.getByRole("link", { name: "Parler à Paco" }),
      ).toBeVisible();
    } finally {
      gate.resolve();
    }
  });
});

test("L’objectif de Paco se retrouve sans écoute, se corrige et reste ouvert faute d’occasion", async ({
  page,
}) => {
  await withStudent(page, async (userId) => {
    const headers = { origin, "x-student": userId };
    const chat = await (
      await page.request.get("/api/chat", { headers })
    ).json();
    expect(chat.configured).toBe(false);
    expect(
      (
        await page.request.post("/api/journal", {
          headers,
          data: { journal: true },
        })
      ).ok(),
    ).toBe(true);
    let listens = 0;
    let turns = 0;
    page.context().on("request", (req) => {
      if (req.url().endsWith("/api/voice/listen")) listens++;
      if (req.method() === "POST" && req.url().endsWith("/api/chat")) turns++;
    });
    const home = await page.context().newPage();
    try {
      await home.goto("/app");
      await expect(
        home.getByRole("link", { name: "Parler à Paco" }),
      ).toBeVisible();
      await page.goto("/app/paco");
      const draft = page.getByRole("textbox", { name: "Message", exact: true });
      await draft.fill(
        "J’ai réussi mon créneau, mais il me disait à chaque fois quand tourner.",
      );
      await draft.press("Enter");
      await expect(draft).toHaveValue("");
      await expect(draft).toBeEditable();
      await home.bringToFront();
      const card = home.getByRole("region", {
        name: "Mon objectif pour la prochaine leçon",
      });
      await expect(card).toContainText("expliquer mon repère");
      await page.bringToFront();
      await page.goto("/app/progression");
      await expect(
        page.getByRole("tab", { name: "Objectifs", selected: true }),
      ).toBeVisible();
      await expect(page.getByText("À travailler")).toBeVisible();
      await page.getByRole("button", { name: "Pas eu l’occasion" }).click();
      await expect(
        page.getByText(/Pas eu l’occasion de l’essayer/),
      ).toBeVisible();
      await expect(page.getByText("À travailler")).toBeVisible();
      await page.getByRole("button", { name: "Corriger l’objectif" }).click();
      const newGoal =
        "Au prochain créneau, annoncer le moment où je tournerais.";
      const newCriterion =
        "J’explique à ma monitrice ce que je vois dans le rétroviseur.";
      await page
        .getByRole("textbox", { name: "Mon objectif", exact: true })
        .fill(newGoal);
      await page
        .getByRole("textbox", { name: "Comment le vérifier" })
        .fill(newCriterion);
      await page
        .getByRole("button", { name: "Enregistrer", exact: true })
        .click();
      await expect(page.getByText("Objectif corrigé.")).toBeVisible();
      await expect(page.getByText(newGoal)).toBeVisible();
      await expect(page.getByText(newCriterion)).toBeVisible();
      await page.reload();
      await expect(page.getByText(newGoal)).toBeVisible();
      await home.bringToFront();
      await expect(card).toContainText(newGoal);
      await home
        .getByRole("link", { name: "Préparer ma leçon avec Paco" })
        .click();
      await expect(home.getByRole("log")).toContainText(newGoal);
      expect(turns).toBe(1);
      expect(listens).toBe(0);
    } finally {
      await home.close();
    }
  });
});

test.describe("Suivi tactile", () => {
  test.use({ hasTouch: true, viewport: { width: 375, height: 812 } });

  test("Une nouvelle conclusion garde l’essai précédent dans l’historique et son bilan d’origine", async ({
    page,
  }) => {
    await withStudent(page, async (userId) => {
      const headers = { origin, "x-student": userId };
      const chat = await (
        await page.request.get("/api/chat", { headers })
      ).json();
      expect(chat.configured).toBe(false);
      expect(
        (
          await page.request.post("/api/journal", {
            headers,
            data: { journal: true },
          })
        ).ok(),
      ).toBe(true);
      const send = async (text: string) => {
        const response = await page.request.post("/api/chat", {
          headers,
          data: { id: randomUUID(), conversationId: userId, text },
        });
        expect(response.ok()).toBe(true);
      };
      await send(
        "Aujourd’hui, j’ai réussi mon créneau, mais il me disait à chaque fois quand tourner.",
      );
      await send("Ok merci !");
      await send(
        "Aujourd’hui j’ai trouvé mon repère toute seule mais j’ai eu du mal à expliquer pourquoi.",
      );
      await page.goto("/app/progression");
      const history = page.getByRole("region", {
        name: "Mes objectifs précédents",
      });
      await expect(history.getByRole("article")).toHaveCount(1);
      await expect(history.getByText("Essayé")).toBeVisible();
      await expect(history).toContainText("expliquer mon repère");
      await expect(
        page.getByText(/Expliquer en une phrase ce qui me permet/),
      ).toBeVisible();
      await page.getByRole("tab", { name: "Progression" }).tap();
      await expect(
        page.getByRole("tab", { name: "Progression", selected: true }),
      ).toBeVisible();
      await expect(page.locator("#bilan-" + today())).toContainText(
        "expliquer mon repère",
      );
      await page.getByRole("tab", { name: "Objectifs" }).tap();
      await expect(page).toHaveURL(/tab=objectifs$/);
      await expect(history).toContainText("expliquer mon repère");
    });
  });
});
