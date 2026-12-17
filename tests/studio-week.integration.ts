import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { appendFile, mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { fixtureContent, makeFixture } from "./studio-make-fixture";
import { closeStudioPools } from "@/lib/studio/db";
import { execute } from "@/lib/studio/operations";
import { snapshot } from "@/lib/studio/snapshot";
import { manifestHash } from "@/lib/studio/kit";
import { planEpisodes } from "@/lib/studio/planning";
import { normalized } from "@/lib/studio/content";
import { fingerprint } from "@/lib/studio/fingerprint";
import {
  exportExists,
  localMedia,
  storageReady,
  storeOutput,
} from "@/lib/studio/storage";
import { accounts, type Proposal } from "@/lib/studio/types";
import { makeClaim, type MakeServices } from "@/lib/studio/make-claim";
import { makeResult } from "@/lib/studio/make-result";
import { reconcileMake } from "@/lib/studio/make-reconcile";
import { planEpisode } from "../worker/engine";
import { takeJob, processJob } from "../worker/jobs";
import { weeklyTick } from "../worker/weekly";
import { simulatedScripts } from "../worker/simulate-scripts";

type Generate = NonNullable<Parameters<typeof weeklyTick>[1]>;
const friday = new Date("2032-12-24T08:00:00Z");
const sunday = new Date("2032-12-26T09:00:00Z");
const monday = "2032-12-27";
const generate: Generate = async ({
  day,
  rubric,
  correction,
  history,
  now,
}) => {
  const scripts = simulatedScripts(now.toISOString().slice(0, 10));
  const index = (new Date(day).getUTCDay() + 6) % 7;
  const refused = history.some(
    (h) => h.refused && h.topic === scripts[index].content.topic,
  );
  const item = scripts[refused ? 7 : index];
  assert.equal(item.rubric, rubric);
  const content = item.content;
  // Simulate the provider response for synthetic integration media. Real offline
  // exports stay test_only and never enter the approval fixture.
  content.visuals = content.scene;
  if (correction) {
    assert.match(correction, /relance/);
    const lines = content.transcript.split("\n");
    lines[lines.length - 1] = "Quel geste veux-tu répéter demain ?";
    content.transcript = content.subtitles = lines.join("\n");
  }
  planEpisode(rubric, content);
  return { content, model: "fixture/test" };
};

async function isolated(
  t: TestContext,
  run: (db: Client, admin: { role: "admin"; userId: string }) => Promise<void>,
) {
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    throw Error("Réseau interdit");
  });
  await createStudioDatabase(t);
  const url = new URL(process.env.PACO_DATABASE_URL!);
  assert.equal(url.host, "127.0.0.1:54322");
  assert.match(url.pathname, /^\/test_[a-f0-9]{32}$/);
  const db = new Client({ connectionString: url.href });
  const dir = await mkdtemp(join(tmpdir(), "studio-week-"));
  const admin = { userId: randomUUID(), role: "admin" as const };
  const env = {
    PACO_MAKE_KEY: randomBytes(32).toString("base64url"),
    PACO_PUBLISH_ENABLED: "false",
    PACO_STORAGE: "local",
    PACO_LOCAL_STORAGE_DIR: dir,
    PACO_RENDER_OFFLINE: "true",
    PACO_EMAIL_ENABLED: "false",
    PACO_TIKTOK_ENABLED: "false",
    PACO_KIT_DIR: "",
  };
  for (const [key, value] of Object.entries(env)) {
    const old = process.env[key];
    t.after(() => {
      if (old === undefined) delete process.env[key];
      else process.env[key] = old;
    });
    process.env[key] = value;
  }
  await db.connect();
  try {
    await db.query("insert into auth.users(id) values($1)", [admin.userId]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [admin.userId],
    );
    assert.equal((await snapshot(admin)).settings.preparation, false);
    await execute(admin, {
      action: "automation",
      preparation: true,
      notifications: false,
      prepare_at: "09:00",
      remind_at: "10:00",
    });
    await run(db, admin);
  } finally {
    await db.end();
    await rm(dir, { recursive: true, force: true });
  }
  assert.equal(requests, 0);
}

