import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { Client } from "pg";
import { POST as claim } from "@/app/api/studio-paco/make/v1/claim/route";
import { POST as result } from "@/app/api/studio-paco/make/v1/result/route";
import { makeClaim, type MakeServices } from "@/lib/studio/make-claim";
import { checkMakeDays, reconcileMake } from "@/lib/studio/make-reconcile";
import { accounts } from "@/lib/studio/types";
import { transaction } from "@/lib/studio/db";
import { createStudioDatabase } from "./studio-database";
import { makeFixture, fixtureContent } from "./studio-make-fixture";

const base = "https://www.monmono.app/api/studio-paco/make/v1/";
const fakeKey = randomBytes(32).toString("base64url");
const channels = ["instagram", "facebook", "youtube"] as const;
type Platform = (typeof channels)[number];
type Form = Record<string, string>;
function form(day: string, fields: Form = {}) {
  return {
    mode: "live",
    day,
    run_id: randomUUID(),
    instagram_id: accounts.instagram,
    facebook_id: accounts.facebook,
    youtube_id: accounts.youtube,
    tiktok: "off",
    ...fields,
  };
}
function request(fields: Form, token?: string) {
  return new Request(base + (token ? "result" : "claim"), {
    method: "POST",
    body: new URLSearchParams(fields),
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      ...(token
        ? { Authorization: "Bearer " + token }
        : { "X-Paco-Key": fakeKey }),
    },
  });
}

async function body(response: Response, expected = 200) {
  assert.equal(response.status, expected);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.headers.has("location"), false);
  const object = await response.json();
  assert.ok(object && !Array.isArray(object) && !("data" in object));
  assert.ok(!JSON.stringify(object).includes(fakeKey));
  return object;
}

