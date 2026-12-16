import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtemp, rm, appendFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execute } from "@/lib/studio/operations";
import { snapshot } from "@/lib/studio/snapshot";
import { localMedia } from "@/lib/studio/storage";
import { processJob, takeJob } from "../worker/jobs";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { fixtureContent, makeFixture } from "./studio-make-fixture";
import { StudioError } from "@/lib/studio/db";
import { checkStudioAccess } from "@/lib/studio/connection-check";
import { fingerprint } from "@/lib/studio/fingerprint";
import type { Member } from "@/lib/studio/admin";
import type { Version } from "@/lib/studio/types";

type Role =
  | "anon"
  | "authenticated"
  | "service_role"
  | "paco_admin"
  | "paco_worker"
  | "paco_make";
const denied = { code: "42501" };
async function database(t: TestContext, run: (sql: Client) => Promise<void>) {
  await createStudioDatabase(t);
  const sql = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await sql.connect();
  let requests = 0;
  t.mock.method(globalThis, "fetch", async () => {
    requests++;
    throw new Error("Appel externe inattendu");
  });
  try {
    await run(sql);
  } finally {
    await sql.end();
  }
  assert.equal(requests, 0);
}

test("Studio · contrôle de connexion avec le rôle applicatif", async (t) =>
  database(t, async (sql) => {
    assert.equal(await checkStudioAccess(), false);
    const user = randomUUID();
    await sql.query("insert into auth.users(id) values ($1)", [user]);
    await sql.query(
      "insert into studio.studio_members(user_id,role) values ($1,'editor')",
      [user],
    );
    assert.equal(await checkStudioAccess(), false);
    await sql.query(
      "update studio.studio_members set role='admin' where user_id=$1",
      [user],
    );
    assert.equal(await checkStudioAccess(), true);
  }));

