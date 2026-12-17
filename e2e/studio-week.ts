import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import type { Client } from "pg";
import { manifestHash } from "../lib/studio/kit";
import { fingerprint } from "../lib/studio/fingerprint";
import { simulatedScripts } from "../worker/simulate-scripts";

// The browser really plays each synthetic, marked MP4. Only this disposable
// database treats the test renderer as the provider. No real kit or account.
export async function reviewWeek(
  db: Client,
  directory: string,
  page: Page,
  capture: (name: string) => Promise<void>,
) {
  const local = new URL(process.env.PACO_DATABASE_URL!);
  expect(local.host).toBe("127.0.0.1:54322");
  expect(local.pathname).toMatch(/^\/test_[a-f0-9]{32}$/);
  const monday = "2032-12-27";
  await db.query("insert into studio.paco_weeks(monday) values($1)", [monday]);
  const scripts = simulatedScripts(new Date().toISOString().slice(0, 10));
  for (const [index, { content, rubric }] of scripts.slice(0, 7).entries()) {
    const episode = randomUUID(),
      versionId = randomUUID(),
      asset = randomUUID(),
      jobId = randomUUID();
    const path = versionId + "/" + asset + ".mp4";
    const file = join(directory, "paco-exports", path);
    await mkdir(join(directory, "paco-exports", versionId), {
      recursive: true,
      mode: 0o700,
    });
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
      "sine=frequency=760:sample_rate=48000",
      "-t",
      "3.2",
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-c:a",
      "aac",
      "-ac",
      "2",
      "-metadata",
      "comment=PACO_TEST_ONLY " + asset,
      file,
    ]);
    content.visuals = content.scene;
    const sha256 = createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
    const technical = {
      ok: true,
      versionId,
      jobId,
      sha256,
      kit: manifestHash,
      fingerprint: fingerprint(content),
    };
    await db.query(
      "insert into studio.paco_episodes(id,rubric) values ($1,$2)",
      [episode, rubric],
    );
    await db.query(
      "insert into studio.paco_versions(id,episode_id,revision,content,fingerprint) values($1,$2,1,$3,$4)",
      [versionId, episode, content, technical.fingerprint],
    );
    await db.query(
      "update studio.paco_episodes set current_version_id=$1 where id=$2",
      [versionId, episode],
    );
    await db.query(
      "insert into studio.paco_assets(id,version_id,path,kind,sha256,duration_ms,technical,verified,test_only) values ($1,$2,$3,'export',$4,3200,$5,true,false)",
      [asset, versionId, path, sha256, technical],
    );
    await db.query(
      "insert into studio.paco_render_jobs(id,version_id,kind,dedup_key,state,progress,output_id) values($1,$2,'render',$3,'done',100,$4)",
      [jobId, versionId, sha256, asset],
    );
    await db.query(
      "insert into studio.paco_proposals(monday,day,rubric,episode_id,version_id,asset_id,job_id,state,model) values($1,$1::date+$2::int,$3,$4,$5,$6,$7,'ready','fixture/test')",
      [monday, index, rubric, episode, versionId, asset, jobId],
    );
  }
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.goto(
    new URL("/admin/studio-paco?semaine=" + monday, page.url()).href,
    { waitUntil: "networkidle" },
  );
  await expect(
    page.getByRole("heading", { name: "7 vidéos à vérifier" }),
  ).toBeVisible();
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
    await capture("semaine-" + width);
  }
  await button("Commencer la relecture").click();
  for (let i = 0; i < 5; i++) {
    await expect(
      page.getByRole("heading", {
        name: scripts[i].content.topic,
        exact: true,
      }),
    ).toBeVisible();
    await expect(button("Confirmer ma relecture")).toBeDisabled();
    if (i === 1) await page.setViewportSize({ width: 390, height: 844 });
    const video = page.locator("video");
    if (i === 0) {
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState))
        .toBeGreaterThan(0);
      await video.evaluate(async (v: HTMLVideoElement) => {
        v.currentTime = 2;
        await new Promise((resolve) =>
          v.addEventListener("seeked", resolve, { once: true }),
        );
        await v.play();
      });
      await expect(page.getByText(/Lis toute la vidéo/)).toBeVisible();
      await expect(button("Confirmer ma relecture")).toBeDisabled();
      await page
        .locator("aside summary")
        .filter({ hasText: "Options de lecture" })
        .click();
      await button("Renouveler le lien").click();
    }
    await video.evaluate(async (v: HTMLVideoElement) => {
      await v.play();
    });
    await expect(page.getByText("Visionnage intégral")).toBeVisible();
    if (i < 2) await capture("relecture-" + i);
    for (const box of await page
      .locator("fieldset")
      .getByRole("checkbox")
      .all())
      await box.check();
    await button("Confirmer ma relecture").click();
    await expect(button("Valider et programmer")).toBeEnabled();
    if (i < 4) await button("Relire la vidéo suivante").click();
  }
  await button("Les sept jours").click();
  expect(
    (
      await db.query(
        "select from studio.paco_slots where day between $1 and $1::date+6",
        [monday],
      )
    ).rowCount,
  ).toBe(0);
  await button("Sélectionner les épisodes relus").click();
  await button("Valider et programmer la sélection (5)").click();
  const dialog = page.getByRole("dialog");
  for (const text of ["Instagram Reels", "Facebook Reels", "YouTube Shorts"])
    await expect(dialog).toContainText(text);
  await capture("programmation");
  await button("Confirmer la programmation").click();
  await expect(dialog.getByText("Planifié, diffusion suspendue")).toHaveCount(
    5,
  );
  await button("Revenir à ma semaine").click();
  await expect(page.getByText("Planifié, diffusion suspendue")).toHaveCount(5);
  await button("Vérifier · " + scripts[5].content.topic).click();
  await button("Demander une modification").click();
  await page
    .getByLabel("Consigne de modification")
    .fill("Précise la relance de Paco.");
  await button("Transmettre ma consigne").click();
  await expect(
    page.getByText("Correction demandée", { exact: true }),
  ).toBeVisible();
  await button("Vérifier · " + scripts[6].content.topic).click();
  await button("Refuser et remplacer").click();
  await button("Confirmer le refus").click();
  await expect(page.getByText("En attente", { exact: true })).toBeVisible();
  expect(
    (
      await db.query(
        "select from studio.paco_slots where day between $1 and $1::date+6",
        [monday],
      )
    ).rowCount,
  ).toBe(5);
  await capture("decisions");
}
