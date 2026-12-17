import { studioEnv } from "./studio-voice-fixture";
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, rm, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { chargeVoice, processJob, takeJob } from "../worker/jobs";
import { createStudioDatabase } from "./studio-database";
import { makeFixture } from "./studio-make-fixture";
import { createUpload, exportExists, localMedia } from "@/lib/studio/storage";

test("Bail exclusif, reprise limitée, annulation et budget atomique", async (t) => {
  await createStudioDatabase(t);
  const { versionId } = await makeFixture(t, "2032-01-15");
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  try {
    const queue = async () =>
      db.query(
        "insert into studio.paco_render_jobs(version_id,kind,dedup_key) values($1,'render',$2)",
        [versionId, randomBytes(32).toString("hex")],
      );
    await queue();
    const contenders = await Promise.all(
      Array.from({ length: 6 }, () => takeJob()),
    );
    const active = contenders.filter((j) => j !== null);
    assert.equal(active.length, 1);
    const job = active[0];
    const previousEnv = process.env;
    t.after(() => {
      process.env = previousEnv;
    });
    process.env = {
      ...previousEnv,
      ...studioEnv(),
      PACO_DAILY_BUDGET: "0.03",
      PACO_ELEVENLABS_CHARACTER_LIMIT: "30",
      PACO_MONTHLY_BUDGET: "0.03",
    };
    const budget = await Promise.allSettled([
      chargeVoice(job, 20, "a"),
      chargeVoice(job, 20, "b"),
    ]);
    assert.equal(budget.filter((x) => x.status === "fulfilled").length, 1);
    const expire = () =>
      db.query(
        "update studio.paco_render_jobs set lease_until=now()-interval '1 second' where id=$1",
        [job.id],
      );
    await expire();
    const replacement = await takeJob();
    assert.ok(replacement && replacement.lease_token !== job.lease_token);
    assert.equal(await processJob(job), "interrupted");
    await expire();
    assert.ok(await takeJob());
    await expire();
    assert.equal(await takeJob(), null);
    assert.equal(
      (
        await db.query(
          "select state from studio.paco_render_jobs where id=$1",
          [job.id],
        )
      ).rows[0].state,
      "failed",
    );
    await queue();
    const cancelled = await takeJob();
    assert.ok(cancelled);
    await db.query(
      "update studio.paco_render_jobs set state='cancelled',lease_token=null,lease_until=null where id=$1",
      [cancelled.id],
    );
    assert.equal(await processJob(cancelled), "interrupted");
    assert.equal(await takeJob(), null);
  } finally {
    await db.end();
  }
});

test(
  "Un import MP4 traverse le worker et son double ne crée pas de deuxième export",
  { skip: spawnSync("ffmpeg", ["-version"]).status !== 0 && "FFmpeg requis" },
  async (t) => {
    await createStudioDatabase(t);
    const { versionId } = await makeFixture(t, "2032-01-15");
    const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
    await db.connect();
    try {
      const dir = await mkdtemp(join(tmpdir(), "studio-worker-"));
      t.after(() => rm(dir, { recursive: true, force: true }));
      const previousEnv = process.env;
      t.after(() => {
        process.env = previousEnv;
      });
      process.env = {
        ...previousEnv,
        PACO_LOCAL_STORAGE_KEY: randomBytes(32).toString("hex"),
        PACO_LOCAL_STORAGE_DIR: dir,
        PACO_STORAGE: "local",
      };
      const file = join(dir, "fixture.mp4");
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-f",
        "lavfi",
        "-i",
        "color=c=red:size=270x480:rate=30",
        "-f",
        "lavfi",
        "-i",
        "sine=frequency=720:sample_rate=48000",
        "-t",
        "3.2",
        "-metadata",
        "comment=PACO_TEST_ONLY",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ac",
        "2",
        file,
      ]);
      const source = await readFile(file);
      for (const state of ["done", "failed"]) {
        const id = randomUUID();
        const key = versionId + "/" + id + ".mp4";
        const { url } = await createUpload(key);
        const result = await localMedia(
          new Request(new URL(url, "http://127.0.0.1:3000"), {
            method: "PUT",
            body: source,
            headers: {
              "Content-Type": "video/mp4",
              "Content-Length": String(source.length),
            },
          }),
        );
        assert.equal(result.status, 201);
        await db.query(
          "insert into studio.paco_assets(id,version_id,path,kind) values($1,$2,$3,'original')",
          [id, versionId, key],
        );
        await db.query(
          "insert into studio.paco_render_jobs(version_id,kind,original_id,dedup_key) values($1,'import',$2,$3)",
          [versionId, id, randomBytes(32).toString("hex")],
        );
        const job = await takeJob();
        assert.ok(job);
        assert.equal(await processJob(job), state);
      }
      const { rows } = await db.query(
        "select path,sha256,technical from studio.paco_assets where kind='export' and verified and test_only",
      );
      assert.equal(rows.length, 1);
      assert.equal(rows[0].technical.ok, true);
      assert.ok(await exportExists(rows[0].path, rows[0].sha256));
    } finally {
      await db.end();
    }
  },
);

test("Prise interrompue · réservation unique même après changement de bail", async (t) => {
  await createStudioDatabase(t);
  const { versionId } = await makeFixture(t, "2032-01-15");
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  try {
    const previousEnv = process.env;
    t.after(() => {
      process.env = previousEnv;
    });
    process.env = {
      ...previousEnv,
      ...studioEnv(),
      PACO_DAILY_BUDGET: "1",
      PACO_MONTHLY_BUDGET: "4",
      PACO_ELEVENLABS_CHARACTER_LIMIT: "42",
    };
    await db.query(
      "insert into studio.paco_render_jobs(version_id,kind,dedup_key) values($1,'render',$2)",
      [versionId, randomUUID()],
    );
    const first = await takeJob();
    assert.ok(first);
    await chargeVoice(first, 20, "prise-interrompue");
    await db.query(
      "update studio.paco_render_jobs set lease_until=now()-interval '1 second' where id=$1",
      [first.id],
    );
    const resumed = await takeJob();
    assert.ok(resumed);
    await assert.rejects(
      chargeVoice(resumed, 20, "prise-interrompue"),
      /réservé/,
    );
    const settle = await chargeVoice(resumed, 20, "prise-confirmée");
    await settle.finish(1);
    await assert.rejects(chargeVoice(resumed, 3, "suite"), /Budget/);
    const { rows } = await db.query(
      "select label,characters,actual::float,details->>'status' as status from studio.paco_costs where provider='voice' order by created_at",
    );
    assert.deepEqual(rows, [
      { label: first.id, characters: 20, actual: null, status: "reserved" },
      {
        label: first.id,
        characters: 20,
        actual: 0.02,
        status: "estimated",
      },
    ]);
    assert.equal(
      await processJob({
        ...resumed,
        content: { ...resumed.content, answer: "Version altérée." },
      }),
      "failed",
    );
    assert.match(
      (
        await db.query(
          "select error from studio.paco_render_jobs where id=$1",
          [first.id],
        )
      ).rows[0].error,
      /version/,
    );
  } finally {
    await db.end();
  }
});