test("Studio · privilèges SQL, RLS et versions immuables", async (t) =>
  database(t, async (sql) => {
    const fixture = await makeFixture(t, "2032-01-03");

    // Test grants exist only in this connection's rolled back transaction.
    async function asRole(
      role: Role,
      fn: () => Promise<void>,
      extraGrant?: string,
    ) {
      await sql.query("begin");
      try {
        if (extraGrant) await sql.query(extraGrant);
        await sql.query("set local role " + role);
        await fn();
      } finally {
        await sql.query("rollback");
      }
    }

    await t.test(
      "Toutes les tables techniques ont RLS et sont hors de portée d’un compte Supabase ordinaire",
      async () => {
        const result = await sql.query(
          "select tablename,rowsecurity from pg_tables where schemaname='studio'",
        );
        assert.ok(result.rows.length >= 20);
        assert.ok(result.rows.every((row) => row.rowsecurity));
        for (const role of ["anon", "authenticated", "service_role"] as const) {
          await assert.rejects(
            asRole(role, async () => {
              await sql.query("select * from studio.paco_versions");
            }),
            denied,
          );
          await assert.rejects(
            asRole(role, async () => {
              await sql.query(
                "insert into studio.studio_members(user_id,role) values($1,'admin')",
                [randomUUID()],
              );
            }),
            denied,
          );
        }
        const grants =
          "grant usage on schema studio to anon,authenticated; grant select on all tables in schema studio to anon,authenticated; grant insert on studio.studio_members to authenticated";
        for (const role of ["anon", "authenticated"] as const) {
          await asRole(
            role,
            async () => {
              for (const table of [
                "studio_members",
                "paco_versions",
                "paco_approvals",
                "paco_assets",
                "paco_deliveries",
              ]) {
                const rows = await sql.query("select * from studio." + table);
                assert.deepEqual(rows.rows, [], table);
              }
            },
            grants,
          );
        }
        const ordinary = randomUUID();
        await sql.query("insert into auth.users(id) values($1)", [ordinary]);
        await assert.rejects(
          asRole(
            "authenticated",
            async () => {
              await sql.query(
                "insert into studio.studio_members(user_id,role) values($1,'admin')",
                [ordinary],
              );
            },
            grants,
          ),
          denied,
        );
      },
    );

    await t.test(
      "Les rôles serveur ne se substituent pas aux autres services",
      async () => {
        for (const role of ["paco_make", "paco_worker"] as const) {
          for (const query of [
            "update studio.paco_settings set enabled=true",
            "update studio.studio_members set role='admin'",
            "update studio.paco_approvals set revoked_at=now()",
          ])
            await assert.rejects(
              asRole(role, async () => {
                await sql.query(query);
              }),
              denied,
            );
        }
        for (const query of [
          "update studio.paco_versions set content='{}'",
          "delete from studio.paco_versions",
          "update studio.paco_reviews set user_id=gen_random_uuid()",
          "update studio.paco_approvals set fingerprint='replaced'",
          "delete from studio.paco_events",
          "insert into studio.paco_runs(run_id,day,action) values('unauthorized',current_date,'skip')",
        ])
          await assert.rejects(
            asRole("paco_admin", async () => {
              await sql.query(query);
            }),
            denied,
          );
        await assert.rejects(
          asRole("paco_worker", async () => {
            await sql.query(
              "update studio.paco_assets set sha256=repeat('a',64) where id=$1",
              [fixture.assetId],
            );
          }),
          /export_locked/,
        );
        await assert.rejects(
          asRole("paco_admin", async () => {
            await sql.query(
              `insert into studio.paco_assets(version_id,path,kind,sha256,duration_ms)
        values ($1,$2,'export',$3,12000)`,
              [
                fixture.versionId,
                randomUUID() + "/" + randomUUID() + ".mp4",
                fixture.sha256,
              ],
            );
          }),
          { code: "23505" },
        );
      },
    );

    await t.test(
      "Politique SQL de Storage dans un schéma local minimal, même avec une autre politique permissive",
      async () => {
        // Supabase's Storage API is absent from template0. Run the exact conditional
        // migration against its table contract, exercising real PostgreSQL RLS.
        await sql.query(`create schema storage;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(bucket_id text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to anon, authenticated;
      grant select,insert,update,delete on storage.objects to anon,authenticated;
      create policy another_app on storage.objects to anon,authenticated using(true) with check(true);
      insert into storage.objects values ('paco-exports'),('paco-imports'),('outside-studio');`);
        const migration = readFileSync(
          "supabase/migrations/20261216000100_studio.sql",
          "utf8",
        );
        const start = migration.lastIndexOf("do $$");
        assert.ok(start > 0);
        await sql.query(migration.slice(start));
        assert.deepEqual(
          (
            await sql.query(
              "select id from storage.buckets where not public and file_size_limit=95000000 order by id",
            )
          ).rows,
          [{ id: "paco-exports" }, { id: "paco-imports" }],
        );
        for (const role of ["anon", "authenticated"] as const) {
          await asRole(role, async () => {
            assert.deepEqual(
              (await sql.query("select * from storage.objects")).rows,
              [{ bucket_id: "outside-studio" }],
            );
            assert.equal(
              (
                await sql.query(
                  "delete from storage.objects where bucket_id like 'paco-%'",
                )
              ).rowCount,
              0,
            );
          });
          for (const bucket of ["paco-exports", "paco-imports"]) {
            await assert.rejects(
              asRole(role, async () => {
                await sql.query("insert into storage.objects values ($1)", [
                  bucket,
                ]);
              }),
              denied,
            );
          }
        }
      },
    );
  }));

