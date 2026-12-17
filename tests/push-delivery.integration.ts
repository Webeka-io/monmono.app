import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Pool } from "pg";
import { generateVAPIDKeys } from "web-push";
import { createStudioDatabase } from "./studio-database";
import { emptyLesson } from "../lib/coach";
import { chooseReminder } from "../lib/push/rules";
import { emptyData } from "../lib/model";
import {
  dispatch,
  openReminder,
  readFacts,
  testReminder,
} from "../lib/push/delivery";
import {
  preferences,
  activity,
  detachInstallation,
  reconcileInstallation,
  offerReminders,
  exportPreferences,
} from "../lib/push/preferences";
import { hash, seal, type PushConfig } from "../lib/push/provider";

test("Rappels · deux élèves, deux appareils, deux ordonnanceurs et un seul départ", async (t) => {
  await createStudioDatabase(t);
  const db = new Pool({ connectionString: process.env.PACO_DATABASE_URL });
  const sql = async (q: string, values: unknown[] = []) =>
    (await db.query(q, values)).rows;
  const users = [randomUUID(), randomUUID()];
  const [a, b] = users;
  const device = () => randomBytes(32).toString("hex");
  const first = device(),
    second = device();
  const keys = { subject: "mailto:test@example.test", ...generateVAPIDKeys() };
  const key = hash(keys.publicKey);
  const config: PushConfig = { mode: "test", keys, keyId: key, allow: users };
  const now = () => new Date("2031-02-13T18:00:00Z");
  const settings = {
    timezone: "Europe/Paris",
    time: "19:00",
    topics: ["daily", "lesson", "exam", "video"],
    detailed: false,
  };
  const body = emptyData();
  body.profile = {
    ...body.profile,
    name: "PRIVÉ",
    gearbox: "manual",
    ready: true,
    exam: "2031-02-14",
    nextLesson: "2031-02-13",
  };
  body.lessons = ["2031-02-10", "2031-02-11"].map((date) => ({
    ...emptyLesson(randomUUID(), date),
    skill: "controles",
    difficulty: "CONFIDENTIEL " + date,
  }));
  body.notes = [
    {
      text: "MESSAGE CONFIDENTIEL",
      kind: "goal",
      skill: "controles",
      id: randomUUID(),
      date: "2031-02-12",
      origin: "chat",
    },
  ];
  try {
    await sql(
      "create function auth.uid() returns uuid language sql as 'select null::uuid'",
    );
    const migrate = async (name: string) =>
      db.query(readFileSync("supabase/migrations/" + name + ".sql", "utf-8"));
    await migrate("20260702000100_coach");
    await migrate("20261216000600_push");
    await sql("create table public.practice_attempts(user_id uuid)");
    await migrate("20261216000610_push_lifecycle");
    await migrate("20261216000630_push_accounts");
    // Validate the opt-in scheduler against inert doubles, never pg_net or a
    // real cron installation. Re-running the SQL updates the same named job.
    await db.query(`
      create schema vault;
      create schema net;
      create schema cron;
      create table vault.decrypted_secrets(name text,decrypted_secret text);
      insert into vault.decrypted_secrets values
       ('monmono_push_url','https://monmono-123456789-webeka.vercel.app/api/push/dispatch'),
       ('monmono_push_secret',repeat('x',43));
      create table net.http_request_queue(id int);
      create table cron.job(jobname text primary key,username text,schedule text,command text);
      create function cron.schedule(n text,s text,c text) returns void language sql as $$
        insert into cron.job values(n,current_user,s,c) on conflict(jobname) do update set schedule=s,command=c
      $$;
    `);
    const installation = readFileSync("supabase/push-cron.sql", "utf8");
    await db.query(installation);
    await db.query(installation);
    const scheduled = await sql("select schedule,command from cron.job");
    assert.equal(scheduled.length, 1);
    assert.equal(scheduled[0].schedule, "*/15 * * * *");
    assert.doesNotMatch(scheduled[0].command, /x{43}/);
    await db.query("grant select on net.http_request_queue to authenticated");
    await assert.rejects(
      db.query(installation),
      /restrict_queue_and_vault_first/,
    );

    for (const u of users) {
      await sql("insert into auth.users(id) values($1)", [u]);
      await sql("insert into public.profiles(user_id,data) values($1,$2)", [
        u,
        body,
      ]);
    }
    const failures: unknown[] = [];
    let outage = false;
    const token = randomBytes(32).toString("base64url");
    const localDevice = hash(token);
    const clearCookie = t.mock.fn();
    const nextHeaders = createRequire(import.meta.url)("next/headers");
    t.mock.method(nextHeaders, "cookies", async () => ({
      get: () => ({ value: token }),
      set: clearCookie,
    }));
    t.mock.method(
      globalThis,
      "fetch",
      async (input: RequestInfo | URL, init: RequestInit) => {
        // Forward only the local Supabase RPCs to our private template0 database.
        const url = new URL(String(input));
        assert.equal(url.origin, "http://127.0.0.1:54321");
        const proc = url.pathname.split("/").at(-1);
        assert.match(
          proc!,
          /^push_(due|facts|delivery|preferences|diagnostic|detach|account)$/,
        );
        if (outage)
          return Response.json({ message: "unavailable" }, { status: 503 });
        const payload = JSON.parse(String(init.body));
        const entries = Object.keys(payload);
        assert.ok(entries.every((e) => /^p_[a-z]+$/.test(e)));
        const args = entries.map((name, i) => name + "=>$" + (i + 1)).join(",");
        const client = await db.connect();
        try {
          await client.query("set role service_role");
          const result = await client.query(
            "select public." + proc + "(" + args + ") as value",
            Object.values(payload),
          );
          const value = result.rows[0].value;
          return value === undefined
            ? new Response(null, { status: 204 })
            : Response.json(value);
        } catch (error) {
          failures.push(error);
          return Response.json({ message: "error" }, { status: 500 });
        } finally {
          await client.query("reset role");
          client.release();
        }
      },
    );
    let sent = 0;
    const provider: typeof fetch = async (endpoint, init) => {
      sent++;
      assert.equal(init?.redirect, "error");
      assert.match(
        String(endpoint),
        /^https:\/\/fcm.googleapis.com\/fcm\/send\//,
      );
      assert.ok(
        new Headers(init?.headers).get("authorization")?.startsWith("vapid "),
      );
      assert.equal(new Headers(init?.headers).get("ttl"), "300");
      assert.equal(
        Buffer.from(init?.body as Uint8Array)
          .toString()
          .includes("Paco"),
        false,
      );
      return new Response(null, { status: 201 });
    };
    const enable = async (user: string, installation: string) => {
      const sub = {
        endpoint: "https://fcm.googleapis.com/fcm/send/" + installation,
        keys: {
          auth: randomBytes(16).toString("base64url"),
          p256dh: generateVAPIDKeys().publicKey,
        },
      };
      const data = {
        settings,
        device: installation,
        endpoint: hash(sub.endpoint),
        encrypted: seal(sub, keys, user, installation),
        key,
      };
      return preferences(user, "enable", data);
    };
    for (const role of ["anon", "authenticated"]) {
      const access = await sql(
        "select has_schema_privilege($1,'paco_push','usage') as visible,has_function_privilege($1,'public.push_preferences(uuid,text,jsonb)','execute') as callable,has_function_privilege($1,'public.push_account(text,uuid)','execute') as account",
        [role],
      );
      assert.deepEqual(access, [
        { visible: false, callable: false, account: false },
      ]);
    }
    assert.equal(await offerReminders(a, false), false);
    assert.equal(
      (
        await Promise.all([offerReminders(a, true), offerReminders(a, true)])
      ).filter(Boolean).length,
      1,
    );
    await preferences(a, "defer");
    assert.equal(await offerReminders(a, true), false);
    await activity(a);
    await enable(a, first);
    await enable(a, second);
    await enable(a, localDevice);
    await enable(a, second);
    await reconcileInstallation(a);
    assert.equal(clearCookie.mock.callCount(), 0);
    outage = true;
    await detachInstallation();
    assert.equal(clearCookie.mock.callCount(), 0);
    outage = false;
    assert.deepEqual(
      await sql(
        "select revoked_at from paco_push.devices where installation=$1",
        [localDevice],
      ),
      [{ revoked_at: null }],
    );
    await reconcileInstallation(b);
    assert.equal(clearCookie.mock.callCount(), 1);
    assert.deepEqual(
      await sql(
        "select encrypted,endpoint_hash from paco_push.devices where installation=$1",
        [localDevice],
      ),
      [{ encrypted: null, endpoint_hash: null }],
    );
    assert.equal((await exportPreferences(a)).enabled, true);
    await enable(a, localDevice);
    await detachInstallation();
    assert.equal(clearCookie.mock.callCount(), 2);
    assert.equal((await exportPreferences(a)).enabled, false);
    await enable(a, second);

    // Only the first answer counts as activity, even when the episode is replayed.
    await sql(`insert into studio.paco_library_items(id,collection_id,brief,priority)
      values('paco-app-01','paco-app-30-v1','{"id":"paco-app-01"}',1)`);
    const version = randomUUID();
    await sql(
      `insert into studio.paco_library_versions(id,episode_id,revision,dossier,media,model,fingerprint)
      values($1,'paco-app-01',1,'{"id":"paco-app-01"}','{"master":{}}','test',repeat('0',64))`,
      [version],
    );
    await sql(
      "insert into studio.paco_video_progress(user_id,episode_id,version_id) values($1,'paco-app-01',$2)",
      [a, version],
    );
    const resetActivity = () =>
      sql(
        "update paco_push.preferences set activity='2020-01-01' where student=$1",
        [a],
      );
    const wasActive = async () =>
      (
        await sql(
          "select activity>'2020-01-01' as active from paco_push.preferences where student=$1",
          [a],
        )
      )[0].active;
    await resetActivity();
    await sql(
      "update studio.paco_video_progress set position_ms=2000 where user_id=$1",
      [a],
    );
    assert.equal(await wasActive(), false);
    await sql(
      "update studio.paco_video_progress set choice=1,correct=true,answered_at=now() where user_id=$1",
      [a],
    );
    assert.equal(await wasActive(), true);
    await resetActivity();
    await sql(
      "update studio.paco_video_progress set answered_at=answered_at where user_id=$1",
      [a],
    );
    assert.equal(await wasActive(), false);
    await activity(a);

    const facts = await readFacts(a, now());
    assert.ok(facts && facts.data.profile.ready);
    assert.doesNotMatch(JSON.stringify(facts), /PRIVÉ|CONFIDENTIEL/);
    assert.notEqual(
      facts.data.lessons[0].difficulty,
      facts.data.lessons[1].difficulty,
    );
    const env = {
      PILOT_ENABLED: process.env.PILOT_ENABLED,
      PACO_APP_ENABLED: process.env.PACO_APP_ENABLED,
      PACO_DATABASE_URL: process.env.PACO_DATABASE_URL,
    };
    try {
      process.env.PILOT_ENABLED = "true";
      process.env.PACO_APP_ENABLED = "true";
      process.env.PACO_DATABASE_URL =
        "postgres://postgres@127.0.0.1:54322/invalid";
      await sql(
        "insert into public.entitlements(user_id,pilot) values($1,true)",
        [a],
      );
      const fallback = await readFacts(a, now());
      assert.ok(fallback && fallback.plan === "pilot");
      assert.deepEqual(fallback.videos, []);
      assert.equal(chooseReminder(fallback, now())?.category, "exam");
    } finally {
      for (const [k, v] of Object.entries(env)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
      await sql("delete from public.entitlements where user_id=$1", [a]);
    }
    assert.equal(
      ((await preferences(a, "read", { device: first })) as { primary: string })
        .primary,
      "elsewhere",
    );
    assert.equal(
      (
        (await preferences(a, "read", { device: second })) as {
          primary: string;
        }
      ).primary,
      "here",
    );
    assert.doesNotMatch(
      JSON.stringify(await exportPreferences(a)),
      /https:|encrypted|endpoint|device|p256dh/,
    );
    const jobs = () =>
      sql(
        "select id,student,category,state,installation,attempts from paco_push.deliveries",
      );
    const dry = { ...config, mode: "dry-run" as const };
    assert.equal(await testReminder(dry, a, second, now, provider), false);
    assert.deepEqual(await dispatch(dry, now, provider), {
      would_send_exam: 1,
    });
    assert.deepEqual(await jobs(), []);
    await Promise.all([
      dispatch(config, now, provider),
      dispatch(config, now, provider),
    ]);
    const rows = await jobs();
    assert.deepEqual(failures, []);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].category, "exam");
    assert.equal(rows[0].state, "accepted");
    assert.equal(rows[0].installation, second);
    assert.equal(sent, 1);
    assert.equal(await openReminder(a, rows[0].id, now()), "/app/entrainement");
    assert.equal(await openReminder(b, rows[0].id, now()), "/app");
    assert.equal(
      await openReminder(a, rows[0].id, new Date("2031-02-14T01:02Z")),
      "/app",
    );
    await preferences(a, "logout", { device: second });
    assert.equal(await testReminder(config, a, second, now, provider), false);
    await dispatch(config, () => new Date("2031-02-13T18:16Z"), provider);
    assert.equal(sent, 1);
    await preferences(a, "disable-all");
    assert.equal(await testReminder(config, a, first, now, provider), false);
    await enable(b, device());
    await dispatch(config, now, async () => {
      sent++;
      throw new Error("transport");
    });
    await dispatch(config, () => new Date("2031-02-13T18:16Z"), provider);
    assert.equal(sent, 2);
    assert.equal((await jobs()).find((r) => r.student === b)?.state, "unknown");
    await preferences(b, "disable-all");
    await sql(
      `update public.profiles set data=jsonb_set(data,'{profile,nextLesson}','"2031-02-14"'),revision=revision+1 where user_id=$1`,
      [a],
    );
    await enable(a, first);
    const later = (time: string) => () => new Date("2031-02-14T" + time + "Z");
    await dispatch(
      config,
      later("18:00"),
      async () =>
        new Response(null, { status: 429, headers: { "retry-after": "600" } }),
    );
    assert.equal(
      (await jobs()).find((r) => r.category === "lesson" && r.student === a)
        ?.state,
      "retry",
    );
    await dispatch(config, later("18:05"), provider);
    assert.equal(sent, 2);
    await dispatch(config, later("18:15"), provider);
    assert.equal(sent, 3);
    const retry = (await jobs()).find(
      (r) => r.category === "lesson" && r.student === a,
    );
    assert.equal(retry?.state, "accepted");
    assert.equal(retry?.attempts, 2);
    const gone = async () => new Response(null, { status: 410 });
    assert.equal(
      await testReminder(config, a, first, later("18:15"), gone),
      false,
    );
    assert.equal(
      ((await preferences(a, "read", { device: first })) as { active: boolean })
        .active,
      false,
    );
    await enable(a, second);
    await preferences(a, "reconcile", { device: second, permission: "denied" });
    assert.equal(
      await testReminder(config, a, second, later("18:19"), provider),
      false,
    );
    assert.equal((await exportPreferences(a)).denied, true);
    await enable(a, first);
    await sql("select public.push_detach($1)", [first]);
    assert.equal((await exportPreferences(a)).enabled, false);
    assert.equal(
      await testReminder(config, a, first, later("18:20"), provider),
      false,
    );
    await sql("delete from auth.users where id=$1", [a]);
    assert.ok((await jobs()).every((r) => r.student === b));
    await dispatch(config, () => new Date("2031-03-16T18:43Z"), provider);
    assert.deepEqual(await jobs(), []);
    assert.ok(
      (await sql("select 1 from paco_push.processed where student=$1", [b]))
        .length,
    );
    assert.deepEqual(
      await sql("select student from paco_push.devices where student=$1", [a]),
      [],
    );
    assert.deepEqual(failures, []);
  } finally {
    await db.end();
  }
});
