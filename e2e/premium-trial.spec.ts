import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { Client } from "pg";
import { admin } from "./helpers";
import { emptyData } from "../lib/model";

test("Essai Premium · sept jours sans achat, deux minutes à vie y compris après échéance", async ({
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
  const until = new Date(Date.parse(user.created_at) + 7 * day).toISOString();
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
        PACO_TRIAL_START: new Date(Date.now() - 10 * day).toISOString(),
        PACO_VOICE_MODE: "mock",
        PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
        PACO_VOICE_MAX_BASE_MICROS: "500",
        PACO_VOICE_MAX_SECOND_MICROS: "100",
        PACO_PUSH_MODE: "off",
        BILLING_ENABLED: "false",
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
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(
        page.getByText("7 jours de Premium offerts dès ton inscription."),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
    await page
      .getByRole("link", { name: "Essayer Premium gratuitement" })
      .click();
    await expect(page).toHaveURL(origin + "/inscription");
    await expect(page.locator("main")).toContainText(
      "Sans carte ni prélèvement",
    );
    await expect(page.locator("main")).toContainText(
      "2 minutes à vie, essai compris",
    );
    const login = await page.request.post(origin + "/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(login.ok()).toBe(true);
    await page.goto(origin + "/premium");
    await expect(page.locator("main time")).toHaveAttribute("datetime", until);
    await expect(
      page.getByRole("button", { name: /Choisir [136] mois à/ }),
    ).toHaveCount(0);
    await page.getByRole("link", { name: "Voir ma formule" }).click();
    const sub = page.locator("#mon-abonnement");
    await expect(
      sub.getByRole("heading", { name: "Essai Premium · 7 jours" }),
    ).toBeVisible();
    await expect(sub.locator("time")).toHaveAttribute("datetime", until);
    await expect(sub).toContainText("2 min 00 s restantes");
    await expect(sub).toContainText("entraînements personnalisés");
    await expect(sub.getByRole("button")).toHaveCount(0);
    expect(await balance()).toMatchObject({ plan: "free", remaining: 120 });
    // Only the disposable local account is aged. Its 31 used seconds must survive the transition.
    await sql.query(
      "insert into paco_voice.credits(student,tier,used) values($1,'free',31)",
      [user.id],
    );
    expect(await balance()).toMatchObject({ plan: "free", remaining: 89 });
    await sql.query(
      "update auth.users set created_at=now()-interval '8 days' where id=$1",
      [user.id],
    );
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      sub.getByRole("heading", { name: "Formule gratuite" }),
    ).toBeVisible();
    await expect(sub).toContainText("1 min 29 s restantes");
    await expect(sub.locator("time")).toHaveCount(0);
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
