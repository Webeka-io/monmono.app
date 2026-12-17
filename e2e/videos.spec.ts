import { test, expect } from "@playwright/test";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { randomUUID, createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { Client } from "pg";
import { admin } from "./helpers";
import { emptyData } from "../lib/model";
import { catalogue, collectionId } from "../lib/library/catalogue";
import { libraryFingerprint } from "../lib/library/release";
import { createStudioDatabase } from "../tests/studio-database";
import { testDossier, testMedia } from "../tests/video-fixture";

// No real asset or account. A test pattern with an embedded test flag stands in
// for each playback segment only in this test's isolated database.
test("Mes vidéos · question isolée, lecture mobile, reprise et retrait", async ({
  page,
}) => {
  test.setTimeout(150000);
  const api = admin();
  const url = "http://127.0.0.1:3219";
  const email = randomUUID() + "@example.test",
    password = randomUUID();
  const { data, error } = await api.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  const user = data.user.id;
  const dir = await mkdtemp(join(tmpdir(), "student-videos-"));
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
      PILOT_ENABLED: "true",
      PACO_STORAGE: "local",
      PACO_LOCAL_STORAGE_DIR: dir,
      PACO_APP_ENABLED: "true",
      PACO_PUBLISH_ENABLED: "false",
      PACO_TIKTOK_ENABLED: "false",
      PACO_EMAIL_ENABLED: "false",
      PACO_OPENAI_API_KEY: "",
      AI_GATEWAY_API_KEY: "",
      ELEVENLABS_API_KEY: "",
    };
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        ...(process.env.PACO_E2E_DEV === "true"
          ? ["dev", "--webpack"]
          : ["start"]),
        "--hostname",
        "127.0.0.1",
        "--port",
        "3219",
      ],
      { env, stdio: "ignore" },
    );
    try {
      const brief = catalogue[9],
        d = testDossier(brief),
        version = randomUUID(),
        author = randomUUID();
      if (d.format !== "defi") throw Error("Défi attendu");
      const media = testMedia(d, version);
      await mkdir(join(dir, "paco-exports", version), {
        mode: 0o700,
        recursive: true,
      });
      for (const clip of [media.question!, media.correction!]) {
        const filename = join(dir, "paco-exports", clip.path);
        execFileSync("ffmpeg", [
          "-nostdin",
          "-v",
          "error",
          "-f",
          "lavfi",
          "-i",
          "testsrc2=size=270x480:rate=30",
          "-f",
          "lavfi",
          "-i",
          "sine=frequency=760:sample_rate=48000",
          "-t",
          String(clip.durationMs / 1000),
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-c:a",
          "aac",
          "-ac",
          "2",
          "-metadata",
          "comment=PACO_TEST_ONLY",
          filename,
        ]);
        clip.sha256 = createHash("sha256")
          .update(await readFile(filename))
          .digest("hex");
      }
      const model = "gpt-6.3-astra";
      const student = emptyData();
      student.profile.ready = true;
      student.profile.gearbox = "auto";
      expect(
        (await api.from("profiles").insert({ user_id: user, data: student }))
          .error,
      ).toBeNull();
      expect(
        (await api.from("entitlements").upsert({ user_id: user, pilot: true }))
          .error,
      ).toBeNull();
      await db.query("insert into auth.users(id) values($1),($2)", [
        user,
        author,
      ]);
      await db.query(
        "insert into studio.studio_members(user_id,role) values($1,'admin')",
        [author],
      );
      async function allow(
        brief: (typeof catalogue)[number],
        version: string,
        media: ReturnType<typeof testMedia>,
        d: ReturnType<typeof testDossier>,
      ) {
        const hash = libraryFingerprint(d, media, model);
        await db.query(
          "insert into studio.paco_library_items(id,collection_id,brief,priority) values($1,$2,$3,1)",
          [brief.id, collectionId, brief],
        );
        await db.query(
          "insert into studio.paco_library_versions(id,episode_id,revision,dossier,model,media,test_only,fingerprint) values($1,$2,1,$3,$4,$5,false,$6)",
          [version, brief.id, d, model, media, hash],
        );
        const {
          rows: [review],
        } = await db.query(
          "insert into studio.paco_library_reviews(user_id,version_id,fingerprint,sources,scene,rights) values($1,$2,$3,true,true,true) returning id",
          [author, version, hash],
        );
        await db.query(
          "insert into studio.paco_library_decisions(user_id,version_id,decision,review_id) values($1,$2,'approve',$3)",
          [author, version, review.id],
        );
        await db.query(
          "update studio.paco_library_items set current_id=$1,published_id=$1,published_at=now(),state='approved' where id=$2",
          [version, brief.id],
        );
      }
      await allow(brief, version, media, d);
      for (const other of [
        catalogue[7],
        catalogue[8],
        catalogue[10],
        catalogue[11],
      ]) {
        const id = randomUUID(),
          dossier = testDossier(other);
        await allow(other, id, testMedia(dossier, id), dossier);
      }
      await db.query("update studio.paco_library set enabled=true");
      const src =
        url + "/api/videos?id=" + brief.id + "&version=" + version + "&part=";
      await expect
        .poll(
          () =>
            page.request
              .get(src + "question")
              .then((r) => r.status())
              .catch(() => 0),
          { timeout: 50000 },
        )
        .toBe(401);
      const session = await page.request.post(url + "/auth/session", {
        headers: { origin: url },
        data: { mode: "login", email, password, next: "/app/videos" },
      });
      expect(session.ok()).toBe(true);
      for (const part of ["correction", "master", "poster"])
        expect((await page.request.get(src + part)).status()).toBe(403);
      await page.goto(url + "/app/videos?theme=priorites");
      const theme = page.getByRole("combobox", { name: "Thème", exact: true });
      await expect(theme).toHaveValue("priorites");
      await expect(
        page.getByRole("heading", { name: "Priorités et intersections" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: /piéton se rapproche/ }),
      ).toHaveCount(0);
      await page
        .getByRole("combobox", { name: "Format" })
        .selectOption("examen");
      await expect(page).toHaveURL(/theme=priorites&format=examen/);
      await expect(
        page.getByText("Aucune vidéo disponible avec ces filtres."),
      ).toBeVisible();
      await page
        .getByRole("button", { name: "Voir toutes mes vidéos" })
        .click();
      await expect(page).toHaveURL(url + "/app/videos");
      for (const width of [320, 1366, 390]) {
        await page.setViewportSize({ width, height: 844 });
        await expect(
          page.getByRole("heading", { name: "Contrôles et angles morts" }),
        ).toBeVisible();
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth),
        ).toBeLessThanOrEqual(width);
        if (process.env.PACO_CAPTURE === "true" && width > 320)
          await page.screenshot({
            path: test.info().outputPath("videos-themes-" + width + ".png"),
            fullPage: true,
          });
      }
      await theme.selectOption("anticipation");
      await page.getByRole("button", { name: "À découvrir" }).click();
      await expect(page).toHaveURL(/theme=anticipation&suivi=nouveau/);
      const card = page.getByRole("link", { name: /piéton se rapproche/ });
      const target =
        "/app/videos?id=paco-app-10&theme=anticipation&suivi=nouveau";
      await expect(card).toHaveAttribute("href", target);
      await card.click();
      await expect(page).toHaveURL(url + target);
      await expect(
        page
          .locator("main")
          .getByRole("link", { name: "Mes vidéos", exact: true }),
      ).toHaveAttribute("href", "/app/videos?theme=anticipation&suivi=nouveau");
      const video = page.locator("video");
      await expect(video).toHaveAttribute("src", /part=question/);
      await video.evaluate(async (v: HTMLVideoElement) => {
        v.muted = true;
        await v.play();
      });
      await expect(page.getByText(/La scène attend ton choix/)).toBeVisible();
      await page.clock.install();
      await page.clock.fastForward(30000);
      await expect(page.getByText(d.feedback[0])).toHaveCount(0);
      expect((await page.request.get(src + "correction")).status()).toBe(403);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBe(390);
      const box = await video.boundingBox();
      const nav = await page
        .getByRole("navigation", { name: "Espace élève" })
        .boundingBox();
      expect(box!.y + box!.height).toBeLessThanOrEqual(nav!.y);
      if (process.env.PACO_CAPTURE === "true")
        await page.screenshot({
          path: test.info().outputPath("defi-mobile.png"),
          fullPage: true,
        });
      await page.getByRole("button", { name: d.choices[0] }).click();
      await expect(page.getByText(d.feedback[0])).toBeVisible();
      await expect(video).toHaveAttribute("src", /part=correction/);
      await video.evaluate(async (v: HTMLVideoElement) => {
        v.muted = true;
        await v.play();
        v.currentTime = 6;
        v.pause();
      });
      await expect
        .poll(
          async () =>
            (
              await db.query(
                "select position_ms from studio.paco_video_progress where user_id=$1",
                [user],
              )
            ).rows[0]?.position_ms,
        )
        .toBeGreaterThanOrEqual(5900);
      await page.setViewportSize({ width: 1366, height: 840 });
      await page.reload();
      await expect(video).toHaveAttribute("src", /part=correction/);
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
        .toBeGreaterThanOrEqual(5.9);
      if (process.env.PACO_CAPTURE === "true")
        await page.screenshot({
          path: test.info().outputPath("correction-ordinateur.png"),
          fullPage: true,
        });
      await page.getByRole("button", { name: "Retenir cet objectif" }).click();
      await expect(page.getByText("Objectif retenu")).toBeVisible();
      await db.query(
        "update studio.paco_library_items set published_id=null,published_at=null",
      );
      expect((await page.request.get(src + "correction")).status()).toBe(403);
    } finally {
      await db.end();
      if (server.exitCode === null) {
        const exited = once(server, "exit");
        server.kill("SIGTERM");
        await exited;
      }
    }
  } finally {
    await api.auth.admin.deleteUser(user);
    await rm(dir, { recursive: true, force: true });
    await cleanup();
  }
});