// A disposable stand-in for the production renderer only. No kit or offline
// master is used for these approval tests. The DB, files and auth are local.
async function finishQueue(db: Client) {
  const files = process.env.PACO_LOCAL_STORAGE_DIR!;
  let count = 0;
  for (let job = await takeJob(); job; job = await takeJob()) {
    const id = randomUUID();
    const file = join(files, id + ".mp4");
    const path = job.version_id + "/" + id + ".mp4";
    execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=navy:size=270x480:rate=30",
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
        "comment=PACO_TEST_ONLY " + id,
        file,
      ],
      { env: { PATH: process.env.PATH, NODE_ENV: "test" } },
    );
    const sha256 = createHash("sha256")
      .update(await readFile(file))
      .digest("hex");
    await storeOutput(path, file);
    assert.ok(await exportExists(path, sha256));
    const technical = {
      ok: true,
      sha256,
      versionId: job.version_id,
      jobId: job.id,
      kit: manifestHash,
      fingerprint: fingerprint(job.content),
    };
    await db.query(
      `insert into studio.paco_assets(id,version_id,path,kind,sha256,duration_ms,technical,verified,test_only)
    values ($1,$2,$3,'export',$4,3200,$5,true,false)`,
      [id, job.version_id, path, sha256, technical],
    );
    const done = await db.query(
      "update studio.paco_render_jobs set state='done',lease_token=null,lease_until=null,progress=100,output_id=$2 where id=$1 and lease_token=$3",
      [job.id, id, job.lease_token],
    );
    assert.equal(done.rowCount, 1);
    count++;
  }
  return count;
}

function exportOf(proposal: Proposal) {
  assert.ok(proposal.asset_id && proposal.version_id);
  return { assetId: proposal.asset_id, versionId: proposal.version_id };
}

