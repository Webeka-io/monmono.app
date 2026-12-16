import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import {
  checkSelection,
  selection,
  verifiedAccount,
  postBody,
  remoteState,
  sendPost,
  creator,
} from "../lib/studio/tiktok-zernio";
import { account, options, info } from "./studio-tiktok-fixture";
import { POST } from "../app/api/studio-paco/make/v1/tiktok/route";

test("TikTok · identité exacte, profil et permissions de publication", () => {
  const raw = {
    account: {
      platform: "tiktok",
      isActive: true,
      _id: account.account_id,
      profileId: { _id: account.profile_id },
      username: account.username,
    },
  };
  const permissions = {
    status: "healthy",
    permissions: { canPost: true },
    tokenStatus: { valid: true },
  };
  assert.deepEqual(verifiedAccount(account, raw, permissions, info), info);
  for (const field of ["username", "account_id", "profile_id"]) {
    assert.throws(() =>
      verifiedAccount(
        { ...account, [field]: "ailleurs" },
        raw,
        permissions,
        info,
      ),
    );
  }
  assert.throws(() =>
    verifiedAccount(
      account,
      raw,
      { ...permissions, permissions: { canPost: false } },
      info,
    ),
  );
  assert.throws(() => verifiedAccount(account, raw, permissions, {}));
});
test("TikTok · choix explicites et refus si une contrainte n’est pas satisfaite", () => {
  for (const item of Object.keys(options)) {
    assert.equal(
      selection.safeParse({ ...options, [item]: undefined }).success,
      false,
    );
  }
  for (const field of ["music", "original", "preview", "consent"]) {
    assert.throws(() =>
      postBody(account, "test", { ...options, [field]: false }),
    );
  }
  for (const patch of [
    { duet: true },
    { stitch: true },
    { commercial: true },
    { partner: true },
    { caption: " " },
    { commercial: true, partner: true, privacy: "SELF_ONLY" as const },
  ]) {
    assert.throws(() => checkSelection({ ...options, ...patch }, info, 20000));
  }
  assert.throws(() => checkSelection(options, info, 60001));
  assert.throws(() =>
    checkSelection(
      options,
      { ...info, creator: { ...info.creator, canPostMore: false } },
      20000,
    ),
  );
  checkSelection(options, info, 60000);
  const body = postBody(account, "test", {
    ...options,
    commercial: true,
    partner: true,
    own: true,
  });
  assert.equal(body.platforms[0].accountId, account.account_id);
  assert.equal(body.publishNow, true);
  assert.equal(body.tiktokSettings.content_preview_confirmed, true);
  assert.equal(body.tiktokSettings.allow_comment, false);
  assert.equal(body.tiktokSettings.video_made_with_ai, true);
  assert.equal(body.tiktokSettings.isBrandOrganicPost, true);
  assert.equal(body.tiktokSettings.brandPartnerPromote, true);
});
test("TikTok · un identifiant ne prouve pas une publication", () => {
  const post = (link: string | null, status = "published") => ({
    post: {
      _id: "post",
      platforms: [
        {
          platform: "tiktok",
          accountId: account.account_id,
          status,
          platformPostUrl: link,
        },
      ],
    },
  });
  const url = "https://www.tiktok.com/@testpaco/video/1234";
  assert.equal(remoteState(post(url), account).state, "submitted");
  assert.equal(remoteState(post(null), account, "post").state, "submitted");
  assert.equal(
    remoteState(post(null, "failed"), account, "post").state,
    "rejected",
  );
  assert.equal(
    remoteState(post("https://example.test/"), account, "post").state,
    "unknown",
  );
  assert.equal(remoteState(post(url), account, "other").state, "unknown");
  assert.equal(remoteState(post(url), account, "post").state, "published");
});
test("TikTok · route fermée hors production même avec un jeton, aucun appel réseau", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("Appel réseau interdit");
  });
  const form = new URLSearchParams({
    day: "2031-02-01",
    run_id: "run",
    delivery_id: randomUUID(),
    account_id: "paco",
    consent_id: randomUUID(),
  });
  const req = (auth: boolean, body = form.toString()) =>
    new Request("http://localhost/api/studio-paco/make/v1/tiktok", {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        ...(auth
          ? { Authorization: "Bearer " + randomBytes(32).toString("base64url") }
          : {}),
      },
    });
  assert.equal((await POST(req(false))).status, 401);
  assert.equal((await POST(req(true))).status, 503);
  for (const field of ["&caption=test", "&account_id=paco", "&video_url=other"])
    assert.equal((await POST(req(true, form + field))).status, 400);
  await assert.rejects(creator(account));
  await assert.rejects(sendPost(account, "test", options));
  assert.equal(fetch.mock.callCount(), 0);
});
