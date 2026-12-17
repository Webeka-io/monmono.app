import { chromium, webkit, expect } from "@playwright/test";
import { admin } from "../e2e/helpers";
import { Client } from "pg";
import { randomUUID } from "node:crypto";
import { emptyData } from "../lib/model";
async function check(engine: typeof chromium) {
  const db = admin(),
    email = randomUUID() + "@example.test",
    password = randomUUID();
  const pg = new Client({
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    database: "postgres",
    password: process.env.LOCAL_DB_PASSWORD || "postgres",
  });
  await pg.connect();
  const {
    data: { user },
  } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (!user) throw Error("Compte local indisponible");
  const user_id = user.id;
  const browser = await engine.launch(
    engine === chromium ? { executablePath: "/usr/bin/chromium" } : {},
  );
  const page = await browser.newPage({
    baseURL:
      "http://127.0.0.1:" +
      (["3011", "3013", "3014", "3016", "3017"].includes(
        process.env.MM_LOCAL_PORT || "",
      )
        ? process.env.MM_LOCAL_PORT
        : "3000"),
    viewport: { width: 360, height: 740 },
  });
  page.setDefaultTimeout(45000);
  page.setDefaultNavigationTimeout(90000);
  const snap = async (name: string) => {
    if (process.env.PACO_PROOF_DIR)
      await page.screenshot({
        path:
          process.env.PACO_PROOF_DIR +
          "/" +
          engine.name() +
          "-" +
          name +
          ".png",
      });
  };
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true }).click({ timeout: 45000 });
  const video = page.locator('video[data-source*="interactif"]').first();
  page.on("response", (r) => {
    if (r.url().includes("interactif"))
      console.log(
        engine.name(),
        r.status(),
        r.url().split("&").slice(-2).join("&"),
      );
  });
  try {
    const data = emptyData();
    data.profile.ready = true;
    data.profile.gearbox = engine === chromium ? "auto" : "manual";
    await db.from("profiles").insert({ user_id, data });
    await db.from("entitlements").upsert({ user_id, pilot: true });
    await pg.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [user_id],
    );
    const origin =
      "http://127.0.0.1:" +
      (["3011", "3013", "3014", "3016", "3017"].includes(
        process.env.MM_LOCAL_PORT || "",
      )
        ? process.env.MM_LOCAL_PORT
        : "3000");
    const res = await page.request.post("/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(res.ok()).toBe(true);
    console.log(engine.name(), "session");
    await page.goto("/admin/studio-paco?lot=1");
    await page.getByText(/Exercices interactifs/).waitFor();
    console.log(engine.name(), "studio");
    await snap("studio");
    await page.goto("/app/entrainement/oral?serie=02");
    await button("Commencer");
    await video.waitFor({ timeout: 35000 });
    const url = (await video.getAttribute("data-source"))!;
    expect(
      (
        await page.request.get(
          url.replace("phase=question", "phase=correction"),
        )
      ).status(),
    ).toBe(404);
    expect(
      (
        await page.request.get(url, { headers: { range: "bytes=0-63" } })
      ).status(),
    ).toBe(206);
    expect(
      (await page.request.get(url.replace("ext=mp4", "ext=vtt"))).status(),
    ).toBe(200);
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), {
        timeout: 45000,
      })
      .toBeGreaterThan(0);
    if (await video.evaluate((v: HTMLVideoElement) => v.videoWidth === 768)) {
      await button("Écouter Paco");
      await expect
        .poll(() =>
          video.evaluate(
            (v: HTMLVideoElement) => !v.muted && !v.paused && v.currentTime > 0,
          ),
        )
        .toBeTruthy();
      await button("Couper le son");
      console.log(engine.name(), "audio OK");
    }
    await video.evaluate((v: HTMLVideoElement) => {
      v.currentTime = v.duration - 0.25;
      return v.play();
    });
    await page.getByLabel("Bouchon 3").waitFor({ timeout: 45000 });
    await snap("serie02");
    await button("Bouchon 3");
    await page.getByText(/Oui, le bouchon/).waitFor({ timeout: 45000 });
    await button("Je sais le montrer");
    await button("Question suivante");
    await page.getByLabel("Ma réponse").waitFor();
    await page.reload();
    await page.getByLabel("Ma réponse").fill("Pour pas que ça gèle");
    await button("Me corriger sans IA");
    await page.getByText(/Oui, la formule/).waitFor({ timeout: 45000 });
    await button("J’ai retrouvé l’essentiel");
    await button("Question suivante");
    await button("Je ne sais pas");
    await expect
      .poll(
        () =>
          video.evaluate(
            (v: HTMLVideoElement) =>
              v.readyState >= 2 &&
              v.dataset.source?.includes("phase=correction"),
          ),
        { timeout: 45000 },
      )
      .toBeTruthy();
    await button("Voir mon bilan");
    await page.getByText("Choisir un nouvel entraînement").waitFor();
    console.log(engine.name(), "série 02 terminée");
    await page.goto("/app/entrainement/manoeuvres?fiche=creneau");
    await video.waitFor();
    await page.getByLabel("Écrire", { exact: true }).fill("Je regarde");
    await button("Valider");
    await page.getByText(/Tu observes/).waitFor();
    await button("Comparer ma réponse");
    await video.waitFor();
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), {
        timeout: 45000,
      })
      .toBeGreaterThan(1);
    await video.evaluate((v: HTMLVideoElement) => {
      v.pause();
      v.currentTime = v.duration * 0.82;
    });
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => !v.seeking))
      .toBeTruthy();
    await snap("creneau");
    for (let i = 1; i <= 4; i++) {
      await page.goto("/app/entrainement/programme/C" + i + ".1");
      await video.waitFor({ timeout: 45000 });
      await video.evaluate((v: HTMLVideoElement) => {
        v.muted = true;
        void v.play().catch(() => undefined);
      });
      await expect
        .poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState), {
          timeout: 45000,
        })
        .toBeGreaterThan(1);
      if (i === 1) await snap("competence");
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
    await pg.query("delete from studio.studio_members where user_id=$1", [
      user_id,
    ]);
    expect(
      (
        await page.request.get((await video.getAttribute("data-source"))!)
      ).status(),
    ).toBe(404);
    console.log(engine.name(), "OK");
  } catch (e) {
    console.error(e);
    await snap("erreur").catch(() => {});
    throw e;
  } finally {
    await browser.close();
    await pg.end();
    await db.auth.admin.deleteUser(user_id);
  }
}
async function run() {
  for (const engine of [chromium, webkit])
    try {
      await check(engine);
    } catch (e) {
      console.error(e);
      process.exitCode = 1;
    }
}
void run();