for (const batch of [false, true]) {
  const title = batch
    ? "lot de sept et heure d’été"
    : "sept brouillons, cinq accords, correction, refus, Make et changement d’année";
  test("Semaine · " + title, async (t) =>
    isolated(t, async (db, admin) => {
      const start = batch ? new Date("2032-03-19T08:00:00Z") : friday;
      const review = batch ? new Date("2032-03-21T09:00:00Z") : sunday;
      t.mock.timers.enable({ apis: ["Date"], now: start });
      if (!batch) await execute(admin, { action: "plan", count: 7 });
      const old = await snapshot(admin);
      const tick = (now = start) => weeklyTick(now, generate);
      await tick(new Date(start.getTime() - 1));
      assert.equal((await snapshot(admin)).weeks.length, 0);
      await Promise.all([tick(), tick()]);
      await closeStudioPools();
      for (let i = 0; i < 7; i++) await tick();
      const prep = await snapshot(admin);
      assert.equal(prep.weeks.length, 1);
      assert.equal(prep.proposals.length, 7);
      assert.equal(prep.episodes.length, 7);
      assert.equal(new Set(prep.proposals.map((p) => p.day)).size, 7);
      assert.equal(prep.jobs.length, 7, JSON.stringify(prep.proposals));
      assert.equal(prep.versions.length, batch ? 7 : 14);
      const first = planEpisodes(30, []).map((p) => p.content.topic);
      const pool = new Set(
        [...first, ...planEpisodes(30, first).map((p) => p.content.topic)].map(
          normalized,
        ),
      );
      const topics = prep.proposals.map((p) => {
        const v = prep.versions.find((item) => item.id === p.version_id);
        assert.ok(v);
        return normalized(v.content.topic);
      });
      assert.equal(new Set(topics).size, 7);
      assert.ok(topics.every((topic) => !pool.has(topic)));
      assert.deepEqual(prep.proposals.map((p) => p.rubric).sort(), [
        "chiffre",
        "chiffre",
        "defi",
        "defi",
        "defi",
        "examen",
        "examen",
      ]);
      for (const v of old.versions)
        assert.deepEqual(
          prep.versions.find((x) => x.id === v.id),
          v,
        );
      assert.equal(await finishQueue(db), 7);
      await tick();
      await tick(new Date(review.getTime() - 1));
      assert.equal((await snapshot(admin)).reminders.length, 0);
      t.mock.timers.setTime(review.getTime());
      await Promise.all([tick(review), tick(review)]);
      const week = await snapshot(admin);
      assert.equal(week.reminders.length, 1);
      assert.equal(week.reminders[0].ready, 7, JSON.stringify(week.proposals));
      assert.equal(week.slots.length, 0);
      assert.equal(week.approvals.length, 0);
      const days = week.proposals.toSorted((a, b) =>
        a.day.localeCompare(b.day),
      );
      assert.equal(days[0].day, batch ? "2032-03-22" : monday);
      assert.equal(days[6].day, batch ? "2032-03-28" : "2033-01-02");
      const items = [];
      for (const p of days) {
        const ids = exportOf(p);
        const preview = await execute(admin, { action: "preview", ...ids });
        assert.ok(preview.url);
        const res = await localMedia(
          new Request(new URL(preview.url, "http://127.0.0.1:3000")),
        );
        assert.equal(res.status, 200);
        assert.equal(
          createHash("sha256")
            .update(new Uint8Array(await res.arrayBuffer()))
            .digest("hex"),
          week.assets.find((a) => a.id === ids.assetId)?.sha256,
        );
        const attest = {
          action: "attest",
          ...ids,
          sources: true,
          rights: true,
          youtube: true,
        } as const;
        await assert.rejects(execute(admin, attest));
        // Advance the PostgreSQL-side clock for this one preview in the test DB.
        await db.query(
          "update studio.paco_previews set opened_at=clock_timestamp()-interval '10 seconds' where asset_id=$1",
          [ids.assetId],
        );
        const { reviewId } = await execute(admin, attest);
        assert.ok(reviewId);
        items.push({ versionId: ids.versionId, reviewId, day: p.day });
      }
      const program = {
        action: "program" as const,
        items: items.slice(0, batch ? 7 : 5),
      };
      const editor = randomUUID();
      await db.query("insert into auth.users(id) values($1)", [editor]);
      await db.query(
        "insert into studio.studio_members(user_id,role) values($1,'editor')",
        [editor],
      );
      for (const userId of [editor, randomUUID()]) {
        await assert.rejects(execute({ role: "editor", userId }, program), {
          status: 403,
        });
        await assert.rejects(execute({ role: "admin", userId }, program), {
          status: 403,
        });
      }
      for (const table of [
        "paco_approvals",
        "paco_slots",
        "paco_runs",
        "paco_decisions",
      ]) {
        await db.query("begin; set local role paco_worker");
        await assert.rejects(
          db.query("insert into studio." + table + " default values"),
          { code: "42501" },
        );
        await db.query("rollback");
      }
      // A second administrator cannot borrow another person's reviews or
      // swap the attestation with one for another export of the same week.
      const other = { role: "admin" as const, userId: randomUUID() };
      await db.query("insert into auth.users(id) values($1)", [other.userId]);
      await db.query(
        "insert into studio.studio_members(user_id,role) values($1,'admin')",
        [other.userId],
      );
      const borrowed = await execute(other, { ...program, items: [items[0]] });
      assert.equal(borrowed.results?.[0].ok, false);
      const swapped = await execute(admin, {
        ...program,
        items: [{ ...items[0], reviewId: items[1].reviewId }],
      });
      assert.equal(swapped.results?.[0].ok, false);
      assert.equal((await snapshot(admin)).approvals.length, 0);
      // A second click while the first transaction is still running must
      // produce the same successful result without duplicate decisions.
      const repeats = await Promise.all([
        execute(admin, program),
        execute(admin, program),
      ]);
      for (const result of repeats) {
        assert.equal(
          result.results?.filter((r) => r.ok).length,
          program.items.length,
          JSON.stringify(result.results),
        );
      }
      const decisions = async () =>
        (
          await db.query(
            "select decision, count(*)::int as n from studio.paco_decisions group by decision order by decision",
          )
        ).rows;
      assert.deepEqual(await decisions(), [
        { decision: "approve", n: program.items.length },
      ]);
      const approved = await snapshot(admin);
      assert.equal(approved.approvals.length, program.items.length);
      assert.equal(approved.slots.length, program.items.length);
      assert.equal(approved.deliveries.length, 3 * program.items.length);
      assert.equal(approved.settings.live, false);
      assert.equal(approved.assets.length, 7);
      if (batch) {
        const utc = approved.slots.map((s) =>
          new Date(s.scheduled_at).getUTCHours(),
        );
        assert.deepEqual(utc, [17, 17, 17, 17, 17, 17, 16]);
        return;
      }
      await execute(admin, {
        action: "correct",
        ...exportOf(days[5]),
        instruction: "Raccourcis la relance.",
      });
      await execute(admin, { action: "replace", ...exportOf(days[6]) });
      for (let i = 0; i < 3; i++) await tick(review);
      assert.equal(await finishQueue(db), 2);
      await tick(review);
      const revised = await snapshot(admin);
      assert.equal(revised.slots.length, 5);
      assert.equal(revised.reminders.length, 1);
      assert.deepEqual(await decisions(), [
        { decision: "approve", n: 5 },
        { decision: "correct", n: 1 },
        { decision: "reject", n: 1 },
      ]);
      const expired = await execute(admin, {
        ...program,
        items: items.slice(5),
      });
      assert.deepEqual(
        expired.results?.map((row) => row.ok),
        [false, false],
      );
      for (const d of days.slice(5)) {
        const p = revised.proposals.find((p) => p.day === d.day)!;
        assert.equal(p.state, "ready");
        assert.notEqual(p.version_id, d.version_id);
        assert.notEqual(p.asset_id, d.asset_id);
        assert.equal(p.episode_id === d.episode_id, d === days[5]);
        assert.ok(
          !revised.approvals.some((a) => a.version_id === p.version_id),
        );
        await assert.rejects(
          execute(admin, {
            action: "preview",
            versionId: p.version_id!,
            assetId: d.asset_id!,
          }),
        );
      }
      const stillFive = await snapshot(admin);
      assert.equal(stillFive.slots.length, 5);
      assert.equal(stillFive.approvals.length, 5);
      await makeChecks(t, db, admin);
    }),
  );
}

