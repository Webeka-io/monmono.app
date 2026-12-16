import { test, expect } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { Client } from "pg";
import { admin } from "./helpers";
import { createStudioDatabase } from "../tests/studio-database";

// A dedicated local Next process keeps test-only content away from the editor's
// database and worker. Auth is the local GoTrue instance, with one disposable user.
test("Studio Paco · accès, import privé, relecture, approbation et calendrier", async ({
  page,
}) => {
  test.setTimeout(155_000);
  const capture = async (name: string) => {
    if (process.env.PACO_CAPTURE !== "true") return;
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    await page.screenshot({
      path: test.info().outputPath(name + ".png"),
      fullPage: true,
      animations: "disabled",
    });
  };
  const api = admin();
  const email = randomUUID() + "@example.test";
  const password = "local-" + randomUUID();
  const { data, error } = await api.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const userId = data.user.id;
  const directory = await mkdtemp(join(tmpdir(), "studio-e2e-"));
  const url = "http://127.0.0.1:3218";
  let cleanup = async () => {};
  try {
    await createStudioDatabase({
      after: (fn) => {
        cleanup = fn;
      },
    });
    const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
    await db.connect();
    const env = {
      ...process.env,
      APP_URL: url,
      PACO_LOCAL_STORAGE_DIR: directory,
      PACO_STORAGE: "local",
      PACO_PUBLISH_ENABLED: "false",
      PACO_TIKTOK_ENABLED: "false",
      PACO_RENDER_OFFLINE: "true",
      PACO_MAKE_KEY: "",
      AI_GATEWAY_API_KEY: "",
      ZERNIO_API_KEY: "",
      ELEVENLABS_API_KEY: "",
    };
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        "3218",
      ],
      { env, stdio: "ignore" },
    );
    try {
      const get = async () => page.request.get(url + "/api/studio-paco");
      await expect
        .poll(async () =>
          get()
            .then((r) => r.status())
            .catch(() => 0),
        )
        .toBe(401);
      expect(server.exitCode).toBeNull();
      await page.goto(url + "/admin/studio-paco");
      await expect(page).toHaveURL(/connexion\?next=/);
      await page.getByLabel("Adresse e-mail").fill(email);
      await page.getByLabel("Mot de passe", { exact: true }).fill(password);
      await page
        .getByRole("button", { name: "Me connecter", exact: true })
        .click();
      await expect.poll(async () => (await get()).status()).toBe(403);
      await db.query("insert into auth.users(id) values($1)", [userId]);
      await db.query(
        "insert into studio.studio_members(user_id,role) values($1,'editor')",
        [userId],
      );
      const post = (data: unknown, origin = url) =>
        page.request.post(url + "/api/studio-paco", {
          headers: { origin, "x-studio-user": userId },
          data,
        });
      expect(
        (await post({ action: "member", role: "admin", userId })).status(),
      ).toBe(403);
      expect(
        (
          await post({ action: "plan", count: 7 }, "https://example.test")
        ).status(),
      ).toBe(403);
      await page.goto(url + "/admin/studio-paco", { waitUntil: "networkidle" });
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      await capture("mobile");
      await button("Préparer la semaine").click();
      await button("Préparer les sujets").click();
      await expect
        .poll(async () => (await (await get()).json()).episodes.length)
        .toBe(7);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390);
      await db.query(
        "update studio.studio_members set role='admin' where user_id=$1",
        [userId],
      );
      await page.setViewportSize({ width: 1366, height: 840 });
      await page.goto(url + "/admin", { waitUntil: "networkidle" });
      await page.getByRole("link", { name: /Studio Paco/ }).click();
      await expect(button("Importer un MP4")).toBeVisible();
      await page.waitForLoadState("networkidle");
      await capture("accueil");
      const file = join(directory, "Observer au loin.mp4");
      execFileSync("ffmpeg", [
        "-nostdin",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        "testsrc2=size=270x480:rate=30",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=720:sample_rate=48000",
        "-t",
        "3.4",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ac",
        "2",
        file,
      ]);
      const chooser = page.waitForEvent("filechooser");
      await button("Importer un MP4").click();
      await (await chooser).setFiles(file);
      await button("Importer la vidéo").click();
      await expect
        .poll(async () => (await (await get()).json()).jobs[0]?.state)
        .toBe("queued");
      execFileSync(
        process.execPath,
        ["node_modules/tsx/dist/cli.mjs", "worker/runner.ts", "--once"],
        { env, timeout: 60000 },
      );
      const check = await get();
      expect(check.headers()["cache-control"]).toContain("no-store");
      expect(await check.text()).not.toMatch(
        /token_hash|signature=|receipt_token|sb_secret_|paco-exports\//,
      );
      expect((await check.json()).jobs[0].state).toBe("done");
      const fill = (name: string, value: string) =>
        page.getByLabel(name, { exact: true }).fill(value);
      await fill("Question", "Où regardes-tu ?");
      await fill("Réponse", "Je regarde au loin.");
      await fill("Explication", "Alterner les distances aide à anticiper.");
      await fill("Plan de scène", "Voiture sur une voie dégagée et droite.");
      await capture("editeur");
      await button("Production").click();
      await page.getByLabel("Droits d’usage").selectOption("cleared");
      await button("Réseaux").click();
      for (const field of [
        "Légende Instagram",
        "Titre Facebook",
        "Description Facebook",
        "Titre YouTube",
        "Description YouTube",
      ])
        await fill(field, "Observer et anticiper");
      await page.getByLabel("Destinée aux enfants").selectOption("false");
      await page.getByLabel("Contenu synthétique").selectOption("true");
      await capture("legendes");
      await button("Enregistrer la version").click();
      await button("Ouvrir l’aperçu").click();
      await page.locator("video").evaluate(async (video: HTMLVideoElement) => {
        video.muted = true;
        await video.play();
      });
      await page.getByRole("checkbox", { name: /J’ai vérifié/ }).check();
      await capture("validation");
      await button("Confirmer ma relecture").click();
      await button("Valider cette version").click();
      await button("Planifier").click();
      await page.locator('dialog input[type="date"]').fill("2035-02-14");
      await button("Confirmer la date").click();
      await expect
        .poll(async () => (await (await get()).json()).slots[0]?.day)
        .toBe("2035-02-14");
      const json = await (await get()).json();
      expect(json.deliveries).toHaveLength(3);
      expect(json.settings.live).toBe(false);
      expect(json.settings.paused).toBe(true);
      expect(json.slots[0].scheduled_at).toBe("2035-02-14T17:00:00.000Z");
    } finally {
      await db.end();
      if (server.exitCode === null) {
        const exited = once(server, "exit");
        server.kill("SIGTERM");
        await exited;
      }
    }
  } finally {
    await api.auth.admin.deleteUser(userId);
    await rm(directory, { recursive: true, force: true });
    await cleanup();
  }
});
