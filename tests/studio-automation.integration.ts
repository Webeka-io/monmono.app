import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { execute } from "@/lib/studio/operations";
import { fingerprint } from "@/lib/studio/fingerprint";
import { manifestHash } from "@/lib/studio/kit";
import { storeOutput } from "@/lib/studio/storage";
import { simulatedScripts } from "../worker/simulate-scripts";
import { weeklyTick } from "../worker/weekly";
import { takeJob, chargeVoice } from "../worker/jobs";
import { remind } from "../worker/reminders";

const friday = new Date("2032-12-24T08:00:00Z");
const monday = "2032-12-27";
const sunday = new Date("2032-12-26T09:00:00Z");
type Writer = NonNullable<Parameters<typeof weeklyTick>[1]>;

async function isolated(t: TestContext) {
  t.mock.timers.enable({ apis: ["Date"], now: friday });
  t.mock.method(globalThis, "fetch", async () =>
    assert.fail("Réseau interdit"),
  );
  const teardown: (() => Promise<void>)[] = [];
  t.after(async () => {
    for (const cleanup of teardown) await cleanup();
  });
  await createStudioDatabase({ after: (cleanup) => teardown.push(cleanup) });
  const admin = { userId: randomUUID(), role: "admin" as const };
  const dir = await mkdtemp(join(tmpdir(), "studio-reserve-"));
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  teardown.unshift(() => db.end());
  t.after(() => rm(dir, { recursive: true, force: true }));
  Object.assign(process.env, {
    PACO_STORAGE: "local",
    PACO_LOCAL_STORAGE_DIR: dir,
    PACO_RENDER_OFFLINE: "true",
    PACO_PUBLISH_ENABLED: "false",
    PACO_EMAIL_ENABLED: "false",
    PACO_TIKTOK_ENABLED: "false",
    PACO_ASTRA_DAILY_BUDGET: "30",
    PACO_ASTRA_MONTHLY_BUDGET: "120",
    PACO_OPENAI_DAILY_USD: "5",
    PACO_OPENAI_MONTHLY_USD: "30",
    PACO_OPENAI_INCLUDED_USD: "100",
    PACO_OPENAI_INCLUDED_UNTIL: "2040-01-01",
    PACO_DAILY_BUDGET: "1",
    PACO_MONTHLY_BUDGET: "4",
    PACO_COST_PER_CHARACTER: "0.001",
    PACO_ELEVENLABS_CHARACTER_LIMIT: "42",
  });
  await db.query("insert into auth.users(id) values($1)", [admin.userId]);
  await db.query(
    "insert into studio.studio_members(user_id,role) values($1,'admin')",
    [admin.userId],
  );
  const prepare = (on: boolean) =>
    db.query("update studio.paco_settings set preparation=$1", [on]);
  await prepare(true);
  const tally = async () =>
    (await db.query("select label,request_key from studio.paco_costs")).rows;
  return { db, dir, admin, prepare, tally };
}
const writer: Writer = async (o) => {
  await o.reserve("astra", "script", 1);
  await o.settle("astra", "script", 1);
  const content = simulatedScripts("2032-12-24")[0].content;
  return { content, model: "fixture" };
};