async function makeChecks(
  t: TestContext,
  db: Client,
  admin: { role: "admin"; userId: string },
) {
  const origin = "https://testlocal.supabase.co";
  const services: MakeServices = {
    origin,
    isLive: () => true,
    now: () => new Date(),
    exportExists,
    storageReady,
    signExport: async (path) =>
      origin + "/storage/v1/object/sign/paco-exports/" + path + "?token=test",
    tiktokCandidate: async () => null,
  };
  const claim = async (fields: Record<string, string> = {}) => {
    const response = await makeClaim(
      new Request("https://www.monmono.app/api/studio-paco/make/v1/claim", {
        method: "POST",
        headers: { "X-Paco-Key": process.env.PACO_MAKE_KEY! },
        body: new URLSearchParams({
          day: monday,
          mode: "live",
          tiktok: "off",
          run_id: randomUUID(),
          instagram_id: accounts.instagram,
          facebook_id: accounts.facebook,
          youtube_id: accounts.youtube,
          ...fields,
        }),
      }),
      services,
    );
    assert.equal(response.status, 200);
    return response.json();
  };
  t.mock.timers.setTime(Date.parse(monday + "T17:00:00Z"));
  assert.equal((await claim()).reason, "suspended");
  await db.query("update studio.paco_settings set enabled=true,paused=false");
  assert.equal(
    (await claim({ mode: "preflight" })).checks.write_performed,
    false,
  );
  assert.equal(
    (await claim({ instagram_id: "other" })).reason,
    "account_mismatch",
  );
  assert.equal((await snapshot(admin)).attempts.length, 0);
  const answer = await claim();
  assert.equal(answer.action, "publish", answer.reason);
  assert.equal(answer.tiktok.action, "skip");
  for (const channel of Object.keys(accounts) as (keyof typeof accounts)[]) {
    assert.equal(answer[channel].account_id, accounts[channel]);
    assert.equal(answer[channel].action, "send");
  }
  assert.equal(
    (await claim({ run_id: answer.run_id })).reason,
    "duplicate_run",
  );
  assert.equal((await claim()).action, "skip");
  for (const platform of ["instagram", "youtube"]) {
    const channel = answer[platform];
    const response = await makeResult(
      new Request("https://www.monmono.app/api/studio-paco/make/v1/result", {
        method: "POST",
        headers: { authorization: "Bearer " + channel.receipt_token },
        body: new URLSearchParams({
          day: monday,
          run_id: answer.run_id,
          delivery_id: channel.delivery_id,
          platform,
          outcome: platform === "instagram" ? "submitted" : "download_failed",
          external_id: platform === "instagram" ? "123450987" : "",
        }),
      }),
    );
    assert.equal(response.status, 200);
  }
  await db.query(
    "update studio.paco_attempts set created_at=now()-interval '3 hours',expires_at=now()-interval '1 hour' where delivery_id=$1",
    [answer.facebook.delivery_id],
  );
  assert.equal(await reconcileMake(), 1);
  assert.equal((await claim()).action, "skip");
  const home = await snapshot(admin);
  const slot = home.slots[0];
  assert.deepEqual(
    Object.fromEntries(
      home.deliveries
        .filter((d) => d.slot_id === slot.id)
        .map((d) => [d.platform, d.state]),
    ),
    {
      instagram: "submitted",
      facebook: "unknown",
      youtube: "failed_before_send",
    },
  );
  await assert.rejects(
    execute(admin, { action: "revoke", approvalId: slot.approval_id }),
  );
  await execute(admin, {
    action: "revoke",
    approvalId: home.slots[1].approval_id,
  });
  const {
    rows: [asset],
  } = await db.query(
    "select path from studio.paco_assets where version_id=$1",
    [home.slots[2].version_id],
  );
  await appendFile(
    join(process.env.PACO_LOCAL_STORAGE_DIR!, "paco-exports", asset.path),
    "modified",
  );
  for (const day of ["2032-12-28", "2032-12-29", "2033-01-02"]) {
    t.mock.timers.setTime(Date.parse(day + "T17:00:00Z"));
    assert.equal((await claim()).action, "skip");
    assert.equal((await claim({ day })).action, "skip");
  }
  assert.equal((await snapshot(admin)).attempts.length, 3);
  const day = "2033-01-03";
  const expired = simulatedScripts("2032-12-24")[0].content.sources[0];
  await makeFixture(t, day, {
    ...fixtureContent(),
    sources: [
      {
        ...expired,
        validUntil: "2032-12-30",
        status: "verified",
        reviewer: "fixture",
      },
    ],
  });
  t.mock.timers.setTime(Date.parse(day + "T17:00:00Z"));
  assert.equal((await claim({ day })).reason, "invalid_approval");
}

