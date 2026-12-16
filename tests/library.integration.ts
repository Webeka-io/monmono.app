import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { testDossier, testMedia, testBytes } from "./video-fixture";
import { catalogue } from "@/lib/library/catalogue";
import { administer } from "@/lib/library/admin";
import { released, libraryFingerprint } from "@/lib/library/release";
import { transaction } from "@/lib/studio/db";
import { storeOutput } from "@/lib/studio/storage";
import { creditWindow, billing, reserveCost } from "../worker/budget";
import { takeLibraryJob } from "../worker/library";
import { cycle } from "../worker/weekly";

test("Vidéothèque · concurrence, permissions, validation versionnée, restauration, reprise", async (t) => {
  await createStudioDatabase(t);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  const folder = await mkdtemp(join(tmpdir(), "library-test-"));
  const env = { ...process.env };
  Object.assign(process.env, {
    PACO_APP_ENABLED: "true",
    PACO_STORAGE: "local",
    PACO_LOCAL_STORAGE_DIR: folder,
  });
  t.after(async () => {
    process.env = env;
    await rm(folder, { recursive: true, force: true });
  });
  await db.connect();
  const admin = randomUUID(),
    editor = randomUUID();
  try {
    await db.query("insert into auth.users(id) values($1),($2)", [
      admin,
      editor,
    ]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin'),($2,'editor')",
      [admin, editor],
    );
    await assert.rejects(administer(editor, { action: "start" }), {
      status: 403,
    });
    const start = () => administer(admin, { action: "start" });
    await Promise.all([start(), start()]);
    const { snapshot } = await start();
    assert.equal(snapshot.items.length, 30);
    assert.equal(new Set(snapshot.items.map((i) => i.brief.id)).size, 30);
    const jobs = await Promise.all(
      Array.from({ length: 6 }, () => takeLibraryJob()),
    );
    assert.deepEqual(
      jobs
        .filter((j) => j != null)
        .map((j) => j.id)
        .sort(),
      [10, 13, 14, 29].map((i) => "paco-app-" + i),
    );
    const job = jobs.find((j) => j?.id === "paco-app-10")!;
    await db.query(
      "update studio.paco_library_items set lease_until=now()-interval '1 second' where id=$1",
      [job.id],
    );
    const resumed = await takeLibraryJob();
    assert.equal(resumed?.id, job.id);
    assert.notEqual(resumed?.lease_token, job.lease_token);
    for (const sql of [
      "update studio.paco_library_items set published_id=null",
      "update studio.paco_library set enabled=true",
      "delete from studio.paco_library_versions",
      "insert into studio.paco_library_reviews default values",
    ])
      await assert.rejects(
        transaction((c) => c.query(sql), "worker"),
        { code: "42501" },
      );
    const d = testDossier(catalogue[9]);
    const versionId = randomUUID(),
      m = testMedia(d, versionId),
      model = "gpt-6.3-astra";
    const hash = libraryFingerprint(d, m, model);
    for (const c of [m.master, m.question!, m.correction!]) {
      const file = join(folder, randomUUID());
      await writeFile(file, testBytes(c.path));
      await storeOutput(c.path, file);
    }
    const jpg = join(folder, "poster.jpg");
    await writeFile(jpg, testBytes(m.poster));
    await storeOutput(m.poster, jpg);
    await db.query(
      "insert into studio.paco_library_versions(id,episode_id,revision,dossier,model,media,test_only,fingerprint) values($1,$2,1,$3,$4,$5,false,$6)",
      [versionId, d.id, d, model, m, hash],
    );
    await db.query(
      "update studio.paco_library_items set current_id=$1,state='ready',lease_token=null where id=$2",
      [versionId, d.id],
    );
    const approve = () =>
      administer(admin, {
        action: "approve",
        versionIds: [versionId, versionId],
      });
    const read = () => transaction((c) => released(c, "2026-12-20"));
    assert.equal((await approve()).results?.[0].ok, false);
    await administer(admin, {
      action: "preview",
      versionId,
      segment: "question",
    });
    const sign = () =>
      administer(admin, {
        action: "review",
        versionId,
        sources: true,
        scene: true,
        rights: true,
      });
    await assert.rejects(sign(), { status: 409 });
    await administer(admin, {
      action: "preview",
      versionId,
      segment: "master",
    });
    await assert.rejects(sign(), { status: 409 });
    await db.query(
      "update studio.paco_library_previews set opened_at=now()-interval '3 minutes'",
    );
    await sign();
    const both = await Promise.all([approve(), approve()]);
    for (const result of both)
      assert.deepEqual(result.results, [{ ok: true, versionId }]);
    assert.equal((await read()).length, 0);
    await administer(admin, { action: "enable" });
    assert.equal((await read()).length, 1);
    const fork = await administer(admin, { action: "fork", versionId });
    assert.ok(fork.episodeId);
    assert.equal(
      (await administer(admin, { action: "fork", versionId })).episodeId,
      fork.episodeId,
    );
    assert.equal(
      (await db.query("select from studio.paco_approvals")).rowCount,
      0,
    );
    await administer(admin, { action: "unpublish", versionId });
    assert.equal((await read()).length, 0);
    await administer(admin, { action: "restore", versionId });
    assert.equal((await read()).length, 1);
    await administer(admin, { action: "suspend" });
    assert.equal((await read()).length, 0);
    await administer(admin, {
      action: "correct",
      versionId,
      instruction: "Montre le trottoir plus longtemps.",
    });
    await assert.rejects(
      administer(admin, {
        action: "reject",
        versionId,
        instruction: "Reprendre la scène.",
      }),
    );
    assert.equal((await approve()).results?.[0].ok, false);
    assert.equal((await db.query("select from studio.paco_slots")).rowCount, 0);
    assert.equal(
      (
        await db.query(
          "select from studio.paco_library_decisions where decision='approve'",
        )
      ).rowCount,
      1,
    );
  } finally {
    await db.end();
  }
});

