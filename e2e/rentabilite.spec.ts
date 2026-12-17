import { test, expect } from "@playwright/test";
import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { prepareJournal } from "../tests/rentabilite-db";
import { once } from "node:events";
import { Client } from "pg";
import { parisDay } from "../lib/profit/calendar";
import { admin } from "./helpers";
import { createStudioDatabase } from "../tests/studio-database";
import { demo } from "../tests/rentabilite-fixture";
import { marketingHeader } from "../lib/profit/journal";

test("Rentabilité · accès admin, import privé et affichage mobile sans données réelles", async ({
  page,
}) => {
  test.setTimeout(180000);
  const api = admin();
  const email = randomUUID() + "@example.test",
    password = "test-" + randomUUID();
  const account = await api.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user = account.data.user.id;
  const port = process.env.PACO_CAPTURE === "true" ? "3248" : "3238";
  const origin = "http://127.0.0.1:" + port;
  const url = origin + "/api/admin/rentabilite";
  let cleanup = async () => {};
  try {
    await createStudioDatabase({
      after: (fn) => {
        cleanup = fn;
      },
    });
    const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
    await db.connect();
    const server = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "start",
        "--hostname",
        "127.0.0.1",
        "--port",
        port,
      ],
      {
        stdio: "ignore",
        env: {
          ...process.env,
          APP_URL: origin,
          STRIPE_ACCOUNT_ID: "",
          STRIPE_SECRET_KEY: "",
          BILLING_ENABLED: "false",
          BILLING_SALES_ENABLED: "false",
          META_PIXEL_ENABLED: "false",
          META_CAPI_ENABLED: "false",
          PACO_PUBLISH_ENABLED: "false",
          PACO_PUSH_MODE: "off",
          PACO_APP_ENABLED: "false",
          PACO_OPENAI_API_KEY: "",
          AI_GATEWAY_API_KEY: "",
          ELEVENLABS_API_KEY: "",
          OPENAI_API_KEY: "",
        },
      },
    );
    try {
      await prepareJournal(db);
      await expect
        .poll(
          () =>
            page.request
              .get(url)
              .then((r) => r.status())
              .catch(() => 0),
          { timeout: 30000 },
        )
        .toBe(401);
      expect(server.exitCode).toBeNull();
      const protectedViews = ["", "?format=csv", "?detail=MM-0000000000000000"];
      async function expectBlocked(status: number, id = user, source = origin) {
        for (const suffix of protectedViews) {
          const result = await page.request.get(url + "/ia" + suffix, {
            headers: { "x-studio-user": id, origin: source },
          });
          expect(result.status()).toBe(status);
          expect(result.headers()["cache-control"]).toContain("no-store");
        }
      }
      await expectBlocked(401);
      await page.goto(origin + "/admin/rentabilite");
      await expect(page).toHaveURL(/connexion\?next=/);
      const login = await page.request.post(origin + "/auth/session", {
        headers: { origin },
        data: { mode: "login", email, password, next: "/app" },
      });
      expect(login.ok()).toBe(true);
      const post = (source = origin, id = user) =>
        page.request.post(url, {
          headers: { origin: source, "x-studio-user": id },
          data: {
            kind: "import",
            csv: marketingHeader + "\n2026-12-01;meta;PUB-1;EUR;HT;10;",
          },
        });
      const day = parisDay(new Date());
      const usage = () =>
        page.request.post(origin + "/api/admin/paco-control", {
          headers: { origin, "x-studio-user": user },
          data: { action: "usage", dates: { from: day, to: day } },
        });
      expect((await usage()).status()).toBe(403);
      const controls = () =>
        page.request.post(origin + "/api/admin/paco-control", {
          headers: { origin, "x-studio-user": user },
          data: { action: "dashboard" },
        });
      expect((await controls()).status()).toBe(403);
      await expectBlocked(403);
      expect((await page.request.get(url)).status()).toBe(403);
      expect((await page.request.get(url + "?format=csv")).status()).toBe(403);
      expect((await post()).status()).toBe(403);
      await db.query("insert into auth.users(id) values($1)", [user]);
      await db.query(
        "insert into studio.studio_members(user_id,role) values($1,'editor')",
        [user],
      );
      expect((await page.request.get(url + "?format=csv")).status()).toBe(403);
      expect((await post()).status()).toBe(403);
      expect((await controls()).status()).toBe(403);
      await expectBlocked(403);
      await page.goto(origin + "/admin");
      await expect(page.getByRole("link", { name: /Rentabilité/ })).toHaveCount(
        0,
      );
      await page.goto(origin + "/admin/rentabilite");
      await expect(
        page.getByRole("heading", { name: "Rentabilité" }),
      ).toHaveCount(0);
      await db.query(
        "update studio.studio_members set role='admin' where user_id=$1",
        [user],
      );
      await expectBlocked(403, randomUUID());
      await expectBlocked(403, user, "https://example.test");
      expect((await page.request.get(url + "/ia")).status()).toBe(403);
      expect((await post("https://example.test")).status()).toBe(403);
      expect((await post(origin, randomUUID())).status()).toBe(403);
      expect((await post()).status()).toBe(200);
      expect(await (await post()).json()).toEqual({ inserted: 0 });
      // PostgREST executes paco_gateway_action in the default local database,
      // whereas Studio authorization above used a disposable database.
      const headers = { origin, "x-studio-user": user };
      const ia = (suffix = "") =>
        page.request.get(url + "/ia" + suffix, { headers });
      expect((await ia()).status()).toBe(503);
      expect((await ia("?format=csv")).status()).toBe(503);
      const ledger = new Client({
        host: "127.0.0.1",
        port: 54322,
        user: "postgres",
        database: "postgres",
        password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
      });
      await ledger.connect();
      try {
        const grant = await ledger.query(
          "insert into studio.studio_members(user_id,role) select id,'admin' from auth.users where id=$1 and email=$2",
          [user, email],
        );
        expect(grant.rowCount).toBe(1);
        try {
          const real = await page.request.get(url);
          expect(real.status()).toBe(200);
          expect(real.headers()["cache-control"]).toContain("no-store");
          expect(real.headers()["x-robots-tag"]).toContain("noindex");
          const payload = await real.json();
          expect(payload.journal).toHaveLength(1);
          expect(payload.failures).toEqual([]);
          const csv = await page.request.get(url + "?format=csv&span=week");
          expect(csv.status()).toBe(200);
          expect(csv.headers()["content-disposition"]).toContain(
            "monmono-test-",
          );
          expect(csv.headers()["cache-control"]).toContain("no-store");
          expect(await csv.text()).not.toContain(user);
          expect((await page.request.get(url + "?mode=live")).status()).toBe(
            400,
          );

          const turn = randomUUID();
          await ledger.query(
            `insert into public.paco_reply_decisions
              (user_id,practice_day,turn_id,tier,offered,listened_at,completed_at,outcome,characters,replays)
             values ($1,$2,$3,'free',true,now(),now(),'success',157,1)`,
            [user, day, turn],
          );
          await ledger.query(
            "insert into public.paco_reply_replays(user_id,turn_id) values ($1,$2)",
            [user, turn],
          );
          const response = await usage();
          expect(response.status()).toBe(200);
          expect(response.headers()["cache-control"]).toContain("no-store");
          const totals = await response.json();
          const hash = (value: string) =>
            createHash("sha256").update(value).digest("hex");
          const actor = hash("monmono:finance:v1:" + user);
          const pseudonym =
            "MM-" +
            hash("monmono:profit:learner:v1:test:" + actor)
              .slice(0, 16)
              .toUpperCase();
          expect(totals.students).toContainEqual(
            expect.objectContaining({
              account: pseudonym,
              offered: 1,
              listened: 1,
              success: 1,
              replays: 1,
              fallback: 0,
              characters: 157,
            }),
          );
          for (const secret of [user, actor, turn])
            expect(JSON.stringify(totals)).not.toContain(secret);
          await page.goto(origin + "/admin/rentabilite");
          await page
            .getByRole("navigation", { name: "Vues du tableau" })
            .getByRole("button", { name: "IA par élève", exact: true })
            .click();
          await page
            .getByText("Vocaux du fil par élève", { exact: true })
            .click();
          await page
            .getByRole("searchbox", {
              name: "Rechercher une référence dans les vocaux",
            })
            .fill(pseudonym);
          const card = page.getByRole("article").filter({ hasText: pseudonym });
          await expect(card).toContainText("Caractères connus 157");
          await expect(card).toContainText("Réécoutes servies 1");

          const learners = await ia("?span=week");
          expect(learners.status()).toBe(200);
          expect(learners.headers()["cache-control"]).toContain("no-store");
          expect(learners.headers()["x-robots-tag"]).toContain("noindex");
          const report = await learners.json();
          expect(report).toMatchObject({ mode: "test", page: 1, pageSize: 25 });
          expect(report.rows.length).toBeLessThanOrEqual(25);
          expect(JSON.stringify(report)).not.toContain(user);
          if (report.rows.length) {
            const reference = report.rows[0].reference;
            expect(reference).toMatch(/^MM-[0-9A-F]{16}$/);
            const detail = await ia("?span=week&detail=" + reference);
            expect(detail.status()).toBe(200);
            expect(detail.headers()["cache-control"]).toContain("no-store");
            expect((await detail.json()).row.reference).toBe(reference);
          }
          const filtered = await ia("?format=csv&span=week");
          expect(filtered.status()).toBe(200);
          expect(filtered.headers()["content-disposition"]).toContain(
            "monmono-ia-test-",
          );
          expect(filtered.headers()["content-type"]).toContain("text/csv");
          expect(filtered.headers()["cache-control"]).toContain("no-store");
          const content = await filtered.text();
          expect(content).toContain("Référence");
          expect(content).toContain("Marge EUR");
          expect(content).not.toContain(user);
          expect((await ia("?mode=live")).status()).toBe(400);
        } finally {
          await ledger.query(
            "delete from studio.studio_members where user_id=$1 and role='admin'",
            [user],
          );
        }
      } finally {
        await ledger.end();
      }
      await page.goto(origin + "/admin");
      await expect(
        page.getByRole("link", { name: /Rentabilité/ }),
      ).toBeVisible();
      // Only inject fictitious totals into the browser after the real security checks.
      await page.route("**/api/admin/paco-control", (route) =>
        route.fulfill({
          json: {
            mode: "test",
            caps: {
              global: 80000000,
              text: 20000000,
              audio: 10000000,
              voice: 50000000,
            },
            rates: {},
            tickets: [],
            diagnostics: [
              {
                task: "chat",
                identity: null,
                modelVerified: false,
                model: null,
                scope: null,
                budget: false,
                reason: "Désactivé en test.",
                lastSuccess: null,
              },
            ],
            status: {
              history: [],
              lastSuccess: { text: null, transcription: null, speech: null },
              at: "2026-12-29T15:25:00Z",
              since: "2026-11-30T23:00:00Z",
              end: "2026-12-31T23:00:00Z",
              subscribers: 62,
              activeRate: null,
              rates: [],
              unresolved: [],
              alerts: [{ bucket: "text", level: 80 }],
              totals: [
                {
                  bucket: "text",
                  spent: 15600000,
                  pending: 500000,
                  unpaid: 3200000,
                },
              ],
            },
          },
        }),
      );
      await page.route("**/api/admin/rentabilite*", (route) =>
        route.fulfill({ json: demo() }),
      );
      await page.goto(origin + "/admin/rentabilite");
      await expect(
        page.getByRole("heading", { name: "Recettes et dépenses" }),
      ).toBeVisible();
      for (const view of [
        "Vue d’ensemble",
        "Acquisition et fidélisation",
        "Simulateur",
        "Coûts et alertes",
      ] as const) {
        await page.getByRole("button", { name: view, exact: true }).click();
        if (view === "Coûts et alertes")
          await expect(
            page.getByRole("heading", { name: /Budget des élèves/ }),
          ).toBeVisible();
        await page.evaluate(async () => {
          await document.fonts.ready;
          window.scrollTo(0, 0);
        });
        for (const width of [1366, 390, 320]) {
          await page.setViewportSize({
            width,
            height: width > 400 ? 910 : 844,
          });
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth),
            view + " " + width,
          ).toBeLessThanOrEqual(width);
          if (process.env.PACO_CAPTURE === "true" && width > 320) {
            const file = {
              "Vue d’ensemble": "rentabilite",
              "Acquisition et fidélisation": "acquisition",
              Simulateur: "simulateur",
              "Coûts et alertes": "couts-alertes",
            }[view];
            await page.screenshot({
              path: test.info().outputPath(file + "-" + width + ".png"),
              fullPage: true,
              animations: "disabled",
            });
          }
        }
      }
      await db.query("delete from studio.studio_members where user_id=$1", [
        user,
      ]);
      expect((await page.request.get(url)).status()).toBe(403);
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
    await cleanup();
  }
});
