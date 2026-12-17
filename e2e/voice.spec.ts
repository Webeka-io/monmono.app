import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { admin } from "./helpers";
import { emptyData, dataSchema } from "../lib/model";

test("Paco Vocal · préparation, interruption, correction, arrêt et confirmation unique en simulation", async ({
  page,
}) => {
  test.setTimeout(150000);
  const db = admin(),
    email = randomUUID() + "@example.test",
    password = randomUUID();
  const origin = "http://127.0.0.1:3225";
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user = account.data.user.id;
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3225",
    ],
    {
      stdio: "ignore",
      env: {
        ...process.env,
        APP_URL: origin,
        PACO_VOICE_MODE: "mock",
        PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
        PACO_VOICE_MAX_BASE_MICROS: "500",
        PACO_VOICE_MAX_SECOND_MICROS: "100",
        PACO_VOICE_DAILY_BUDGET_CENTS: "10000",
        PACO_VOICE_ELEVENLABS_KEY: "",
        PACO_VOICE_AGENT_ID: "",
        PACO_VOICE_PILOT_SECONDS: "300",
        PACO_EMAIL_ENABLED: "false",
        PACO_PUSH_MODE: "off",
        BILLING_ENABLED: "false",
        AI_GATEWAY_API_KEY: "",
        ELEVENLABS_API_KEY: "",
        PACO_OPENAI_API_KEY: "",
        PACO_APP_ENABLED: "false",
        PACO_PUBLISH_ENABLED: "false",
      },
    },
  );
  const shot = async (name: string) => {
    if (process.env.PACO_CAPTURE === "true")
      await page.screenshot({
        path: test.info().outputPath(name + ".png"),
        animations: "disabled",
        caret: "hide",
      });
  };
  try {
    const student = emptyData();
    Object.assign(student.profile, {
      ready: true,
      gearbox: "auto",
      ai: true,
      stage: "learning",
      name: "Inès",
    });
    expect(
      (await db.from("profiles").insert({ user_id: user, data: student }))
        .error,
    ).toBeNull();
    async function lessons() {
      const profile = await db
        .from("profiles")
        .select("data")
        .eq("user_id", user)
        .single();
      return dataSchema.parse(profile.data?.data).lessons;
    }
    const headers = { origin, "x-student": user };
    const post = (data: unknown, id = user) =>
      page.request.post(origin + "/api/voice/session", {
        headers: { ...headers, "x-student": id },
        data,
      });
    await expect
      .poll(
        () =>
          post({ action: "read" })
            .then((r) => r.status())
            .catch(() => 0),
        { timeout: 30000 },
      )
      .toBe(403);
    expect(server.exitCode).toBeNull();
    expect(
      (
        await page.request.post(origin + "/auth/session", {
          headers: { origin },
          data: { mode: "login", email, password, next: "/app" },
        })
      ).ok(),
    ).toBe(true);
    expect((await post({ action: "read" }, randomUUID())).status()).toBe(403);
    expect(
      (
        await post({
          action: "start",
          stationary: false,
          consent: true,
          target: { mode: "question" },
          key: randomUUID(),
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await post({
          action: "start",
          stationary: true,
          consent: true,
          target: { mode: "exam" },
          key: randomUUID(),
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await post({
          action: "start",
          stationary: true,
          consent: true,
          target: {
            mode: "exercise",
            attemptId: randomUUID(),
            id: "cycliste",
            version: 1,
          },
          key: randomUUID(),
        })
      ).status(),
    ).toBe(403);
    const read = async () => await (await post({ action: "read" })).json();
    expect(await read()).toMatchObject({
      available: true,
      remaining: 120,
      consent: false,
      mode: "mock",
    });
    let attempts = 0;
    const destinations: string[] = [];
    page.on("request", (r) => {
      if (
        r.url() === origin + "/api/voice/session" &&
        r.postDataJSON()?.action === "start"
      )
        attempts++;
      if (/^https?:/.test(r.url()) && new URL(r.url()).origin !== origin)
        destinations.push(new URL(r.url()).hostname);
    });
    await page.addInitScript(() => {
      const meter = {
        tracks: [] as MediaStreamTrack[],
        requests: 0,
        deny: true,
      };
      Object.assign(window, { voiceMeter: meter });
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", {
        value: async () => {
          meter.requests++;
          if (meter.deny) throw new DOMException("Test", "NotAllowedError");
          const stream = new AudioContext().createMediaStreamDestination()
            .stream;
          meter.tracks.push(...stream.getTracks());
          return stream;
        },
      });
    });
    const ended = () =>
      page.evaluate(() =>
        (
          window as unknown as { voiceMeter: { tracks: MediaStreamTrack[] } }
        ).voiceMeter.tracks.every((t) => t.readyState === "ended"),
      );
    const button = (name: string) =>
      page.getByRole("button", { name, exact: true });
    const prepare = async () => {
      await page
        .getByRole("checkbox", { name: /J’accepte le traitement vocal/ })
        .check();
      await page
        .getByRole("checkbox", { name: /Je confirme que je ne conduis pas/ })
        .check();
    };
    await page.goto(origin + "/app", { waitUntil: "networkidle" });
    await expect(button("Appeler Paco")).toHaveCount(0);
    await page.getByRole("link", { name: "Paco", exact: true }).click();
    await expect(button("Appeler Paco")).toHaveCount(0);
    await button("Infos de la conversation").click();
    await button("Appeler Paco").click();
    await expect(page.getByText("2 min offertes à vie")).toBeVisible();
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: width === 320 ? 680 : 852 });
      const dialog = page.getByRole("dialog", { name: "Appeler Paco" });
      await expect(dialog).toBeVisible();
      expect(
        await dialog.evaluate((n) => n.scrollWidth - n.clientWidth),
      ).toBeLessThan(3);
      await shot("preparation-" + width);
    }
    expect(
      await page.evaluate(
        () =>
          (window as unknown as { voiceMeter: { requests: number } }).voiceMeter
            .requests,
      ),
    ).toBe(0);
    await button("Débriefer ma leçon").click();
    await prepare();
    const start = button("Démarrer l’appel");
    await start.click();
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { voiceMeter: { requests: number } })
              .voiceMeter.requests,
        ),
      )
      .toBe(1);
    expect(attempts).toBe(0);
    expect((await read()).remaining).toBe(120);
    await page.evaluate(() => {
      (window as unknown as { voiceMeter: { deny: boolean } }).voiceMeter.deny =
        false;
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare();
    await start.click();
    const input = page.getByLabel("Parole simulée");
    await button("Interrompre Paco").click();
    await expect(input).toBeEnabled();
    expect(await ended()).toBe(false);
    await button("Couper le micro").click();
    await expect(input).toBeDisabled();
    await button("Rouvrir le micro").click();
    await shot("appel-mobile");
    const ask = async (text: string) => {
      await input.fill(text);
      await button("Envoyer la réplique").click();
      await expect(button("Interrompre Paco")).toBeVisible();
    };
    await ask(
      "Aujourd’hui, j’ai travaillé les giratoires. J’hésite à m’engager dans le giratoire.",
    );
    await button("Afficher la transcription").click();
    await shot("interruption");
    await button("Interrompre Paco").click();
    await ask("Non, je corrige. J’ai eu du mal avec les contrôles en sortie.");
    await page.setViewportSize({ width: 1280, height: 850 });
    await shot("appel-ordinateur");
    const other = await post({
      action: "start",
      key: randomUUID(),
      stationary: true,
      consent: true,
      target: { mode: "question" },
    });
    expect(other.status()).toBe(409);
    await button("Raccrocher").click();
    await expect.poll(ended).toBe(true);
    await expect(button("Relire mon bilan")).toBeVisible();
    expect((await lessons()).length).toBe(0);
    await button("Relire mon bilan").click();
    await expect(page.getByLabel("Ma difficulté")).toHaveValue(
      /contrôles en sortie/,
    );
    await page.getByLabel("Ma réussite").fill("Je prépare mieux mes sorties.");
    await shot("relecture");
    await button("Valider mon bilan").evaluate((b: HTMLButtonElement) => {
      b.click();
      b.click();
    });
    await expect.poll(async () => (await lessons()).length).toBe(1);
    expect((await lessons())[0].success).toBe("Je prépare mieux mes sorties.");
    const endState = await read();
    expect(endState.remaining).toBeLessThan(120);
    expect(endState.remaining).toBeGreaterThan(0);
    expect(attempts).toBe(1);
    await expect(page).toHaveURL(origin + "/app");
    await page.getByRole("link", { name: "Paco", exact: true }).click();
    await expect(
      page.getByRole("textbox", { name: "Message", exact: true }),
    ).toBeEditable();
    await page.evaluate(() => {
      (window as unknown as { voiceMeter: { deny: boolean } }).voiceMeter.deny =
        false;
    });
    await button("Infos de la conversation").click();
    await button("Appeler Paco").click();
    await prepare();
    await start.click();
    await expect(input).toBeEnabled();
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await expect.poll(ended).toBe(true);
    expect((await lessons()).length).toBe(1);
    expect((await post({ action: "revoke" })).ok()).toBeTruthy();
    expect((await read()).consent).toBe(false);
    expect(destinations).toEqual([]);
  } finally {
    if (server.exitCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await exited;
    }
    await db.auth.admin.deleteUser(user);
  }
});
