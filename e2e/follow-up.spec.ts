import { test, expect, type APIRequestContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { admin } from "./helpers";
import { emptyData, today } from "../lib/model";

test("Objectif sans écoute, deux appareils, relecture privée et suivi réel en boucle locale", async ({
  page,
  browser,
}) => {
  test.setTimeout(150000);
  const db = admin();
  const origin = "http://127.0.0.1:3264";
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user = account.data.user.id;
  const headers = { origin, "x-student": user };
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3264",
    ],
    {
      stdio: "ignore",
      env: {
        ...process.env,
        APP_URL: origin,
        PACO_VOICE_MODE: "mock",
        PACO_REPLY_MOCK: "true",
        PACO_AI_MODE: "off",
        BILLING_ENABLED: "false",
        PACO_EMAIL_ENABLED: "false",
        PACO_PUSH_MODE: "off",
        AI_GATEWAY_API_KEY: "",
        OPENAI_API_KEY: "",
        ELEVENLABS_API_KEY: "",
        PACO_OPENAI_API_KEY: "",
        PILOT_ENABLED: "true",
      },
    },
  );
  const second = await browser.newContext();
  let otherUser: string | undefined;
  const login = async (client: APIRequestContext, address = email) => {
    expect(
      (
        await client.post(origin + "/auth/session", {
          headers: { origin },
          data: { mode: "login", email: address, password, next: "/app" },
        })
      ).ok(),
    ).toBe(true);
  };
  const get = async (action: string) =>
    (await page.request.get(origin + "/api/" + action, { headers })).json();
  const post = async (path: string, data: object, client = page.request) =>
    client.post(origin + "/api/" + path, { headers, data });
  const send = async (text: string, id = randomUUID()) => {
    const res = await post("chat", {
      id,
      conversationId: user,
      text,
      localOnly: true,
    });
    expect(res.status()).toBe(200);
    return { id, ...(await res.json()) };
  };
  const shot = async (name: string) => {
    const dir = process.env.PACO_FOLLOW_SHOTS;
    for (const [width, height] of [
      [375, 812],
      [390, 844],
      [1440, 900],
    ]) {
      await page.setViewportSize({ width, height });
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(
          [...document.images]
            .filter((img) => img.complete || img.loading !== "lazy")
            .map((img) => img.decode().catch(() => undefined)),
        );
        await new Promise<void>((ready) =>
          requestAnimationFrame(() => requestAnimationFrame(() => ready())),
        );
      });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(width);
      if (dir)
        await page.screenshot({
          path: dir + "/" + name + "-" + width + ".png",
          animations: "disabled",
          caret: "hide",
        });
    }
    await page.setViewportSize({ width: 390, height: 844 });
  };
  try {
    await expect
      .poll(
        async () =>
          page.request
            .get(origin + "/api/chat")
            .then((r) => r.status())
            .catch(() => 0),
        { timeout: 25000 },
      )
      .toBe(401);
    expect(server.exitCode).toBeNull();
    const data = emptyData();
    Object.assign(data.profile, {
      name: "Inès",
      stage: "learning",
      ready: true,
      gearbox: "manual",
      ai: true,
    });
    expect(
      (await db.from("profiles").insert({ user_id: user, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id: user, pilot: true }))
        .error,
    ).toBeNull();
    await login(page.request);
    await login(second.request);
    expect((await post("journal", { journal: true })).ok()).toBe(true);
    expect((await get("chat")).configured).toBe(false);
    const story =
      "Aujourd’hui j’ai réussi mon créneau, mais il me disait à chaque fois quand tourner.";
    const first = await send(story);
    expect(first.voice).toBe("available");
    expect((await send(story, first.id)).answer).toBe(first.answer);
    expect((await send("Ok merci !")).voice).toBeUndefined();
    const goal =
      "Pendant un créneau, expliquer mon repère au moniteur avant son indication.";
    const journal = await get("journal");
    expect(journal.goals).toHaveLength(1);
    expect(journal.goals[0]).toMatchObject({
      goal,
      active: true,
      turn: first.id,
      lessonDate: today(),
      origin: "paco",
    });
    const count = async () => {
      const row = await db
        .from("paco_reply_decisions")
        .select("outcome,replays")
        .eq("user_id", user);
      expect(row.error).toBeNull();
      return row.data!;
    };
    const listens: string[] = [];
    page.on("request", (r) => {
      if (r.url().endsWith("/api/voice/listen")) listens.push(r.url());
    });
    await page.goto(origin + "/app");
    await expect(page.getByText(goal, { exact: true })).toBeVisible();
    await expect(page.getByText(goal, { exact: true })).toHaveCount(1);
    await expect(page.getByText(/Raconter ma (dernière )?leçon/)).toHaveCount(
      0,
    );
    await shot("accueil");
    await page.getByRole("link", { name: "Voir mes objectifs" }).click();
    await expect(page.getByText(goal, { exact: true })).toBeVisible();
    await expect(
      page.getByRole("tab", { name: "Objectifs", selected: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Faire le point avec Paco" }),
    ).toBeVisible();
    await shot("objectifs");
    await page.getByRole("tab", { name: "Progression" }).click();
    await expect(page.getByText(/Créneaux/).first()).toBeVisible();
    await shot("journal");
    await page.goto(origin + "/app/paco");
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Écouter Paco" }),
    ).toHaveCount(1);
    await expect(
      page.getByText(first.answer, { exact: true }),
    ).not.toBeVisible();
    await shot("paco");
    await page.getByText("Voir la transcription").first().click();
    await expect(page.getByText(first.answer, { exact: true })).toBeVisible();
    await shot("transcription");
    expect(listens).toEqual([]);
    expect((await count()).map((x) => x.outcome).sort()).toEqual([
      "offered",
      "text",
    ]);
    const returning = await send("Salut, je sors de conduite.");
    expect(returning.answer).toContain(
      "Alors Inès, tu as pu annoncer ton repère",
    );
    expect(returning.voice).toBeUndefined();
    expect((await send("Non, on a fait que de la ville.")).answer).toMatch(
      /garde ce repère/,
    );
    expect((await get("journal")).goals[0]).toMatchObject({
      missed: true,
      active: true,
      status: "open",
    });
    const next = await send(
      "Aujourd’hui j’ai trouvé mon repère toute seule mais j’ai eu du mal à expliquer pourquoi.",
    );
    expect(next.voice).toBe("available");
    expect(next.answer).not.toContain("?");
    expect(
      (await get("journal")).goals.map((g: { status: string }) => g.status),
    ).toEqual(["open", "tried"]);
    const third = await send("Comment préparer une insertion ?");
    expect(third.voice).toBe("available");
    const states = await get("chat");
    expect(Object.keys(states.voices).sort()).toEqual(
      [first.id, next.id, third.id].sort(),
    );
    const listen = async (id: string, client = page.request) => {
      const r = await post("voice/listen", { id }, client);
      expect(r.status()).toBe(200);
      expect(r.headers()["content-type"]).toBe("audio/mpeg");
      expect(r.headers()["cache-control"]).toContain("no-store");
      expect(r.headers()["x-paco-retention"]).toBe("private");
      return r.body();
    };
    const [a, b] = await Promise.all([
      listen(first.id),
      listen(first.id, second.request),
    ]);
    expect(a.length).toBeGreaterThan(10000);
    expect(a.equals(b)).toBe(true);
    await listen(next.id);
    await page.reload();
    expect((await listen(first.id, second.request)).equals(a)).toBe(true);
    const outcomes = await count();
    expect(outcomes.filter((x) => x.outcome === "success")).toHaveLength(2);
    expect(outcomes.reduce((n, x) => n + x.replays, 0)).toBe(2);
    expect((await post("voice/listen", { id: randomUUID() })).status()).toBe(
      409,
    );
    // Change the identity of the second device while the private file
    // still exists. Neither a stale header nor a known UUID grants access.
    const address = randomUUID() + "@example.test";
    const other = await db.auth.admin.createUser({
      email: address,
      password,
      email_confirm: true,
    });
    if (other.error) throw other.error;
    otherUser = other.data.user.id;
    expect(
      (await db.from("profiles").insert({ user_id: otherUser, data })).error,
    ).toBeNull();
    await login(second.request, address);
    const altHeaders = { origin, "x-student": otherUser };
    for (const action of ["chat", "journal"]) {
      expect(
        (
          await second.request.get(origin + "/api/" + action, { headers })
        ).status(),
      ).toBe(403);
      const view = await second.request.get(origin + "/api/" + action, {
        headers: altHeaders,
      });
      expect(view.ok()).toBe(true);
      const own = await view.json();
      expect(action === "chat" ? own.messages : own.goals).toEqual([]);
      expect(JSON.stringify(own)).not.toContain(first.answer);
    }
    for (const requestHeaders of [headers, altHeaders]) {
      const denied = await second.request.post(origin + "/api/voice/listen", {
        headers: requestHeaders,
        data: { id: first.id },
      });
      expect(denied.status()).toBe(409);
      expect(denied.headers()["content-type"]).not.toContain("audio/");
    }
    expect((await count()).reduce((n, x) => n + x.replays, 0)).toBe(2);
    // The second account has no subscription or pilot entitlement. Exercise
    // the real chat, history window, voice decision and quota, with mock audio.
    const free = await second.newPage();
    await free.setViewportSize({ width: 390, height: 844 });
    expect(
      (
        await second.request.post(origin + "/api/journal", {
          headers: altHeaders,
          data: { journal: true },
        })
      ).ok(),
    ).toBe(true);
    const balance = async () =>
      (
        await (
          await second.request.get(origin + "/api/quotas", {
            headers: { ...altHeaders, "x-paco-replies": "1" },
          })
        ).json()
      ).replies;
    expect(await balance()).toMatchObject({
      tier: "free",
      count: 0,
      characters: 0,
    });
    await free.goto(origin + "/app/paco");
    const draft = free.getByRole("textbox", { name: "Message", exact: true });
    const play = free.getByRole("button", {
      name: "Écouter Paco",
      exact: true,
    });
    await draft.fill("Comment préparer une insertion ?");
    await draft.press("Enter");
    await expect(play).toHaveCount(1);
    await draft.fill("Comment ?");
    await draft.press("Enter");
    await expect(play).toHaveCount(2);
    await free.reload();
    await expect(play).toHaveCount(2);
    await free.getByText("Voir la transcription").last().click();
    await expect(free.getByText(/Après une insertion.*espace/)).toBeVisible();
    await expect(free.getByText(/fiche officielle|examen/)).toHaveCount(0);
    expect(await balance()).toMatchObject({ count: 0, characters: 0 });
    if (process.env.PACO_FOLLOW_SHOTS)
      await free.screenshot({
        path: process.env.PACO_FOLLOW_SHOTS + "/insertion-freemium.png",
        animations: "disabled",
        caret: "hide",
      });
    await play.last().click();
    await expect.poll(async () => (await balance()).count).toBe(1);
    await free.close();
    await login(second.request);
    expect((await post("journal", { written_only: true })).ok()).toBe(true);
    expect(
      (await post("voice/listen", { id: first.id }, second.request)).status(),
    ).toBe(409);
    expect((await get("chat")).voices).toEqual({});
    expect((await post("journal", { written_only: false })).ok()).toBe(true);
    expect((await post("voice/listen", { id: first.id })).status()).toBe(409);
    const before = (await get("journal")).goals;
    expect((await send("Je suis au volant, aide-moi")).notice.stop).toBe(true);
    expect((await get("journal")).goals).toEqual(before);
  } finally {
    await second.close();
    if (server.exitCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await exited;
    }
    if (otherUser) await db.auth.admin.deleteUser(otherUser);
    await db.auth.admin.deleteUser(user);
  }
});