test("Studio · contrôles d’accès, révisions et réconciliation par les commandes administratives", async (t) =>
  database(t, async (sql) => {
    const sample = await makeFixture(t, "2032-01-03");
    const admin: Member = { userId: sample.userId, role: "admin" };
    const editor: Member = { userId: randomUUID(), role: "editor" };
    const student: Member = { userId: randomUUID(), role: "editor" };
    await sql.query("insert into auth.users(id) values($1),($2)", [
      editor.userId,
      student.userId,
    ]);
    await sql.query(
      "insert into studio.studio_members(user_id,role) values($1,'editor')",
      [editor.userId],
    );
    const current = async (id: string) => {
      const row = (
        await sql.query<Version>(
          "select v.* from studio.paco_episodes e join studio.paco_versions v on e.current_version_id=v.id where e.id=$1",
          [id],
        )
      ).rows[0];
      assert.ok(row);
      assert.equal(row.fingerprint, fingerprint(row.content));
      return row;
    };

    await t.test(
      "L’éditeur prépare une semaine mais ne peut pas se promouvoir. Une ancienne identité ne suffit pas",
      async () => {
        const plan = { action: "plan", count: 7 } as const;
        await assert.rejects(execute(student, plan), StudioError);
        await assert.rejects(snapshot(student), { status: 403 });
        await assert.rejects(execute({ ...editor, role: "admin" }, plan), {
          status: 403,
        });
        await assert.rejects(
          execute(editor, {
            action: "member",
            userId: editor.userId,
            role: "admin",
          }),
          { status: 403 },
        );
        await assert.rejects(
          execute(editor, { action: "settings", paused: false, enabled: true }),
          { status: 403 },
        );
        await assert.rejects(
          execute(editor, { action: "approve", reviewIds: [sample.reviewId] }),
          { status: 403 },
        );
        await execute(editor, plan);
        const home = await snapshot(editor);
        assert.equal(home.settings.live, false);
        assert.equal(home.episodes.length, 8);
        assert.equal(home.reviews.length, 0);
        assert.deepEqual(home.events, []);
        assert.deepEqual(home.metrics, []);
        const rows = home.versions.filter(
          (v) => v.created_by === editor.userId,
        );
        assert.equal(rows.length, 7);
        assert.equal(new Set(rows.map((v) => v.fingerprint)).size, 7);
        assert.ok(
          rows.every(
            (v) =>
              v.content.rights === "pending" &&
              v.content.youtube.made_for_kids === null,
          ),
        );
      },
    );

    await t.test(
      "Une révision retire le créneau et l’accord. Restaurer l’original crée une version distincte",
      async () => {
        const { episodeId, versionId, content } = sample;
        const revised = {
          ...content,
          instagram: { caption: "Tu l’avais repéré ?" },
        };
        const save = { action: "save", versionId, content: revised } as const;
        await assert.rejects(execute(editor, save), { status: 403 });
        await sql.query(
          `insert into studio.tiktok_consents(version_id,day,account_id,username,sha256,settings,user_id,proof)
      values ($1,'2032-01-03','test','local',$2,'{}',$3,'test')`,
          [versionId, sample.sha256, admin.userId],
        );
        await execute(admin, save);
        await assert.rejects(execute(admin, save), { status: 409 });
        const v2 = await current(episodeId);
        assert.equal(v2.revision, 2);
        assert.deepEqual(v2.content, revised);
        const after = await snapshot(admin);
        assert.ok(
          after.approvals.find((a) => a.id === sample.approvalId)?.revoked_at,
        );
        assert.ok(!after.slots.some((s) => s.id === sample.slotId));
        assert.ok(!after.deliveries.some((d) => d.slot_id === sample.slotId));
        assert.equal(
          (
            await sql.query(
              "select * from studio.tiktok_consents where revoked_at is null",
            )
          ).rowCount,
          0,
        );
        await execute(editor, { action: "restore", versionId });
        const restored = await current(episodeId);
        assert.equal(restored.revision, 3);
        assert.notEqual(restored.id, versionId);
        assert.deepEqual(restored.content, content);
        assert.notEqual(restored.fingerprint, v2.fingerprint);
        assert.equal(
          (
            await sql.query(
              "select * from studio.paco_versions where episode_id=$1",
              [episodeId],
            )
          ).rowCount,
          3,
        );
        await assert.rejects(
          execute(admin, { action: "approve", reviewIds: [sample.reviewId] }),
          StudioError,
        );
      },
    );

    await t.test(
      "Retrait explicite avant diffusion et refus de modifier un épisode gelé",
      async () => {
        const active = await makeFixture(t, "2032-02-01");
        await execute(admin, {
          action: "revoke",
          approvalId: active.approvalId,
        });
        const clean = await snapshot(admin);
        assert.ok(!clean.slots.some((s) => s.id === active.slotId));
        assert.ok(
          clean.approvals.find((a) => a.id === active.approvalId)?.revoked_at,
        );

        const locked = await makeFixture(t, "2032-03-04");
        await sql.query(
          "update studio.paco_slots set frozen_at=now() where id=$1",
          [locked.slotId],
        );
        await assert.rejects(
          sql.query("delete from studio.paco_slots where id=$1", [
            locked.slotId,
          ]),
          /slot_frozen/,
        );
        await assert.rejects(
          execute(admin, {
            action: "save",
            versionId: locked.versionId,
            content: { ...locked.content, objective: "Objectif changé" },
          }),
          { status: 409 },
        );
        await assert.rejects(
          execute(admin, { action: "revoke", approvalId: locked.approvalId }),
          { status: 409 },
        );
        assert.equal((await current(locked.episodeId)).id, locked.versionId);
        const home = await snapshot(admin);
        assert.ok(home.slots.find((s) => s.id === locked.slotId)?.frozen_at);
        assert.equal(
          home.approvals.find((a) => a.id === locked.approvalId)?.revoked_at,
          null,
        );
      },
    );

    await t.test(
      "Le réarmement est ciblé et nécessite une absence vérifiée. Le CSV est rattaché à une publication",
      async () => {
        const sample = await makeFixture(t, (await snapshot(admin)).today);
        await sql.query(
          "update studio.paco_slots set frozen_at=now() where id=$1",
          [sample.slotId],
        );
        await sql.query(
          "update studio.paco_deliveries set state='claimed' where slot_id=$1",
          [sample.slotId],
        );
        await sql.query(
          "update studio.paco_deliveries set state='unknown' where slot_id=$1 and platform='instagram'",
          [sample.slotId],
        );
        await sql.query(
          "update studio.paco_deliveries set state='submitted',external_id='ABCDEFGHIJK' where slot_id=$1 and platform='youtube'",
          [sample.slotId],
        );
        const deliveries = (await snapshot(admin)).deliveries.filter(
          (d) => d.slot_id === sample.slotId,
        );
        const ig = deliveries.find((d) => d.platform === "instagram")!;
        const yt = deliveries.find((d) => d.platform === "youtube")!;
        const rearm = { action: "rearm", deliveryId: ig.id } as const;
        await assert.rejects(execute(admin, rearm), StudioError);
        await assert.rejects(execute(editor, rearm), { status: 403 });
        await execute(admin, {
          action: "verify",
          deliveryId: ig.id,
          result: "absent",
          externalId: "",
          link: "",
        });
        const state = async (id: string) =>
          (await snapshot(admin)).deliveries.find((d) => d.id === id)!;
        assert.equal((await state(ig.id)).state, "failed_before_send");
        await execute(admin, rearm);
        const ready = await state(ig.id);
        assert.equal(ready.state, "pending");
        assert.ok(ready.rearmed_at);
        await assert.rejects(execute(admin, rearm), StudioError);
        assert.equal((await state(yt.id)).state, "submitted");
        const verify = {
          action: "verify",
          deliveryId: yt.id,
          result: "published",
          externalId: "ABCDEFGHIJK",
          link: "https://www.youtube.com/shorts/ABCDEFGHIJK",
        } as const;
        await assert.rejects(
          execute(admin, {
            ...verify,
            link: "https://example.test/shorts/ABCDEFGHIJK",
          }),
          StudioError,
        );
        await execute(admin, verify);
        assert.equal((await state(yt.id)).state, "published");
        await assert.rejects(
          execute(admin, { action: "rearm", deliveryId: yt.id }),
          StudioError,
        );
        await assert.rejects(
          sql.query(
            "update studio.paco_deliveries set state='pending' where id=$1",
            [yt.id],
          ),
          /invalid_delivery_transition|publication_locked/,
        );

        const csv =
          "platform,external_id,collected_at,views,retention,reactions,shares,comments,clicks\n" +
          "youtube,ABCDEFGHIJK," +
          new Date().toISOString() +
          ",20,,3,,0,";
        await assert.rejects(execute(editor, { action: "metrics", csv }), {
          status: 403,
        });
        await assert.rejects(
          execute(admin, {
            action: "metrics",
            csv: csv + "\nyoutube,NO_SUCH_ID_,2026-01-02T00:00:00Z,6,,,,,",
          }),
          StudioError,
        );
        assert.equal((await snapshot(admin)).metrics.length, 0);
        await execute(admin, { action: "metrics", csv });
        const metrics = (await snapshot(admin)).metrics;
        assert.equal(metrics.length, 1);
        assert.equal(metrics[0].external_id, "ABCDEFGHIJK");
        assert.equal(metrics[0].platform, "youtube");
        assert.equal(metrics[0].views, 20);
        assert.equal(metrics[0].comments, 0);
        assert.equal(metrics[0].retention, null);
        assert.equal(metrics[0].clicks, null);
        assert.ok(metrics[0].source);
      },
    );

    await t.test(
      "Un éditeur révoqué ne peut plus consulter ni enregistrer",
      async () => {
        await execute(admin, {
          action: "member",
          userId: editor.userId,
          role: "remove",
        });
        await assert.rejects(snapshot(editor), { status: 403 });
        await assert.rejects(
          execute(editor, {
            action: "create",
            rubric: "defi",
            topic: "Ancien accès",
          }),
          StudioError,
        );
      },
    );
  }));