test("Semaine · chaque décision éditoriale ouvre une réservation distincte, le dimanche exclut le rendu altéré", async (t) => {
  const { db, dir, admin, tally } = await isolated(t);
  await weeklyTick(friday, writer);
  await db.query(
    "update studio.paco_proposals set next_try='2033-01-03' where day<>$1",
    [monday],
  );
  // Use synthetic bytes solely as an internal file binding. No approval or slot.
  for (const action of ["correct", "replace", null] as const) {
    const job = await takeJob();
    assert.ok(
      job,
      (
        await db.query(
          "select reason from studio.paco_proposals where day=$1",
          [monday],
        )
      ).rows[0].reason,
    );
    const assetId = randomUUID(),
      versionId = job.version_id;
    const path = versionId + "/" + assetId + ".mp4",
      file = join(dir, assetId + ".mp4");
    const sha256 = createHash("sha256").update(assetId).digest("hex");
    await writeFile(file, assetId);
    await storeOutput(path, file);
    const technical = {
      ok: true,
      versionId,
      jobId: job.id,
      sha256,
      kit: manifestHash,
      fingerprint: action ? fingerprint(job.content) : "empreinte obsolète",
    };
    await db.query(
      `insert into studio.paco_assets(id,version_id,path,kind,sha256,duration_ms,technical,verified,test_only)
     values ($1,$2,$3,'export',$4,3200,$5,true,false)`,
      [assetId, versionId, path, sha256, technical],
    );
    await db.query(
      "update studio.paco_render_jobs set state='done',output_id=$2,lease_token=null,lease_until=null where id=$1",
      [job.id, assetId],
    );
    await weeklyTick(friday, writer);
    if (action) {
      await execute(
        admin,
        action === "correct"
          ? {
              action,
              assetId,
              versionId,
              instruction: "Raccourcis la relance.",
            }
          : { action, assetId, versionId },
      );
      await weeklyTick(friday, writer);
    } else {
      assert.equal(
        (
          await db.query(
            "select state from studio.paco_proposals where day=$1",
            [monday],
          )
        ).rows[0].state,
        "blocked",
      );
      // A stale readiness marker must not trump the actual render evidence.
      await db.query(
        "update studio.paco_proposals set state='ready',asset_id=$1 where day=$2",
        [assetId, monday],
      );
    }
  }
  const costs = await tally();
  assert.equal(costs.length, 3);
  assert.equal(new Set(costs.map((row) => row.label)).size, 1);
  assert.equal(new Set(costs.map((row) => row.request_key)).size, 3);
  await Promise.all([remind(monday, sunday), remind(monday, sunday)]);
  const { rows } = await db.query(
    "select ready,blocked,message from studio.paco_reminders",
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ready, 0);
  assert.equal(rows[0].blocked, 7);
  assert.match(rows[0].message, /export absent ou invalide/);
  assert.equal(
    (await db.query("select id from studio.paco_slots")).rowCount,
    0,
  );
});
test("Semaine · en suspension, aucun nouveau débit de rédaction ou de voix", async (t) => {
  const { db, prepare, tally } = await isolated(t);
  await weeklyTick(friday, async (o) => {
    await prepare(false);
    return writer(o);
  });
  assert.equal((await tally()).length, 0);
  assert.equal(
    (
      await db.query("select state from studio.paco_proposals where day=$1", [
        monday,
      ])
    ).rows[0].state,
    "blocked",
  );
  await prepare(true);
  await weeklyTick(friday, async (o) => {
    const content = simulatedScripts("2032-12-24")[1].content;
    await o.reserve("astra", "script", 1);
    await o.settle("astra", "script", 1);
    return { content, model: "fixture" };
  });
  await prepare(false);
  assert.equal(await takeJob(), null);
  await prepare(true);
  const job = await takeJob();
  assert.ok(job);
  await prepare(false);
  await assert.rejects(chargeVoice(job, 1, "pause"), /suspendue/);
  assert.equal((await tally()).length, 1);
});
test("Semaine · la perte du bail après réservation n’autorise aucune répétition", async (t) => {
  const { db, tally } = await isolated(t);
  await weeklyTick(friday, async (o) => {
    const out = await writer(o);
    await db.query(
      "update studio.paco_proposals set lease_until=$1 where day=$2",
      [friday, monday],
    );
    return out;
  });
  assert.equal((await tally()).length, 1);
  assert.equal(await takeJob(), null);
  assert.equal(
    (
      await db.query("select state from studio.paco_proposals where day=$1", [
        monday,
      ])
    ).rows[0].state,
    "blocked",
  );
});
