import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import Stripe from "stripe";
import { Client } from "pg";
import { admin } from "./helpers";
import { emptyData, today } from "../lib/model";
import { emptyLesson } from "../lib/coach";
import { simulateStripe } from "./stripe-provider";

test("Premium · de la découverte épuisée au paiement simulé sans retour, puis résiliation et échéance", async ({
  page,
}) => {
  test.setTimeout(135000);
  const db = admin(),
    origin = "http://127.0.0.1:3226",
    email = randomUUID() + "@example.test",
    password = randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user = account.data.user.id;
  const stripe = await simulateStripe(user, origin);
  const key = "sk_test_MonMonoSimulation",
    secret = "whsec_" + randomUUID().replaceAll("-", "");
  const server = spawn(
    process.execPath,
    [
      "--import",
      "./e2e/stripe.mock.mjs",
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      "3226",
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        APP_URL: origin,
        PACO_VOICE_MODE: "mock",
        PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
        PACO_VOICE_MAX_BASE_MICROS: "500",
        PACO_VOICE_MAX_SECOND_MICROS: "100",
        PACO_VOICE_DAILY_BUDGET_CENTS: "10000",
        PACO_PUSH_MODE: "off",
        BILLING_ENABLED: "true",
        BILLING_MODE: "test",
        BILLING_SALES_ENABLED: "true",
        STRIPE_SECRET_KEY: key,
        STRIPE_WEBHOOK_SECRET: secret,
        STRIPE_PRICE_ID: "price_test",
        STRIPE_PRODUCT_ID: "prod_test",
        PACO_APP_ENABLED: "false",
        PACO_PUBLISH_ENABLED: "false",
        META_PIXEL_ENABLED: "false",
        META_CAPI_ENABLED: "false",
        BILLING_EMAIL_ENABLED: "false",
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
  const shot = async (name: string) => {
    if (process.env.PACO_CAPTURE === "true")
      await page.screenshot({
        path: test.info().outputPath(name + ".png"),
        animations: "disabled",
        caret: "hide",
        fullPage: true,
      });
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
    const lesson = emptyLesson(randomUUID(), today());
    profile.lessons = [
      {
        ...lesson,
        work: "Une leçon",
        skill: "giratoires",
        goal: "Regarder avant la sortie.",
      },
    ];
    profile.draft = {
      lesson: emptyLesson(randomUUID(), today()),
      step: "story",
      story: "Mon prochain bilan",
      clarification: "",
      prompt: "",
    };
    expect(
      (await db.from("profiles").insert({ user_id: user, data: profile }))
        .error,
    ).toBeNull();
    await sql.connect();
    await sql.query(
      "insert into paco_voice.credits(student,tier,used) values($1,'free',120)",
      [user],
    );
    const headers = { origin, "x-student": user };
    const balance = async () =>
      await (
        await page.request.post(origin + "/api/voice/session", {
          headers,
          data: { action: "read" },
        })
      ).json();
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
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.route("https://checkout.stripe.com/**", (r) =>
      r.fulfill({
        contentType: "text/html",
        body: "<meta charset=utf-8><title>Simulation</title><p>Simulation locale de la redirection Checkout. Aucun paiement.</p>",
      }),
    );
    await page.goto(origin + "/premium");
    for (const width of [320, 390, 768, 1280, 1440]) {
      await page.setViewportSize({ width, height: 880 });
      await expect(
        page.getByRole("button", { name: /Passer à Premium/ }),
      ).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
      await shot("premium-" + width);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: /Passer à Premium/ }).click();
    await expect(page).toHaveURL(/connexion\?next=/);
    await page.getByLabel("Adresse e-mail").fill(email);
    await page.getByLabel("Mot de passe", { exact: true }).fill(password);
    await click("Me connecter");
    await expect(page).toHaveURL(origin + "/premium");
    expect(await balance()).toMatchObject({
      plan: "free",
      remaining: 0,
      offer: true,
    });
    await page.goto(origin + "/app/progression");
    await page
      .getByRole("button", { name: /Voir mon historique complet/ })
      .click();
    await shot("premium-invitation");
    await click("Découvrir le suivi Premium");
    await expect(page).toHaveURL(origin + "/premium");
    await page.getByRole("button", { name: /Passer à Premium/ }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await shot("premium-recapitulatif-test");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: /Passer à Premium/ }).click();
    expect(stripe.sessions()).toBe(0);
    await page.route(origin + "/api/billing/checkout", async (route) => {
      const res = await route.fetch({ maxRedirects: 0 });
      expect(res.status()).toBe(303);
      expect(res.headers().location).toBe("https://checkout.stripe.com/test");
      await route.fulfill({
        status: 200,
        contentType: "text/html",
        body: "<meta charset=utf-8><title>Redirection simulée</title><p>Simulation locale de la redirection Checkout. Aucun paiement.</p>",
      });
    });
    await click("Continuer vers Stripe");
    await expect(page).toHaveTitle("Redirection simulée");
    const pay = () =>
      page.request.post(origin + "/api/billing/checkout", {
        headers,
        form: { student: user, confirm: "999-monthly" },
        maxRedirects: 0,
      });
    await Promise.all([pay(), pay()]);
    expect(stripe.customers()).toBe(1);
    expect(stripe.sessions()).toBe(1);
    await page.goto(origin + "/premium?billing=cancelled");
    await expect(
      page.getByRole("link", { name: "Reprendre mon activité" }),
    ).toHaveAttribute("href", "/app/progression");
    await page.goto(origin + "/premium?billing=returned");
    expect(await balance()).toMatchObject({ plan: "free", remaining: 0 });
    await page.goto("about:blank");
    const notify = async (type: string) => {
      const object = type === "invoice.paid" ? "invoice" : "subscription";
      const payload = JSON.stringify({
        id: "evt_" + randomUUID().replaceAll("-", ""),
        type,
        api_version: Stripe.API_VERSION,
        livemode: false,
        data: {
          object: { object, livemode: false, customer: stripe.customer },
        },
      });
      const signature = new Stripe(key).webhooks.generateTestHeaderString({
        payload,
        secret,
      });
      const deliver = () =>
        page.request.post(origin + "/api/billing/webhook", {
          data: payload,
          headers: {
            "stripe-signature": signature,
            "content-type": "application/json",
          },
        });
      expect((await deliver()).status()).toBe(204);
      expect((await deliver()).status()).toBe(204);
    };
    stripe.activate();
    await notify("invoice.paid");
    expect(await balance()).toMatchObject({ plan: "premium", remaining: 1200 });
    await page.goto(origin + "/premium?billing=returned");
    await expect(
      page.getByRole("heading", { name: "Bienvenue dans Premium !" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Reprendre mon activité" }).click();
    await expect(page).toHaveURL(origin + "/app/progression");
    await page.goto(origin + "/app/parametres#mon-abonnement");
    const sub = page.locator("#mon-abonnement");
    await expect(
      sub.getByText("Renouvellement automatique actif"),
    ).toBeVisible();
    await click("Résilier mon abonnement");
    await click("Garder mon abonnement");
    await expect(
      sub.getByText("Renouvellement automatique actif"),
    ).toBeVisible();
    const cancel = async () => {
      await click("Résilier mon abonnement");
      await click("Confirmer la résiliation");
      await expect(
        sub.getByText("Renouvellement désactivé", { exact: true }),
      ).toBeVisible();
      await expect(sub.getByText(/Prochain prélèvement/)).toHaveCount(0);
      expect(
        (await page.request.get(origin + "/api/billing/receipt")).status(),
      ).toBe(200);
    };
    await cancel();
    await click("Réactiver le renouvellement");
    await click("Confirmer la réactivation");
    await expect(
      sub.getByText("Renouvellement automatique actif"),
    ).toBeVisible();
    await cancel();
    expect(await balance()).toMatchObject({ plan: "premium", remaining: 1200 });
    stripe.expire();
    await notify("customer.subscription.deleted");
    expect(await balance()).toMatchObject({ plan: "free", remaining: 0 });
    expect(stripe.sessions()).toBe(1);
    expect(
      (await db.from("profiles").select("data").eq("user_id", user).single())
        .data?.data,
    ).toEqual(profile);
  } finally {
    await sql.end();
    stripe.close();
    if (server.exitCode === null) {
      const exited = once(server, "exit");
      server.kill("SIGTERM");
      await exited;
    }
    await db.auth.admin.deleteUser(user);
  }
});