test(
  "Studio · du MP4 à la validation, au calendrier et au refus d’un fichier altéré",
  {
    skip: spawnSync("ffmpeg", ["-version"]).status !== 0 && "FFmpeg requis",
  },
  async (t) =>
    database(t, async (sql) => {
      const dir = await mkdtemp(join(tmpdir(), "studio-import-admin-"));
      const local = {
        PACO_LOCAL_STORAGE_DIR: dir,
        PACO_STORAGE: "local",
        PACO_PUBLISH_ENABLED: "false",
      };
      for (const [key, value] of Object.entries(local)) {
        const old = process.env[key];
        t.after(() => {
          if (old === undefined) delete process.env[key];
          else process.env[key] = old;
        });
        process.env[key] = value;
      }
      t.after(() => rm(dir, { recursive: true, force: true }));
      const year = new Date().getUTCFullYear() + 1;
      const occupied = year + "-01-31";
      const { userId } = await makeFixture(t, occupied);
      const admin: Member = { userId, role: "admin" };
      const original = fixtureContent();
      const content = { ...original, topic: "L’observation à distance" };
      const created = await execute(admin, {
        action: "create",
        topic: content.topic,
        rubric: "defi",
      });
      const version = async () => {
        const row = (await snapshot(admin)).episodes.find(
          (e) => e.id === created.episodeId,
        );
        assert.ok(row);
        return row.current_version_id;
      };
      await execute(admin, {
        action: "save",
        versionId: await version(),
        content,
      });
      const versionId = await version();

      // Short input synthesized inside the isolated test. Neither a reference
      // asset nor a generated demonstration enters the application database.
      const path = join(dir, "input.mp4");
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
          "sine=frequency=790:sample_rate=48000",
          "-t",
          "3.2",
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-c:a",
          "aac",
          "-ac",
          "2",
          path,
        ],
        { env: { NODE_ENV: "test", PATH: process.env.PATH } },
      );
      const bytes = readFileSync(path);
      const upload = await execute(admin, {
        action: "upload",
        size: bytes.length,
        versionId,
      });
      assert.ok(upload.url && upload.assetId);
      const uploadResponse = await localMedia(
        new Request(new URL(upload.url, "http://127.0.0.1:3000"), {
          method: "PUT",
          body: bytes,
          headers: {
            "Content-Type": "video/mp4",
            "Content-Length": String(bytes.length),
          },
        }),
      );
      assert.equal(uploadResponse.status, 201);
      const start = { action: "import", assetId: upload.assetId } as const;
      await execute(admin, start);
      await assert.rejects(execute(admin, start), { status: 409 });
      const job = await takeJob();
      assert.ok(job && job.kind === "import" && job.version_id === versionId);
      assert.equal(await processJob(job), "done");
      const asset = (await snapshot(admin)).assets.find(
        (a) => a.version_id === versionId,
      );
      assert.ok(asset?.verified);
      const selection = { versionId, assetId: asset.id };
      const review = { action: "review", ...selection } as const;
      await assert.rejects(execute(admin, review), { status: 409 });
      const preview = await execute(admin, { action: "preview", ...selection });
      assert.ok(preview.url);
      const file = await localMedia(
        new Request(new URL(preview.url, "http://127.0.0.1:3000")),
      );
      assert.equal(file.status, 200);
      assert.equal(
        createHash("sha256")
          .update(Buffer.from(await file.arrayBuffer()))
          .digest("hex"),
        asset.sha256,
      );
      await assert.rejects(execute(admin, review), { status: 409 });
      await new Promise((resolve) =>
        setTimeout(resolve, asset.duration_ms + 50),
      );
      const { reviewId } = await execute(admin, review);
      assert.ok(reviewId);
      await assert.rejects(execute(admin, review), { status: 409 });
      await assert.rejects(
        execute(admin, {
          action: "approve",
          reviewIds: [reviewId, randomUUID()],
        }),
        StudioError,
      );
      assert.ok(
        !(await snapshot(admin)).approvals.some(
          (a) => a.version_id === versionId,
        ),
      );
      await execute(admin, { action: "approve", reviewIds: [reviewId] });
      const proof = (await snapshot(admin)).approvals.find(
        (a) => a.version_id === versionId,
      );
      assert.ok(proof);
      assert.equal(proof.sha256, asset.sha256);
      assert.equal(proof.fingerprint, fingerprint(content));
      const plan = (day: string) =>
        execute(admin, { action: "schedule", approvalId: proof.id, day });
      await assert.rejects(
        plan(occupied),
        (error) =>
          error instanceof StudioError ||
          (error as { code: string }).code === "23505",
      );
      const winter = year + "-01-21",
        summer = year + "-07-21";
      const slot = async () => {
        const row = (await snapshot(admin)).slots.find(
          (s) => s.version_id === versionId,
        );
        assert.ok(row);
        return row;
      };
      await plan(winter);
      const first = await slot();
      assert.equal(
        new Date(first.scheduled_at).toISOString(),
        winter + "T17:00:00.000Z",
      );
      await plan(summer);
      const moved = await slot();
      assert.equal(moved.id, first.id);
      assert.equal(
        new Date(moved.scheduled_at).toISOString(),
        summer + "T16:00:00.000Z",
      );
      const home = await snapshot(admin);
      assert.ok(!home.slots.some((s) => s.day === winter));
      assert.equal(
        home.deliveries.filter((d) => d.slot_id === first.id).length,
        3,
      );
      assert.doesNotMatch(
        JSON.stringify(home),
        /api\/studio-paco\/local-media|signature=|receipt_token/,
      );
      const key = (
        await sql.query("select path from studio.paco_assets where id=$1", [
          asset.id,
        ])
      ).rows[0].path;
      await appendFile(join(dir, "paco-exports", key), "altered");
      await assert.rejects(plan(winter), /empreinte/);
      assert.equal((await slot()).day, summer);
    }),
);