test("Make · vraie base éphémère, routes et réservation simulée sans accès social", async (t) => {
  await createStudioDatabase(t);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL! });
  await db.connect();
  const originalFetch = globalThis.fetch;
  let externalRequests = 0;
  globalThis.fetch = async () => {
    externalRequests++;
    throw new Error("Accès réseau inattendu");
  };
  process.env.PACO_MAKE_KEY = fakeKey;
  process.env.PACO_STORAGE = "local";
  process.env.PACO_PUBLISH_ENABLED = "false";
  const urls =
    "https://testlocal.supabase.co/storage/v1/object/sign/paco-exports/";
  const services: MakeServices = {
    isLive: () => true,
    now: () => new Date("2030-01-15T17:00:00Z"),
    storageReady: async () => true,
    exportExists: async () => true,
    signExport: async (path) => urls + path + "?token=fake",
    origin: "https://testlocal.supabase.co",
    tiktokCandidate: async () => null,
  };
  const submit = async (data: Form, token: string, status = 200) =>
    body(await result(request(data, token)), status);
  async function simulate(data: Form, overrides: Partial<MakeServices> = {}) {
    const settings = {
      ...services,
      now: () => new Date(data.day + "T17:00:00Z"),
      ...overrides,
    };
    return body(await makeClaim(request(data), settings));
  }
  async function quotas() {
    return (
      await db.query(
        "select key,stamp,hits from studio.paco_limits order by key",
      )
    ).rows;
  }
  async function deliveries(slot: string) {
    const { rows } = await db.query(
      "select state,platform from studio.paco_deliveries where slot_id=$1",
      [slot],
    );
    return Object.fromEntries(rows.map((d) => [d.platform, d.state]));
  }
  const day = "2030-01-15";
  try {
    await t.test(
      "Précontrôle authentifié et aucun envoi via le handler local",
      async () => {
        // Freeze the IDs in the observed Make 9240027 contract independently
        // of the app constants used to assemble and verify requests.
        assert.deepEqual(accounts, {
          instagram: "17841453492455891", // @monmono.app
          facebook: "1431622363375808", // Mon Mono
          youtube: "UC25SIZ3ubsw0XqgJvDI9Kcw", // @mon-mono-app
        });
        const fields = form(day, { mode: "preflight" });
        const unconfigured = request(fields);
        unconfigured.headers.delete("X-Paco-Key");
        await body(await claim(unconfigured), 401);
        assert.equal(
          (await db.query("select * from studio.paco_checks")).rowCount,
          0,
        );
        const check = await body(await claim(request(fields)));
        assert.equal(check.contract, "paco.make.v1");
        assert.equal(check.run_id, fields.run_id);
        assert.equal(check.day, fields.day);
        assert.equal(check.action, "preflight");
        for (const key of [
          ...channels,
          "tiktok",
          "approval",
          "receipt_token",
        ]) {
          assert.equal(key in check, false);
        }
        assert.equal(check.checks.accounts, true);
        assert.equal(check.checks.schema, true);
        assert.equal(check.checks.write_performed, false);
        assert.ok(!("video_url" in check));
        assert.equal(
          (await db.query("select * from studio.paco_checks")).rowCount,
          1,
        );
        const disabled = await body(await claim(request(form(day))));
        assert.equal(disabled.action, "skip");
        assert.equal(
          (await db.query("select * from studio.paco_runs")).rowCount,
          0,
        );
        assert.equal(
          (await db.query("select * from studio.paco_attempts")).rowCount,
          0,
        );
        const missing = await simulate(
          form(day, { mode: "preflight", youtube_id: "" }),
        );
        assert.equal(missing.checks.youtube, false);
        assert.equal(missing.checks.schedule, true);
        assert.equal(missing.checks.instagram, true);
      },
    );

    const current = await makeFixture(t, day);
    await t.test(
      "Refus d’un mauvais compte, créneau, lot suspendu, export invalide ou lien altéré",
      async () => {
        const skipped = async (
          fields: Form,
          overrides: Partial<MakeServices>,
          reason: string,
        ) => {
          const answer = await simulate(form(day, fields), overrides);
          assert.equal(answer.action, "skip");
          assert.equal(answer.reason, reason);
          assert.ok(!("video_url" in answer));
        };
        await skipped({ instagram_id: "1" }, {}, "account_mismatch");
        await skipped({ youtube_id: "other" }, {}, "account_mismatch");
        await skipped(
          {},
          { now: () => new Date("2030-01-15T17:30:00Z") },
          "outside_schedule",
        );
        await skipped(
          {},
          { now: () => new Date("2030-01-16T17:00:00Z") },
          "outside_schedule",
        );
        await skipped({ day: "2030-01-12" }, {}, "no_approved_episode");
        await db.query("update studio.paco_settings set paused=true");
        await skipped({}, {}, "suspended");
        await db.query("update studio.paco_settings set paused=false");
        await skipped(
          {},
          { exportExists: async () => false },
          "export_unavailable",
        );
        await skipped(
          {},
          { signExport: async () => "https://example.test/other.mp4" },
          "export_unavailable",
        );
        const bad = await makeFixture(t, "2030-01-24", {
          ...fixtureContent(),
          rightsUntil: "2030-01-20",
        });
        await skipped({ day: "2030-01-24" }, {}, "invalid_approval");
        assert.equal((await deliveries(bad.slotId)).instagram, "pending");
        assert.equal(
          (await db.query("select * from studio.paco_attempts")).rowCount,
          0,
        );
      },
    );

    const requests = Array.from({ length: 20 }, () => form(day));
    const replies = await Promise.all(requests.map((data) => simulate(data)));
    const winners = replies.filter((reply) => reply.action === "publish");
    assert.equal(winners.length, 1);
    const winner = winners[0];
    const receipt = (
      platform: Platform,
      outcome: string,
      external_id = "",
      reply = winner,
    ) => ({
      day: reply.day,
      run_id: reply.run_id,
      delivery_id: reply[platform].delivery_id,
      platform,
      outcome,
      external_id,
    });

    await t.test(
      "20 claims concurrents, un seul épisode, jetons distincts et rejeu sans autorisation",
      async () => {
        assert.equal(winner.contract, "paco.make.v1");
        assert.equal(winner.approval, "approved");
        assert.equal(winner.video_url, urls + current.path + "?token=fake");
        assert.equal(winner.youtube.made_for_kids, false);
        assert.equal(winner.youtube.contains_synthetic_media, false);
        assert.ok(winner.instagram.caption.endsWith("#PermisB"));
        assert.equal(winner.tiktok.action, "skip");
        const hashes = await db.query(
          "select token_hash from studio.paco_attempts",
        );
        assert.equal(hashes.rowCount, 3);
        assert.equal(
          new Set(channels.map((p) => winner[p].receipt_token)).size,
          3,
        );
        for (const p of channels) {
          assert.equal(winner[p].account_id, accounts[p]);
          assert.match(winner[p].receipt_token, /^[\w-]{43,128}$/);
          assert.ok(
            !JSON.stringify(hashes.rows).includes(winner[p].receipt_token),
          );
          assert.equal(
            replies.filter((data) => data[p]?.action === "send").length,
            1,
          );
        }
        const again = await simulate(form(day, { run_id: winner.run_id }));
        assert.equal(again.reason, "duplicate_run");
        assert.ok(!("video_url" in again));
        assert.equal(
          replies.filter((reply) => reply.action === "skip").length,
          19,
        );
        const frozen = await db.query(
          "select frozen_at from studio.paco_slots where id=$1",
          [current.slotId],
        );
        assert.ok(frozen.rows[0].frozen_at);
      },
    );

    await t.test(
      "Mauvais jeton, destination croisée, identifiant invalide, reçu identique et conflit",
      async () => {
        const token = winner.instagram.receipt_token;
        const fields = receipt("instagram", "submitted", "12345678901234567");
        const before = await quotas();
        await submit(fields, randomBytes(32).toString("base64url"), 401);
        await submit(fields, winner.facebook.receipt_token, 401);
        await submit(
          { ...fields, delivery_id: winner.facebook.delivery_id },
          token,
          401,
        );
        await submit({ ...fields, platform: "facebook" }, token, 401);
        await submit({ ...fields, run_id: randomUUID() }, token, 401);
        await submit({ ...fields, day: "2030-01-16" }, token, 401);
        assert.deepEqual(
          await quotas(),
          before,
          "Un reçu non authentifié ou mal attribué ne consomme aucun quota",
        );
        await submit({ ...fields, external_id: "error" }, token, 422);
        await submit(receipt("instagram", "download_failed"), token, 422);
        const accepted = await Promise.all([
          submit(fields, token),
          submit(fields, token),
        ]);
        assert.deepEqual(accepted, [
          { ok: true, state: "submitted" },
          { ok: true, state: "submitted" },
        ]);
        await submit({ ...fields, external_id: "321" }, token, 409);
        await submit(receipt("instagram", "unknown"), token, 409);
        assert.equal((await deliveries(current.slotId)).instagram, "submitted");
      },
    );

    await t.test(
      "Soumission partielle, reprise YouTube seule, ancien reçu inutilisable",
      async () => {
        await submit(
          receipt("facebook", "submitted", "1431622363375808"),
          winner.facebook.receipt_token,
        );
        const failed = receipt("youtube", "download_failed");
        await submit(failed, winner.youtube.receipt_token);
        assert.deepEqual(await deliveries(current.slotId), {
          instagram: "submitted",
          facebook: "submitted",
          youtube: "failed_before_send",
        });
        assert.equal((await simulate(form(day))).action, "skip");
        await transaction((admin) =>
          admin.query(
            "update studio.paco_deliveries set state='pending',rearmed_at=clock_timestamp() where id=$1 and state='failed_before_send'",
            [winner.youtube.delivery_id],
          ),
        );
        const tooLate = await simulate(form(day), {
          now: () => new Date("2030-01-15T17:30:00Z"),
        });
        assert.equal(tooLate.reason, "outside_schedule");
        const retry = await simulate(form(day), {
          now: () => new Date("2030-01-15T17:20:00Z"),
        });
        assert.equal(retry.youtube.action, "send");
        assert.equal(retry.instagram.action, "skip");
        assert.equal(retry.facebook.action, "skip");
        assert.notEqual(
          retry.youtube.receipt_token,
          winner.youtube.receipt_token,
        );
        const before = await quotas();
        await submit(failed, winner.youtube.receipt_token, 409);
        assert.deepEqual(
          await quotas(),
          before,
          "Un reçu révoqué ne consomme aucun quota",
        );
        await submit(
          receipt("youtube", "submitted", "YT-1234A_bc", retry),
          retry.youtube.receipt_token,
        );
        assert.equal((await deliveries(current.slotId)).youtube, "submitted");
        assert.equal((await simulate(form(day))).action, "skip");
      },
    );

    await t.test(
      "Chaîne absente, branche facultative en erreur, résultat incertain et accusé perdu",
      async () => {
        const next = "2030-01-16";
        const other = await makeFixture(t, next);
        const reply = await simulate(
          form(next, { youtube_id: "", tiktok: "on" }),
          {
            tiktokCandidate: async (connection) => {
              await connection.query("select 1/0");
              return null;
            },
          },
        );
        assert.equal(reply.tiktok.action, "skip");
        assert.equal(reply.youtube.action, "skip");
        assert.equal(reply.facebook.action, "send");
        await submit(
          receipt("facebook", "submitted", "", reply),
          reply.facebook.receipt_token,
        );
        assert.deepEqual(await deliveries(other.slotId), {
          instagram: "claimed",
          facebook: "unknown",
          youtube: "failed_before_send",
        });
        await db.query(
          "update studio.paco_attempts set created_at=now()-interval '3 hours',expires_at=now()-interval '1 hour' where delivery_id=$1",
          [reply.instagram.delivery_id],
        );
        const before = await quotas();
        await submit(
          receipt("instagram", "submitted", "11122", reply),
          reply.instagram.receipt_token,
          410,
        );
        assert.deepEqual(
          await quotas(),
          before,
          "Un reçu expiré ne consomme aucun quota",
        );
        assert.equal(await reconcileMake(), 1);
        assert.equal(await reconcileMake(), 0);
        assert.equal((await deliveries(other.slotId)).instagram, "unknown");
        assert.equal((await simulate(form(next))).action, "skip");
        const events = await db.query(
          "select kind from studio.paco_events where detail=$1",
          [next],
        );
        for (const kind of [
          "receipt_expired",
          "receipt_unknown",
          "youtube_missing",
          "tiktok_unavailable",
        ])
          assert.ok(
            events.rows.some((e) => e.kind === kind),
            kind,
          );
      },
    );

    await t.test(
      "Modification d’empreinte, collision d’identifiant et arrêt d’urgence",
      async () => {
        const next = "2030-01-17";
        const other = await makeFixture(t, next);
        await db.query(
          "update studio.paco_approvals set fingerprint=repeat('0',64) where id=$1",
          [other.approvalId],
        );
        assert.equal((await simulate(form(next))).action, "skip");
        await db.query(
          "update studio.paco_approvals p set fingerprint=v.fingerprint from studio.paco_versions v where v.id=p.version_id and p.id=$1",
          [other.approvalId],
        );
        const reply = await simulate(form(next));
        assert.equal(reply.action, "publish");
        await db.query("update studio.paco_settings set paused=true");
        await submit(
          receipt("instagram", "submitted", "12345678901234567", reply),
          reply.instagram.receipt_token,
          409,
        );
        const bad = receipt("instagram", "submitted", "445566", reply);
        await submit(
          { ...bad, untrusted: "x" },
          reply.instagram.receipt_token,
          400,
        );
        assert.equal((await deliveries(other.slotId)).instagram, "claimed");
        await submit(bad, reply.instagram.receipt_token);
        await submit(
          receipt("facebook", "unknown", "", reply),
          reply.facebook.receipt_token,
        );
        assert.equal((await deliveries(other.slotId)).facebook, "unknown");
        assert.equal((await simulate(form(next))).reason, "suspended");
        await db.query("update studio.paco_settings set paused=false");
      },
    );

    await t.test(
      "Quota par tentative authentifiée, rejeu idempotent et plafond indépendant des autres destinations",
      async () => {
        const next = "2030-01-18";
        await makeFixture(t, next);
        const reply = await simulate(form(next));
        const ig = receipt("instagram", "submitted", "30118001", reply);
        const fb = receipt("facebook", "submitted", "30118002", reply);
        async function quotaKey(deliveryId: string) {
          const { rows } = await db.query(
            "select id from studio.paco_attempts where delivery_id=$1 and run_id=$2",
            [deliveryId, reply.run_id],
          );
          assert.equal(rows.length, 1);
          return createHash("sha256")
            .update("result:" + rows[0].id)
            .digest("hex");
        }
        const igKey = await quotaKey(ig.delivery_id);
        const fbKey = await quotaKey(fb.delivery_id);
        async function hits(key: string) {
          return (
            (
              await db.query(
                "select hits from studio.paco_limits where key=$1",
                [key],
              )
            ).rows[0]?.hits ?? 0
          );
        }
        // Le quota utilise les minutes civiles de PostgreSQL. Éviter la
        // frontière de minute pendant les requêtes successives du test.
        const {
          rows: [clock],
        } = await db.query(
          "select ceil(1000*(60-extract(second from clock_timestamp())))::int as remaining",
        );
        if (clock.remaining < 4000) await wait(clock.remaining + 20);
        const send = (status = 200) =>
          submit(ig, reply.instagram.receipt_token, status);
        const before = await quotas();
        const accepted = await send();
        assert.equal(await hits(igKey), 1);
        assert.deepEqual(await send(), accepted);
        assert.equal(await hits(igKey), 2);
        assert.deepEqual(
          (await quotas()).filter((row) => row.key !== igKey),
          before,
        );
        // Préparer le seuil sans 177 allers-retours supplémentaires.
        await db.query("update studio.paco_limits set hits=179 where key=$1", [
          igKey,
        ]);
        assert.deepEqual(await send(), accepted);
        assert.equal(await hits(igKey), 180);
        await send(429);
        await send(429);
        assert.equal(await hits(igKey), 180);
        assert.equal(await hits(fbKey), 0);
        assert.deepEqual(await submit(fb, reply.facebook.receipt_token), {
          ok: true,
          state: "submitted",
        });
        assert.equal(await hits(fbKey), 1);
        assert.equal(await hits(igKey), 180);
        assert.equal(
          (
            await db.query(
              "select id from studio.paco_events where kind='receipt_submitted' and delivery_id=$1",
              [ig.delivery_id],
            )
          ).rowCount,
          1,
        );
      },
    );

    await t.test(
      "Scénario absent après le créneau et alerte dédupliquée",
      async () => {
        const missing = "2030-02-20";
        await db.query(
          "update studio.paco_settings set updated_at='2030-02-20T14:00:00Z'",
        );
        for (const hour of ["17:29", "17:30", "17:50"]) {
          await transaction(
            (worker) =>
              checkMakeDays(worker, new Date(missing + "T" + hour + ":00Z")),
            "worker",
          );
          const rows = await db.query(
            "select id from studio.paco_events where kind='make_missing' and detail=$1",
            [missing],
          );
          assert.equal(rows.rowCount, hour === "17:29" ? 0 : 1);
        }
        assert.equal(externalRequests, 0);
      },
    );
  } finally {
    await db.end();
    globalThis.fetch = originalFetch;
    delete process.env.PACO_MAKE_KEY;
  }
});