test("Plafonds communs · aucune dépense par défaut, réservations concurrentes, mois français, résultat inconnu", async (t) => {
  await createStudioDatabase(t);
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
  });
  delete process.env.PACO_OPENAI_MONTHLY_USD;
  const time = new Date("2031-12-31T22:59Z");
  await assert.rejects(billing("week/a", time).reserve("astra", "script", 1));
  Object.assign(process.env, {
    PACO_ASTRA_DAILY_BUDGET: "4",
    PACO_ASTRA_MONTHLY_BUDGET: "5",
    PACO_SEARCH_DAILY_BUDGET: "3",
    PACO_SEARCH_MONTHLY_BUDGET: "4",
    PACO_OPENAI_INCLUDED_USD: "100",
    PACO_OPENAI_INCLUDED_UNTIL: "2040-01-01",
    PACO_OPENAI_DAILY_USD: "1",
    PACO_OPENAI_MONTHLY_USD: "1",
    PACO_DAILY_BUDGET: "1",
    PACO_MONTHLY_BUDGET: "1",
    PACO_ELEVENLABS_CHARACTER_LIMIT: "100",
  });
  const both = await Promise.allSettled(
    ["library/a", "week/b"].map((scope) =>
      billing(scope, time).reserve("astra", "script", 1),
    ),
  );
  assert.equal(both.filter((r) => r.status === "fulfilled").length, 1);
  const manual = billing("manual/abc", new Date("2031-12-31T23:00Z"));
  await manual.reserve("astra", "manual", 1);
  await manual.settle("astra", "manual", 1, {
    inputTokens: 1500,
    outputTokens: 20,
    model: "gpt-6.3-astra",
  });
  await assert.rejects(manual.reserve("astra", "manual", 1));
  await reserveCost("voice", "test", 0.01, time, { characters: 90 });
  await assert.rejects(
    reserveCost("voice", "test", 0.01, time, { characters: 3 }),
  );
  await assert.rejects(
    reserveCost("voice", "test2", 0.01, time, { characters: 11 }),
  );
  const { rows } = await transaction((db) =>
    db.query(
      "select estimate_usd::float as amount from studio.paco_costs where settled_at is not null",
    ),
  );
  assert.deepEqual(rows, [{ amount: 0.0128 }]);
});

test("Paris · passage à l’heure d’hiver, changement d’année et rappel configurable", () => {
  assert.equal(cycle(new Date("2026-10-25T08:59Z")).reminder, false);
  assert.equal(cycle(new Date("2026-10-25T09:00Z")).reminder, true);
  assert.equal(
    cycle(new Date("2026-10-25T09:00Z"), "08:15", "10:15").reminder,
    false,
  );
  assert.equal(cycle(new Date("2026-12-31T23:00Z")).monday, "2027-01-04");
});

test("Les plafonds du lot survivent au changement de mois et aux révisions", async (t) => {
  await createStudioDatabase(t);
  const env = { ...process.env };
  t.after(() => {
    process.env = env;
  });
  Object.assign(process.env, {
    PACO_ASTRA_DAILY_BUDGET: "100",
    PACO_ASTRA_MONTHLY_BUDGET: "1000",
    PACO_OPENAI_INCLUDED_USD: "100",
    PACO_OPENAI_INCLUDED_UNTIL: "2040-01-01",
    PACO_OPENAI_DAILY_USD: "100",
    PACO_OPENAI_MONTHLY_USD: "100",
    PACO_DAILY_BUDGET: "100",
    PACO_MONTHLY_BUDGET: "100",
    PACO_ELEVENLABS_CHARACTER_LIMIT: "100000",
  });
  await transaction(
    (db) =>
      db.query(`insert into studio.paco_costs(provider,request_key,created_at,reserved,label,characters,estimate_usd) values
 ('astra','a','2020-01-02',1,'library/paco-app-10',0,59.9),
 ('voice','b','2020-01-02',50,'library/paco-app-14',29999,0)`),
    "worker",
  );
  await assert.rejects(
    billing("library/paco-app-13/2").reserve("astra", "script", 1),
    /cumulé/,
  );
  await assert.rejects(
    reserveCost("voice", "c", 1, new Date(), {
      label: "library/paco-app-10",
      characters: 2,
    }),
    /cumulé/,
  );
});

test("Le crédit inclus doit être confirmé et non expiré avant chaque réservation", () => {
  const grant = {
    PACO_OPENAI_INCLUDED_USD: "100",
    PACO_OPENAI_INCLUDED_UNTIL: "2030-03-16",
  };
  assert.equal(creditWindow({}, new Date("2029-01-01")), null);
  assert.equal(creditWindow(grant, new Date("2030-03-15T12:00Z")), 100);
  assert.equal(creditWindow(grant, new Date("2030-03-15T23:59Z")), null);
  assert.equal(creditWindow(grant, new Date("2030-03-16")), null);
});
