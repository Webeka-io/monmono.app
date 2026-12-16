import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { createStudioDatabase } from "./studio-database";
import { makeFixture } from "./studio-make-fixture";
import { makeClaim } from "../lib/studio/make-claim";
import { accounts } from "../lib/studio/types";
import { transaction } from "../lib/studio/db";
import {
  target,
  validConsent,
  evidence,
  makeTiktok,
  checkTicket,
  previewTicket,
  tiktokCandidate,
} from "../lib/studio/tiktok";
import { account, options, info } from "./studio-tiktok-fixture";
import { processTiktok, runTiktok } from "../worker/tiktok";

for (const mode of ["accord", "retrait pendant contrôle", "réponse perdue"]) {
  test(
    "TikTok · module 32 idempotent, traitement asynchrone · " + mode,
    async (t) => {
      await createStudioDatabase(t);
      const offline = t.mock.method(globalThis, "fetch", async () => {
        throw new Error("Pas de réseau social dans les tests");
      });
      const day = "2031-02-01",
        now = () => new Date(day + "T17:10:00Z");
      const fixture = await makeFixture(t, day);
      const key = randomBytes(32).toString("base64url");
      process.env.PACO_MAKE_KEY = key;
      process.env.ZERNIO_API_KEY = randomBytes(32).toString("hex");
      const profile = account.profile_id;
      const consentId = await transaction(async (db) => {
        await db.query(
          "update studio.tiktok_account set profile_id=$1,account_id=$2,username=$3,linked_at=now(),linked_by=$4,enabled=true where singleton",
          [profile, account.account_id, account.username, fixture.userId],
        );
        const item = await target(
          db,
          { versionId: fixture.versionId },
          profile,
        );
        assert.ok(item);
        assert.equal(validConsent(item), null);
        const ticket = previewTicket(item, fixture.userId, Date.now() - 40000);
        checkTicket(item, fixture.userId, ticket);
        assert.throws(() => checkTicket(item, randomUUID(), ticket));
        assert.throws(() =>
          checkTicket(
            item,
            fixture.userId,
            previewTicket(item, fixture.userId),
          ),
        );
        const proof = evidence(item, fixture.userId, options);
        const {
          rows: [row],
        } = await db.query(
          `insert into studio.tiktok_consents(version_id,day,account_id,username,sha256,settings,user_id,proof)
      values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
          [
            fixture.versionId,
            day,
            account.account_id,
            account.username,
            fixture.sha256,
            options,
            fixture.userId,
            proof,
          ],
        );
        const current = await target(
          db,
          { versionId: fixture.versionId },
          profile,
        );
        assert.ok(current && validConsent(current));
        for (const field of [
          "version_id",
          "sha256",
          "username",
          "day",
          "approval_id",
          "account_id",
        ])
          assert.equal(
            validConsent({ ...current, [field]: randomUUID() }),
            null,
          );
        assert.equal(
          validConsent({
            ...current,
            settings: { ...options, caption: "Autre" },
          }),
          null,
        );
        assert.equal(await tiktokCandidate(db, fixture.slotId), null);
        return row.id as string;
      });
      const run_id = randomUUID();
      const form = {
        mode: "live",
        day,
        run_id,
        tiktok: "on",
        instagram_id: accounts.instagram,
        facebook_id: accounts.facebook,
        youtube_id: accounts.youtube,
      };
      const origin = "https://testref.supabase.co";
      const claim = await makeClaim(
        new Request("http://localhost/claim", {
          method: "POST",
          headers: { "X-Paco-Key": key },
          body: new URLSearchParams(form),
        }),
        {
          isLive: () => true,
          now,
          origin,
          storageReady: async () => true,
          exportExists: async () => true,
          signExport: async (path) =>
            origin +
            "/storage/v1/object/sign/paco-exports/" +
            path +
            "?token=test",
          tiktokCandidate: async (db, slotId) => {
            const current = validConsent(await target(db, { slotId }, profile));
            return (
              current && {
                account_id: current.account_id,
                consent_id: current.consent_id,
              }
            );
          },
        },
      );
      assert.equal(claim.status, 200);
      const out = await claim.json();
      assert.equal(out.action, "publish");
      assert.equal(out.tiktok.action, "send");
      assert.equal(out.tiktok.approval, "confirmed");
      assert.equal(out.tiktok.consent_id, consentId);
      const fields = {
        day,
        run_id,
        account_id: account.account_id,
        delivery_id: out.tiktok.delivery_id,
        consent_id: consentId,
      };
      const service = {
        config: { active: true, profile },
        now,
        inspect: async () => info,
      };
      const submit = (token = out.tiktok.receipt_token, patch = {}) =>
        makeTiktok(
          new Request("http://localhost/tiktok", {
            method: "POST",
            body: new URLSearchParams({ ...fields, ...patch }),
            headers: { Authorization: "Bearer " + token },
          }),
          service,
        );
      assert.equal((await submit(out.youtube.receipt_token)).status, 401);
      assert.equal(
        (await submit(undefined, { account_id: "other" })).status,
        401,
      );
      const statuses = await Promise.all([submit(), submit()]);
      assert.deepEqual(
        statuses.map((r) => r.status),
        [202, 202],
      );
      let sends = 0;
      const link = "https://www.tiktok.com/@testpaco/video/5678";
      const adapter = {
        ...service,
        profile,
        sign: async () => {
          if (mode === "retrait pendant contrôle") {
            await transaction(async (db) => {
              await db.query(
                "update studio.tiktok_consents set revoked_at=now() where id=$1",
                [consentId],
              );
            });
          }
          return "local-only";
        },
        send: async () => {
          sends++;
          if (mode === "réponse perdue") throw new Error("interruption");
          return { state: "submitted" as const, id: "remote", link: null };
        },
        lookup: async () => ({
          state: "published" as const,
          id: "remote",
          link,
        }),
      };
      assert.equal(await runTiktok(), false);
      await Promise.all([processTiktok(adapter), processTiktok(adapter)]);
      if (mode !== "accord") {
        const revoked = mode === "retrait pendant contrôle";
        assert.equal(sends, revoked ? 0 : 1);
        const state = await transaction(
          async (db) =>
            (
              await db.query(
                "select state from studio.paco_deliveries where id=$1",
                [fields.delivery_id],
              )
            ).rows[0].state,
        );
        assert.equal(state, revoked ? "failed_before_send" : "unknown");
        assert.equal(await processTiktok(adapter), false);
        assert.equal(offline.mock.callCount(), 0);
        return;
      }
      assert.equal(sends, 1);
      await transaction(async (db) => {
        const {
          rows: [attempt],
        } = await db.query(
          "select state,external_id from studio.paco_deliveries where id=$1",
          [fields.delivery_id],
        );
        assert.equal(attempt.state, "submitted");
        assert.equal(attempt.external_id, "remote");
        await db.query(
          "update studio.tiktok_jobs set checked_at=now()-interval '3 minutes' where consent_id=$1",
          [consentId],
        );
      }, "worker");
      assert.ok(await processTiktok(adapter));
      assert.equal(sends, 1);
      await transaction(async (db) => {
        const {
          rows: [attempt],
        } = await db.query(
          "select state,link from studio.paco_deliveries where id=$1",
          [fields.delivery_id],
        );
        assert.equal(attempt.state, "published");
        assert.equal(attempt.link, link);
        await db.query(
          "update studio.tiktok_consents set revoked_at=now() where id=$1",
          [consentId],
        );
        assert.equal(
          validConsent(await target(db, { slotId: fixture.slotId }, profile)),
          null,
        );
      });
      assert.equal(offline.mock.callCount(), 0);
    },
  );
}
