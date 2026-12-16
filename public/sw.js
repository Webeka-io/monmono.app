/* Le nouveau worker attend la fermeture des fenêtres de la version précédente. */
const prefix = "monmono-public-";
const version = prefix + "1";
const offline = "/hors-ligne.html";
const files = [
  offline,
  "/monmono/paco-conseil.webp",
  "/monmono/Poppins_700Bold.woff",
  "/monmono/DMSans_400Regular.woff",
  "/monmono/icon-192.png",
  "/monmono/notification.png",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(version).then((cache) =>
      cache.addAll(
        files.map(
          (path) =>
            new Request(path, {
              credentials: "omit",
              cache: "reload",
              redirect: "error",
              mode: "same-origin",
            }),
        ),
      ),
    ),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) {
        if (name.startsWith(prefix) && name !== version)
          await caches.delete(name);
      }
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" ||
    req.headers.has("range") ||
    req.headers.has("rsc") ||
    req.headers.has("next-router-prefetch")
  )
    return;
  const url = new URL(req.url);
  if (
    url.origin !== self.location.origin ||
    url.searchParams.has("_rsc") ||
    /^\/(?:api|admin|auth)(?:\/|$)/.test(url.pathname)
  )
    return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        async () =>
          (await (await caches.open(version)).match(offline)) ||
          Response.error(),
      ),
    );
  } else if (!url.search && files.includes(url.pathname)) {
    event.respondWith(
      caches
        .open(version)
        .then((cache) => cache.match(req))
        .then((hit) => hit || fetch(req)),
    );
  }
});

const categories = [
  "exam",
  "lesson",
  "progress",
  "video",
  "return",
  "daily",
  "test",
];
const uuid =
  /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
function validId(id) {
  return typeof id === "string" && uuid.test(id);
}
function message(data) {
  try {
    if (data && data.arrayBuffer().byteLength <= 2048) {
      const p = data.json();
      if (
        p.version === 1 &&
        categories.includes(p.category) &&
        p.title === "Paco · Mon Mono" &&
        p.target?.type === "reminder" &&
        validId(p.target.id) &&
        p.tag === "paco-" + p.target.id &&
        typeof p.body === "string" &&
        p.body.trim() &&
        p.body.length <= 240 &&
        !/[\p{Cc}<>]|https?:\/\//u.test(p.body) &&
        Object.keys(p).length === 6 &&
        Object.keys(p.target).length === 2
      )
        return { body: p.body, tag: p.tag, id: p.target.id };
    }
  } catch {
    /* Même sans données valides, le push reste visible. */
  }
  return { body: "On se retrouve dans Mon Mono ?", tag: "paco", id: null };
}
self.addEventListener("push", (event) => {
  const { body, tag, id } = message(event.data);
  event.waitUntil(
    self.registration.showNotification("Paco · Mon Mono", {
      body,
      tag,
      lang: "fr",
      badge: "/monmono/notification.png",
      icon: "/monmono/icon-192.png",
      data: { id },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const id = event.notification.data?.id;
      const url = new URL(
        validId(id) ? "/app/rappel/" + id : "/app",
        self.location.origin,
      );
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const same = windows.find((client) => client.url === url.href);
      if (same) return same.focus();
      // Ne jamais naviguer de force dans un débrief ou une vidéo en cours.
      return self.clients.openWindow(url.href);
    })(),
  );
});
self.addEventListener("message", (event) => {
  if (event.origin !== self.location.origin || event.data !== "paco-logout")
    return;
  event.waitUntil(
    Promise.allSettled([
      self.registration
        .getNotifications?.()
        .then((list) => list.forEach((item) => item.close())),
      self.registration.pushManager
        ?.getSubscription()
        .then((sub) => sub?.unsubscribe()),
    ]),
  );
});
