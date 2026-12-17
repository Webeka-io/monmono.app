import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { catalogue, collectionId } from "@/lib/library/catalogue";
import { filesPresent, libraryFingerprint } from "@/lib/library/release";
import { emptyData } from "@/lib/model";
import {
  videoAction,
  videoCatalogue,
  readVideoProgress,
  videoMedia,
  eligibleVideos,
} from "@/lib/video-access";
import { testBytes, testDossier, testMedia } from "./video-fixture";
import { createStudioDatabase } from "./studio-database";
import { transaction } from "@/lib/studio/db";
import {
  exportExists,
  posterExists,
  storeOutput,
  localStorageEnabled,
} from "@/lib/studio/storage";

test("Mes vidéos · contrôle des empreintes du master et de la miniature", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "video-poster-"));
  const old = process.env;
  process.env = { ...old, PACO_STORAGE: "local", PACO_LOCAL_STORAGE_DIR: dir };
  t.after(async () => {
    process.env = old;
    await rm(dir, { recursive: true, force: true });
  });
  assert.ok(localStorageEnabled());
  const media = testMedia(testDossier(catalogue[12]), randomUUID());
  const tmp = join(dir, "test");
  for (const path of [media.master.path, media.poster]) {
    await writeFile(tmp, testBytes(path));
    await storeOutput(path, tmp);
  }
  assert.equal(await filesPresent(media), true);
  assert.equal(await exportExists(media.poster), false);
  assert.equal(
    await posterExists(media.master.path, media.master.sha256),
    false,
  );
  await writeFile(join(dir, "paco-exports", media.poster), "tampered");
  assert.equal(await filesPresent(media), false);
});

async function publish(
  db: Client,
  admin: string,
  user: Parameters<typeof videoMedia>[0],
  brief: (typeof catalogue)[number],
  revision: number,
) {
  await db.query(
    "insert into studio.paco_library_items(id,collection_id,brief,priority) values($1,$2,$3,1) on conflict(id) do nothing",
    [brief.id, collectionId, brief],
  );

  const version = randomUUID();
  const d = testDossier(brief);
  const m = testMedia(d, version);
  const model = "gpt-6.3-astra";
  const hash = libraryFingerprint(d, m, model);
  await db.query(
    "insert into studio.paco_library_versions(id,episode_id,revision,dossier,model,media,test_only,fingerprint) values($1,$2,$3,$4,$5,$6,false,$7)",
    [version, brief.id, revision, d, model, m, hash],
  );
  const ref = { id: brief.id, version };
  await assert.rejects(videoMedia(user, ref, "question"), { status: 403 });
  const {
    rows: [review],
  } = await db.query(
    "insert into studio.paco_library_reviews(user_id,version_id,fingerprint,sources,scene,rights) values($1,$2,$3,true,true,true) returning id",
    [admin, version, hash],
  );
  await db.query(
    "insert into studio.paco_library_decisions(user_id,version_id,decision,review_id) values($1,$2,'approve',$3)",
    [admin, version, review.id],
  );
  await db.query(
    "update studio.paco_library_items set current_id=$1,published_id=$1,published_at=now(),state='approved' where id=$2",
    [version, brief.id],
  );
  return ref;
}