test("Semaine · redémarrage samedi, date occupée, panne éditoriale et reprise du rendu", async (t) =>
  isolated(t, async (db, admin) => {
    const saturday = new Date("2032-10-23T09:30:00Z");
    t.mock.timers.enable({ apis: ["Date"], now: saturday });
    await makeFixture(t, "2032-10-28");
    const errors: Generate = async (input) => {
      if (input.day === "2032-10-26") throw Error("Astra indisponible");
      const result = await generate(input);
      if (input.day === "2032-10-27")
        result.content.sources[0].status = "disputed";
      return result;
    };
    for (let i = 0; i < 8; i++) await weeklyTick(saturday, errors);
    const home = await snapshot(admin);
    assert.equal(home.proposals.length, 6);
    assert.ok(!home.proposals.some((p) => p.day === "2032-10-28"));
    assert.ok(
      home.proposals.filter((p) => p.state === "rendering").length >= 3,
    );
    const job = await takeJob();
    assert.ok(job);
    await db.query(
      "update studio.paco_render_jobs set lease_until=now()-interval '1 second' where id=$1",
      [job.id],
    );
    assert.equal(await processJob(job), "interrupted");
    const resumed = await takeJob();
    assert.ok(resumed);
    assert.equal(resumed.id, job.id);
    assert.notEqual(job.lease_token, resumed.lease_token);
    assert.equal(await processJob(resumed), "failed");
    assert.ok((await finishQueue(db)) > 0);
    await weeklyTick(saturday, errors);
    const state = await snapshot(admin);
    assert.equal(state.slots.length, 1);
    assert.ok(state.proposals.some((p) => p.state === "ready"));
    assert.ok(
      state.jobs.some(
        (j) => j.error?.includes("kit") || j.error?.includes("Kit"),
      ),
    );
  }));

test("Semaine · conserver la saisie manuelle et résoudre une collision sans accord orphelin", async (t) =>
  isolated(t, async (db, admin) => {
    t.mock.timers.enable({ apis: ["Date"], now: friday });
    await execute(admin, { action: "plan", count: 7 });
    const first = (await snapshot(admin)).versions.find((v) =>
      v.content.scene.startsWith("Ballon"),
    )!;
    const manual = {
      ...first.content,
      explanation: "Saisie manuelle à conserver.",
    };
    await execute(admin, {
      action: "save",
      versionId: first.id,
      content: manual,
    });
    await weeklyTick(friday, generate);
    assert.equal(await finishQueue(db), 1);
    await weeklyTick(friday, generate);
    const home = await snapshot(admin);
    assert.ok(home.proposals.every((p) => p.episode_id !== first.episode_id));
    assert.deepEqual(
      home.versions.find(
        (v) => v.episode_id === first.episode_id && v.revision === 2,
      )?.content,
      manual,
    );
    const ids = exportOf(home.proposals.find((p) => p.day === monday)!);
    await execute(admin, { action: "preview", ...ids });
    await db.query(
      "update studio.paco_previews set opened_at=clock_timestamp()-interval '10 seconds' where asset_id=$1",
      [ids.assetId],
    );
    const { reviewId } = await execute(admin, {
      action: "attest",
      ...ids,
      sources: true,
      rights: true,
      youtube: true,
    });
    assert.ok(reviewId);
    const other = await makeFixture(t, monday);
    const program = (day: string) =>
      execute(admin, {
        action: "program",
        items: [{ day, versionId: ids.versionId, reviewId }],
      });
    const conflict = (await program(monday)).results![0];
    assert.ok(!conflict.ok);
    assert.equal(conflict.suggestion, "2033-01-03");
    const after = await snapshot(admin);
    assert.equal(after.approvals.length, 1);
    assert.equal(after.slots[0].id, other.slotId);
    const retry = await program(conflict.suggestion);
    assert.ok(retry.results![0].ok);
    assert.equal((await snapshot(admin)).slots.length, 2);
  }));
