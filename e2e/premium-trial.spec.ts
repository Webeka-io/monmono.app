import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { Client } from "pg";
import { admin, expectStudentPlan } from "./helpers";
import { emptyData } from "../lib/model";

test("Freemium · droits gratuits dès l’inscription malgré l’ancien drapeau d’essai", async ({
  page,
}) => {
  const db = admin(); // Refuses everything except the local Supabase cluster.
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user = account.data.user;
  const day = 86400000;
  const origin = "http://127.0.0.1:3228";
  const server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3228",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        APP_URL: origin,
        // A stale deployment setting used to grant this new account seven days.
        PACO_TRIAL_START: new Date(Date.now() - 10 * day).toISOString(),
        PILOT_ENABLED: "false",
        PACO_VOICE_MODE: "mock",
        PACO_REPLY_MOCK: "true",
        PACO_AI_MODE: "off",
        PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
        PACO_VOICE_MAX_BASE_MICROS: "500",
        PACO_VOICE_MAX_SECOND_MICROS: "100",
        PACO_PUSH_MODE: "off",
        BILLING_ENABLED: "false",
        BILLING_SALES_ENABLED: "false",
        META_PIXEL_ENABLED: "false",
        META_CAPI_ENABLED: "false",
        PACO_APP_ENABLED: "false",
        PACO_PUBLISH_ENABLED: "false",
        PACO_COACH_PROVIDER: "",
        AI_GATEWAY_API_KEY: "",
        OPENAI_API_KEY: "",
      },
    },
  );
  const sql = new Client({
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
    database: "postgres",
  });
  const headers = { origin, "x-student": user.id };
  // The independent, one-use dictation allowance can still be called an essai.
  const noTrial = () =>
    expect(page.locator("main")).not.toContainText(
      /(?:7|sept)\s+jours (?:de Premium|offerts|gratuits)|essai Premium|essayer Premium gratuitement|ton essai se termine|fin de l[’']essai|essai compris/i,
    );
  const balance = async () => {
    const response = await page.request.post(origin + "/api/voice/session", {
      headers,
      data: { action: "read" },
    });
    expect(response.ok()).toBe(true);
    return response.json();
  };
  try {
    const profile = emptyData();
    Object.assign(profile.profile, {
      name: "Élève",
      gearbox: "auto",
      ready: true,
      ai: true,
      stage: "learning",
    });
    expect(
      (await db.from("profiles").insert({ user_id: user.id, data: profile }))
        .error,
    ).toBeNull();
    await sql.connect();
    await expect
      .poll(
        () =>
          page.request
            .get(origin + "/premium")
            .then((r) => r.status())
            .catch(() => 0),
        { timeout: 30000 },
      )
      .toBe(200);
    await page.goto(origin + "/premium");
    const signup = page.getByRole("link", { name: "Créer mon compte gratuit" });
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(signup).toBeVisible();
      await noTrial();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await signup.click();
    await expect(page).toHaveURL(origin + "/inscription");
    await expect(
      page.getByRole("button", { name: "Créer mon compte" }),
    ).toBeVisible();
    await expect(page.locator("main")).toContainText("sans limite de durée");
    await noTrial();
    const login = await page.request.post(origin + "/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(login.ok()).toBe(true);
    await expectStudentPlan(page, origin, user.id, "free");
    await page.goto(origin + "/premium");
    await expect(
      page.getByRole("link", { name: "Continuer gratuitement" }),
    ).toHaveAttribute("href", /^\/app(?:\/|$)/);
    await expect(
      page.getByRole("row", { name: /Vocaux de Paco dans le fil/ }),
    ).toContainText(/5 vocaux et 1\s000 caractères à vie par compte/);
    await noTrial();
    await expect(
      page.getByRole("button", { name: /Choisir [136] mois à/ }),
    ).toHaveCount(0);
    await page.goto(origin + "/app/parametres#mon-abonnement");
    const sub = page.locator("#mon-abonnement");
    await expect(
      sub.getByRole("heading", { name: "Formule gratuite" }),
    ).toBeVisible();
    await expect(sub).toContainText("sans limite de durée");
    await expect(sub).toContainText("2 min 00 s restantes");
    const replies = sub
      .locator(".paco-usage > div")
      .filter({ hasText: "Vocaux du fil" });
    await expect(replies).toContainText("5 sur 5");
    await expect(replies).toContainText(/1\s000 sur 1\s000/);
    await expect(replies).toContainText("À vie sur ce compte");
    await noTrial();
    expect(await balance()).toMatchObject({ plan: "free", remaining: 120 });
    // Crossing the former seven-day boundary must not reset either balance.
    await sql.query(
      "insert into paco_voice.credits(student,tier,used) values($1,'free',31)",
      [user.id],
    );
    expect(await balance()).toMatchObject({ plan: "free", remaining: 89 });
    await sql.query(
      "update auth.users set created_at=now()-interval '8 days' where id=$1",
      [user.id],
    );
    await page.reload();
    await expect(
      sub.getByRole("heading", { name: "Formule gratuite" }),
    ).toBeVisible();
    await expect(sub).toContainText("1 min 29 s restantes");
    await noTrial();
    await expectStudentPlan(page, origin, user.id, "free");
    expect(await balance()).toMatchObject({ plan: "free", remaining: 89 });
  } finally {
    await sql.end();
    if (server.exitCode === null && server.signalCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await exited;
    }
    await db.auth.admin.deleteUser(user.id);
  }
});