test("Mes vidéos · isolement, reprise, quota unique, retrait et historique", async (t) => {
  await createStudioDatabase(t);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  const old = process.env.PACO_APP_ENABLED;
  process.env.PACO_APP_ENABLED = "true";
  t.after(() => {
    if (old === undefined) delete process.env.PACO_APP_ENABLED;
    else process.env.PACO_APP_ENABLED = old;
  });
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2032-03-01") });
  const user = {
    userId: randomUUID(),
    plan: "pilot" as const,
    profile: { ...emptyData().profile, ready: true },
  };
  const other = { ...user, userId: randomUUID() };
  const admin = randomUUID();
  const brief = catalogue[9];
  await db.connect();
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    throw Error("Réseau interdit");
  });
  let billed = 0;
  const reserve = async () => {
    billed++;
    return {
      commit: async () => {},
      release: async () => {
        billed--;
      },
    };
  };
  try {
    await db.query("insert into auth.users(id) values($1),($2),($3)", [
      user.userId,
      other.userId,
      admin,
    ]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [admin],
    );
    const ref = await publish(db, admin, user, brief, 1);
    assert.equal((await videoCatalogue(user)).videos.length, 0);
    await db.query("update studio.paco_library set enabled=true");
    assert.equal((await videoCatalogue(user)).videos.length, 1);
    const seenForPush = async () =>
      (await eligibleVideos(user.userId, user.plan, user.profile))[0].seen;
    assert.equal(await seenForPush(), false);
    const free = { ...user, plan: "free" as const };
    assert.ok((await videoMedia(free, ref, "question")).sha256);
    await assert.rejects(
      videoAction(free, { action: "retry", choice: 0, ...ref }, reserve),
      { status: 403 },
    );
    for (const part of ["correction", "master", "poster"] as const)
      await assert.rejects(videoMedia(user, ref, part), { status: 403 });
    assert.ok((await videoMedia(user, ref, "question")).sha256);
    const watch = {
      action: "watch" as const,
      ...ref,
      position: 2100,
      ended: false,
      part: "question" as const,
    };
    await videoAction(user, watch, reserve);
    assert.equal(await seenForPush(), true);
    assert.equal((await videoCatalogue(user)).videos[0].seen, false);
    assert.equal(
      (await videoAction(user, { action: "play", ...ref }, reserve)).position,
      2100,
    );
    t.mock.timers.tick(30000);
    assert.equal(
      (await videoAction(user, { action: "play", ...ref }, reserve)).part,
      "question",
    );
    await assert.rejects(
      videoAction(user, { action: "answer", ...ref, choice: 2 }, reserve),
      { status: 403 },
    );
    assert.equal(billed, 0);
    const submit = () =>
      videoAction(user, { action: "answer", ...ref, choice: 1 }, reserve);
    const responses = await Promise.all([submit(), submit(), submit()]);
    assert.ok(
      responses.every((r) => r.part === "correction" && r.result?.correct),
    );
    assert.equal(billed, 1);
    assert.equal(await seenForPush(), true);
    assert.equal((await videoCatalogue(user)).videos[0].seen, false);
    await assert.rejects(
      videoAction(user, { action: "answer", ...ref, choice: 0 }, reserve),
      { status: 403 },
    );
    await assert.rejects(videoAction(user, watch, reserve), { status: 403 });
    assert.equal(
      (await videoAction(free, { action: "retry", ...ref }, reserve)).part,
      "question",
    );
    assert.ok((await videoMedia(free, ref, "question")).sha256);
    assert.equal(
      (await videoAction(free, { action: "retry", ...ref, choice: 0 }, reserve))
        .result?.correct,
      false,
    );
    assert.equal(
      (await videoAction(free, { action: "play", ...ref }, reserve)).result
        ?.correct,
      true,
    );
    assert.equal(billed, 1);
    assert.ok((await videoMedia(user, ref, "correction")).sha256);
    await assert.rejects(videoMedia(other, ref, "correction"), { status: 403 });
    await videoAction(
      user,
      {
        ...watch,
        position: responses[0].duration,
        part: "correction",
        ended: true,
      },
      reserve,
    );
    await videoAction(user, { action: "goal", ...ref }, reserve);
    await videoAction(
      user,
      { action: "feeling", ...ref, feeling: "help" },
      reserve,
    );
    const [tracked] = (await videoCatalogue(user)).videos;
    assert.ok(
      tracked.seen &&
        tracked.saved &&
        tracked.goal &&
        tracked.answered &&
        tracked.feeling === "help",
    );
    assert.equal(billed, 1);
    assert.ok(
      (await eligibleVideos(user.userId, user.plan, user.profile))[0].seen,
    );
    assert.equal((await readVideoProgress(other.userId)).length, 0);
    await transaction(async (sql) => {
      await sql.query("select set_config('studio.video_user',$1,true)", [
        other.userId,
      ]);
      assert.equal(
        (await sql.query("select * from studio.paco_video_progress")).rowCount,
        0,
      );
    });
    for (const scope of ["worker", "make"] as const)
      await assert.rejects(
        transaction(
          (db) => db.query("select * from studio.paco_video_progress"),
          scope,
        ),
        { code: "42501" },
      );
    const replacement = await publish(db, admin, user, brief, 2);
    await assert.rejects(videoMedia(user, ref, "correction"), { status: 403 });
    assert.equal(
      (await videoAction(user, { action: "play", ...replacement }, reserve))
        .part,
      "question",
    );
    const past = await readVideoProgress(user.userId);
    assert.equal(past[0].version_id, ref.version);
    assert.equal(past[0].correct, true);
    await db.query(
      "update studio.paco_library_items set published_id=null,published_at=null",
    );
    await assert.rejects(videoMedia(user, replacement, "question"), {
      status: 403,
    });
    await db.query("delete from auth.users where id=$1", [user.userId]);
    assert.deepEqual(await readVideoProgress(user.userId), []);
    assert.equal(requests, 0);
  } finally {
    await db.end();
  }
});

