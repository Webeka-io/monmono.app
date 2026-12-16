import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { POST } from "@/app/api/studio-paco/vocal/route";
import type { VoiceSummary } from "@/app/api/studio-paco/vocal/data";

test("Budget vocal · la route protège les agrégats et journalise les deux actions sans voix", async (t) => {
  await createStudioDatabase(t);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      readFileSync("supabase/migrations/20261216000700_voice.sql", "utf8"),
    );
    const user = randomUUID();
    await db.query("insert into auth.users(id) values($1)", [user]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'editor')",
      [user],
    );
    await db.query(`insert into paco_voice.days(stamp,confirmed,reserved,free,premium,pilot)
      values((now() at time zone 'Europe/Paris')::date,94000000,5000000,45,510,22)`);
    Object.assign(process.env, {
      PACO_VOICE_MODE: "mock",
      PACO_VOICE_MONTHLY_BUDGET_CENTS: "10000",
      PACO_VOICE_DAILY_BUDGET_CENTS: "12000",
      PACO_VOICE_MAX_BASE_MICROS: "0",
      PACO_VOICE_MAX_SECOND_MICROS: "1000",
    });
    const fakeSession = {
      access_token: "fixture",
      refresh_token: "fixture",
      token_type: "bearer",
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      user: { id: user },
    };
    const headers = createRequire(import.meta.url)("next/headers");
    t.mock.method(headers, "cookies", async () => ({
      getAll: () => [
        {
          name: "sb-127-auth-token",
          value:
            "base64-" +
            Buffer.from(JSON.stringify(fakeSession)).toString("base64url"),
        },
      ],
    }));
    let queries = 0;
    // Keep the real Studio auth checks and ledger SQL. Only the local HTTP
    // boundaries are simulated, and any unexpected request fails this test.
    t.mock.method(
      globalThis,
      "fetch",
      async (input: RequestInfo | URL, init: RequestInit) => {
        const url = new URL(String(input));
        assert.equal(url.origin, "http://127.0.0.1:54321");
        if (url.pathname === "/auth/v1/user")
          return Response.json({
            id: user,
            email: "account@example.test",
            email_confirmed_at: new Date().toISOString(),
          });
        assert.equal(url.pathname, "/rest/v1/rpc/voice_ledger");
        const { p_user, p_action, p_input } = JSON.parse(String(init.body));
        assert.equal(p_user, user);
        queries++;
        const { rows } = await db.query(
          "select public.voice_ledger($1,$2,$3) as data",
          [p_user, p_action, p_input],
        );
        return Response.json(rows[0].data);
      },
    );
    const origin = process.env.APP_URL!;
    const send = (action: string, confirmed?: boolean, from = origin) =>
      POST(
        new Request(new URL("/api/studio-paco/vocal", origin), {
          method: "POST",
          headers: {
            origin: from,
            "x-studio-user": user,
            "content-type": "application/json",
          },
          body: JSON.stringify({ action, confirmed }),
        }),
      );
    assert.equal((await send("dashboard")).status, 403);
    await db.query(
      "update studio.studio_members set role='admin' where user_id=$1",
      [user],
    );
    assert.equal(
      (await send("stop", true, "https://outside.example")).status,
      403,
    );
    assert.equal((await send("stop")).status, 400);
    assert.equal(queries, 0);
    const read = async (action: string) => {
      const response = await send(
        action,
        action === "dashboard" ? undefined : true,
      );
      assert.equal(response.status, 200);
      assert.match(
        response.headers.get("cache-control") ?? "",
        /private.*no-store/,
      );
      const result: VoiceSummary = await response.json();
      assert.doesNotMatch(
        JSON.stringify(result),
        /account@|fixture|transcript|access_token/,
      );
      return result;
    };
    const data = await read("dashboard");
    assert.equal(data.mode, "mock");
    assert.deepEqual(data.dashboard.alerts, [80, 90]);
    assert.deepEqual(data.dashboard.dayAlerts, [80]);
    assert.equal(data.dashboard.available, 1_000_000);
    assert.deepEqual(data.dashboard.seconds, {
      free: 45,
      premium: 510,
      pilot: 22,
    });
    delete process.env.PACO_VOICE_MAX_SECOND_MICROS;
    const stopped = await read("stop");
    assert.equal(stopped.premiumReserve, null);
    assert.equal(stopped.monthly, 100_000_000);
    assert.equal(stopped.dashboard.stopped, true);
    process.env.PACO_VOICE_MAX_SECOND_MICROS = "1000";
    assert.equal((await read("resume")).dashboard.stopped, false);
    const { rows } = await db.query(
      "select actor,action from paco_voice.audit order by happened",
    );
    assert.deepEqual(rows, [
      { actor: user, action: "stop" },
      { actor: user, action: "resume" },
    ]);
  } finally {
    await db.end();
  }
});
