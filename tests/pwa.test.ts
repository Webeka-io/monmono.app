import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import manifest from "../app/manifest";
import { compatible, subscriptionKey } from "../lib/pwa-client";
import { topics } from "../lib/push/types";

test("Identité stable, portée et dimensions réelles des PNG", () => {
  const app = manifest();
  assert.equal(app.start_url, "/app");
  assert.equal(app.scope, "/");
  assert.equal(app.id, "/");
  assert.equal(app.display, "standalone");
  assert.equal(app.orientation, "any");
  assert.ok(
    app.icons?.some((i) => i.purpose === "maskable" && i.sizes === "512x512"),
  );
  for (const [file, size] of Object.entries({
    "icon-192": 192,
    "icon-512": 512,
    "icon-maskable": 512,
    notification: 96,
    "apple-touch-icon": 180,
  })) {
    const png = readFileSync("public/monmono/" + file + ".png");
    assert.equal(png.toString("ascii", 1, 4), "PNG");
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
  }
});
test("Clé VAPID URL-safe, rotation et expiration", () => {
  const publicKey = Buffer.from([4, 255, 255, 254]).toString("base64url");
  const sub = {
    options: { applicationServerKey: subscriptionKey(publicKey).buffer },
  } as PushSubscription;
  assert.ok(compatible(sub, publicKey));
  assert.equal(
    compatible(sub, Buffer.from([4, 255, 255, 253]).toString("base64url")),
    false,
  );
  assert.equal(
    compatible({ ...sub, expirationTime: 1 } as PushSubscription, publicKey),
    false,
  );
});
function worker() {
  const origin = "https://www.monmono.app";
  const urls: string[] = [];
  const notifications: { body: string; data: { id: string | null } }[] = [];
  const handlers: Record<string, (arg: object) => void> = {};
  const removed: string[] = [];
  const cleanups: string[] = [];
  const self = {
    location: { origin },
    addEventListener: (name: string, handler: (typeof handlers)[string]) => {
      handlers[name] = handler;
    },
    registration: {
      getNotifications: async () => [{ close: () => cleanups.push("close") }],
      pushManager: {
        getSubscription: async () => ({
          unsubscribe: () => cleanups.push("unsubscribe"),
        }),
      },
      showNotification: (
        title: string,
        data: (typeof notifications)[number],
      ) => {
        assert.equal(title, "Paco · Mon Mono");
        notifications.push(data);
      },
    },
    clients: {
      claim: () => {},
      matchAll: async () => [
        {
          url: origin + "/app/debrief",
          focus: () => assert.fail("Débrief détourné"),
        },
        { url: origin + "/app", focus: () => urls.push("focus") },
      ],
      openWindow: (url: string) => urls.push(url),
    },
  };
  runInNewContext(readFileSync("public/sw.js", "utf8"), {
    self,
    URL,
    caches: {
      keys: () => ["external", "monmono-public-old"],
      delete: (name: string) => removed.push(name),
    },
  });
  async function fire(name: string, event: object) {
    let task: unknown;
    handlers[name]({
      ...event,
      waitUntil: (work: unknown) => {
        task = work;
      },
    });
    await task;
  }
  async function push(payload: unknown) {
    await fire("push", {
      data: { arrayBuffer: () => new ArrayBuffer(300), json: () => payload },
    });
    const notification = notifications.at(-1)!;
    await fire("notificationclick", {
      notification: { ...notification, close: () => {} },
    });
    return notification;
  }
  return { push, fire, urls, removed, cleanups };
}

test("Déconnexion locale, nettoyage des messages et de l’abonnement sur la seule origine autorisée", async () => {
  const { fire, cleanups } = worker();
  await fire("message", { origin: "https://example.net", data: "paco-logout" });
  assert.deepEqual(cleanups, []);
  await fire("message", {
    origin: "https://www.monmono.app",
    data: "paco-logout",
  });
  assert.deepEqual(cleanups.sort(), ["close", "unsubscribe"]);
});

test("Clic serveur pour les six rappels et le test, aucune destination fournie par la charge", async () => {
  const { push, urls } = worker();
  for (const category of [...topics, "test"]) {
    const id = randomUUID();
    const payload = {
      version: 1,
      category,
      title: "Paco · Mon Mono",
      body: "On s’y met ?",
      target: { type: "reminder", id },
      tag: "paco-" + id,
    };
    assert.equal((await push(payload)).body, payload.body);
    assert.equal(urls.at(-1), "https://www.monmono.app/app/rappel/" + id);
    for (const invalid of [
      { ...payload, url: "https://example.net" },
      { ...payload, target: { type: "reminder", id: "/admin" } },
      null,
      { ...payload, body: "https://example.net" },
    ]) {
      assert.equal((await push(invalid)).data.id, null);
      assert.equal(urls.at(-1), "focus");
    }
  }
});

test("Le worker ne détourne aucune API, réponse privée ou requête vidéo", async () => {
  const { fire, removed } = worker();
  await fire("activate", {});
  assert.deepEqual(removed, ["monmono-public-old"]);
  for (const [path, method, headers] of [
    ["/api/videos", "GET", {}],
    ["/auth/logout", "POST", {}],
    ["/admin", "GET", {}],
    ["/app", "GET", { RSC: "1" }],
    ["/app?_rsc=x", "GET", {}],
    ["/monmono/reel.mp4", "GET", { Range: "bytes=0-" }],
    ["https://example.org", "GET", {}],
  ] as const) {
    const request = {
      url: new URL(path, "https://www.monmono.app").href,
      mode: "navigate",
      method,
      headers: new Headers(headers),
    };
    await fire("fetch", {
      request,
      respondWith: () => assert.fail("Réponse interceptée"),
    });
  }
});
