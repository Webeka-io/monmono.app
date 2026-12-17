import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { generateVAPIDKeys } from "web-push";
import { POST as cron } from "../app/api/push/dispatch/route";
import { POST as settings } from "../app/api/push/route";
import { internalPath } from "../app/auth/config";
import {
  allowed,
  classify,
  hash,
  publish,
  pushConfig,
  seal,
  subscription,
} from "../lib/push/provider";
const bytes = (length: number) => randomBytes(length).toString("base64url");
const sub = {
  endpoint: "https://fcm.googleapis.com/fcm/send/" + bytes(60),
  keys: { auth: bytes(16), p256dh: generateVAPIDKeys().publicKey },
};
test("Push · services autorisés, clés P-256 et cibles internes", () => {
  for (const prefix of [
    "https://fcm.googleapis.com/fcm/send/",
    "https://updates.push.services.mozilla.com/wpush/v2/",
    "https://web.push.apple.com/",
  ]) {
    assert.ok(
      subscription.safeParse({ ...sub, endpoint: prefix + bytes(36) }).success,
    );
  }
  for (const prefix of [
    "http://fcm.googleapis.com/fcm/send/",
    "https://fcm.googleapis.com.invalid/fcm/send/",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://web.push.apple.com@localhost/",
    "https://fcm.googleapis.com:443/fcm/send/",
    "https://updates.push.services.mozilla.com/wpush/",
    sub.endpoint + "?q=",
  ])
    assert.equal(
      subscription.safeParse({ ...sub, endpoint: prefix + bytes(36) }).success,
      false,
    );
  for (const keys of [
    { ...sub.keys, auth: bytes(20) },
    { ...sub.keys, p256dh: bytes(65) },
  ])
    assert.equal(subscription.safeParse({ ...sub, keys }).success, false);
  const valid = "/app/rappel/" + randomUUID();
  assert.equal(internalPath(valid), valid);
  for (const invalid of [
    valid + "?next=https://example.test",
    valid + "/../../admin",
    "/app/rappel/me",
    "/app/entrainement#examen",
  ])
    assert.equal(internalPath(invalid), "/app");
});
test("Push · réponses, temporisation, données scellées et réseau incertain", async () => {
  const now = new Date("2031-02-13T18:00Z");
  for (const status of [404, 410])
    assert.equal(classify(status, null, now).error, "gone");
  for (const status of [401, 403])
    assert.equal(classify(status, null, now).error, "auth");
  for (const status of [429, 503]) {
    assert.equal(
      classify(status, "120", now).retryAt,
      "2031-02-13T18:02:00.000Z",
    );
    assert.equal(
      classify(status, "Thu, 13 Feb 2031 18:05:00 GMT", now).retryAt,
      "2031-02-13T18:05:00.000Z",
    );
    assert.equal(classify(status, "3600", now).state, "failed");
  }
  const user = randomUUID(),
    device = hash("local");
  const keys = { ...generateVAPIDKeys(), subject: "mailto:test@example.test" };
  const encrypted = seal(sub, keys, user, device);
  const job = {
    id: randomUUID(),
    encrypted,
    device,
    expiresAt: "2031-02-13T18:00:24Z",
    attempts: 1,
  };
  const config = {
    mode: "test",
    allow: [user],
    keyId: hash(keys.publicKey),
    keys,
  } satisfies import("../lib/push/provider").PushConfig;
  let calls = 0;
  const provider: typeof fetch = async (endpoint, init) => {
    calls++;
    assert.equal(endpoint, sub.endpoint);
    assert.equal(init?.redirect, "error");
    assert.equal(new Headers(init?.headers).get("ttl"), "24");
    throw Error("No response");
  };
  const send = (info = job) =>
    publish(config, user, info, "test", "Essai", () => now, provider);
  assert.equal(
    (await send({ ...job, device: hash("different") })).error,
    "rotation",
  );
  assert.equal(
    (await send({ ...job, expiresAt: now.toISOString() })).error,
    "expired",
  );
  assert.equal(calls, 0);
  assert.equal((await send()).state, "unknown");
  assert.equal(calls, 1);
});
test("Push · défaut coupé, refus des comptes non ciblés et ordonnanceur authentifié", async () => {
  const original = { ...process.env };
  try {
    const student = randomUUID(),
      secret = bytes(32);
    Object.assign(process.env, {
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      APP_URL: "http://127.0.0.1:3000",
      SUPABASE_ENV: "local",
      SUPABASE_SECRET_KEY: "mock",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "mock",
      PACO_PUSH_MODE: "test",
      PACO_PUSH_TEST_USER_IDS: student,
      PACO_PUSH_CRON_SECRET: secret,
    });
    delete process.env.VERCEL_ENV;
    delete process.env.VAPID_PRIVATE_KEY;
    assert.equal(pushConfig().mode, "off");
    const keys = generateVAPIDKeys();
    Object.assign(process.env, {
      VAPID_PUBLIC_KEY: keys.publicKey,
      VAPID_PRIVATE_KEY: keys.privateKey,
      VAPID_SUBJECT: "mailto:test@example.test",
    });
    assert.equal(allowed(pushConfig(), student), true);
    assert.equal(allowed(pushConfig(), randomUUID()), false);
    process.env.PACO_PUSH_MODE = "live";
    assert.equal(pushConfig().mode, "off");
    const url = "http://127.0.0.1:3000/api/push/dispatch";
    assert.equal(
      (await cron(new Request(url, { method: "POST" }))).status,
      401,
    );
    assert.equal(
      (
        await settings(
          new Request(url.replace("/dispatch", ""), {
            method: "POST",
            headers: { origin: "https://example.test" },
          }),
        )
      ).status,
      403,
    );
    const request = (suffix: string) =>
      new Request(url + suffix, {
        method: "POST",
        headers: { authorization: "Bearer " + secret },
      });
    assert.equal((await cron(request("?user=" + student))).status, 400);
    const response = await cron(request(""));
    assert.deepEqual(await response.json(), { mode: "off" });
    assert.match(response.headers.get("cache-control")!, /no-store/);
  } finally {
    process.env = original;
  }
});

test("Push · aucun relais HTTP générique via le transport privé", async () => {
  const { pushTransport } = await import("../lib/push/provider");
  for (const address of ["https://example.test/no", "http://127.0.0.1/api"]) {
    await assert.rejects(
      pushTransport(address, { method: "POST", body: new Uint8Array([0]) }),
      /PUSH_TRANSPORT/,
    );
  }
  await assert.rejects(
    pushTransport(sub.endpoint, { method: "GET" }),
    /PUSH_TRANSPORT/,
  );
});
