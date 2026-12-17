import assert from "node:assert/strict";
import test from "node:test";
import { isPublicPage, pageView } from "../lib/web-analytics";

const origin = "https://www.monmono.app";
const view = (path: string) =>
  pageView({ type: "pageview", url: origin + path });

test("La mesure publique ne couvre ni l’espace élève ni les pages réservées", () => {
  for (const path of ["/", "/premium", "/inscription", "/videos-paco"])
    assert.ok(isPublicPage(path));
  for (const path of [
    "/app",
    "/app/progression",
    "/bienvenue",
    "/admin",
    "/auth/nouveau",
  ])
    assert.equal(isPublicPage(path), false);
  for (const path of [
    "/admin/studio-paco",
    "/auth/callback?code=test",
    "/relecture",
    "/api/export",
  ])
    assert.equal(view(path), null);
});

test("Web Analytics conserve les pages vues sans paramètres, fragments ni événements personnalisés", () => {
  for (const path of [
    "/",
    "/connexion",
    "/premium",
    "/app",
    "/app/progression",
  ]) {
    assert.deepEqual(view(path + "?next=prive&code=test#secret"), {
      type: "pageview",
      url: origin + path,
    });
  }
  assert.equal(pageView({ type: "event", url: origin + "/" }), null);
});