test("Mes vidéos · douze défis en base, tous les choix après 30 s sans correction", async (t) => {
  await createStudioDatabase(t);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  const old = process.env.PACO_APP_ENABLED;
  process.env.PACO_APP_ENABLED = "true";
  t.after(() => {
    if (old === undefined) delete process.env.PACO_APP_ENABLED;
    else process.env.PACO_APP_ENABLED = old;
  });
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2032-03-01") });
  const admin = randomUUID();
  const students = Array.from({ length: 3 }, () => ({
    userId: randomUUID(),
    profile: { ...emptyData().profile, ready: true },
    plan: "premium" as const,
  }));
  let billed = 0,
    expected = 0;
  const reserve = async () => ({
    commit: async () => {
      billed++;
    },
    release: async () => {},
  });
  await db.connect();
  try {
    await db.query("insert into auth.users(id) select unnest($1::uuid[])", [
      [admin, ...students.map((s) => s.userId)],
    ]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [admin],
    );
    await db.query("update studio.paco_library set enabled=true");
    const cases = catalogue.filter((c) => c.format === "defi");
    assert.equal(cases.length, 12);
    for (const brief of cases) {
      const d = testDossier(brief);
      assert.equal(d.format, "defi");
      const ref = await publish(db, admin, students[0], brief, 1);
      for (const [choice, label] of d.choices.entries()) {
        const user = students[choice];
        const open = () =>
          videoAction(user, { action: "play", ...ref }, reserve);
        const first = await open();
        assert.equal(first.part, "question");
        t.mock.timers.tick(30000);
        assert.deepEqual(await open(), first);
        await assert.rejects(videoMedia(user, ref, "correction"), {
          status: 403,
        });
        const submit = () =>
          videoAction(user, { action: "answer", choice, ...ref }, reserve);
        const result = await submit();
        assert.deepEqual(result, await submit());
        assert.equal(result.part, "correction");
        assert.equal(result.result?.choice, label);
        assert.equal(result.result?.feedback, d.feedback[choice]);
        assert.equal(result.result?.correct, choice === d.answer);
        assert.ok((await videoMedia(user, ref, "correction")).sha256);
        assert.equal(billed, ++expected);
      }
    }
    const free = { ...students[0], plan: "free" as const };
    const today = await videoCatalogue(free);
    assert.equal(today.videos.length, 1);
    const blocked = (await videoCatalogue(students[0])).videos.find(
      (v) => v.id !== today.videos[0].id,
    )!;
    await assert.rejects(videoMedia(free, blocked, "question"), {
      status: 403,
    });
    await assert.rejects(
      videoAction(
        free,
        { action: "play", id: blocked.id, version: blocked.version },
        reserve,
      ),
      { status: 403 },
    );
    t.mock.timers.tick(86400000);
    assert.notEqual(
      (await videoCatalogue(free)).videos[0].id,
      today.videos[0].id,
    );
    const { rows } = await db.query(
      "select count(*)::int attempts, count(*) filter(where correct)::int successes from studio.paco_video_progress",
    );
    assert.deepEqual(rows, [{ attempts: expected, successes: 12 }]);
  } finally {
    await db.end();
  }
});
