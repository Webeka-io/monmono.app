import test from "node:test";
import assert from "node:assert/strict";
import { previewFingerprint, previewTarget } from "../lib/ai/preview";
import { internalPath, parseConfig } from "../app/auth/config";
import { GET } from "../app/api/ai/preview/route";

test("Recette IA limitée au déploiement immuable et au projet de test", () => {
  const id = "dpl_" + "a".repeat(26);
  const url = "https://monmono-aaaaa0000-webeka.vercel.app";
  assert.ok(previewTarget(url, id));
  for (const forbidden of [
    "http://localhost:3000",
    "https://www.monmono.app",
    "https://monmonoapp.vercel.app",
    "https://monmonoapp-git-main-webeka.vercel.app",
    url + ".example.com",
    url + "/",
    url + "@example.com",
  ]) {
    assert.equal(previewTarget(forbidden, id), false);
  }
  assert.equal(previewTarget(url, ""), false);
  assert.equal(previewFingerprint(""), null);
  assert.ok(previewFingerprint("a".repeat(20)));
  const env = {
    VERCEL: "1",
    VERCEL_ENV: "preview",
    VERCEL_URL: new URL(url).host,
    SUPABASE_ENV: "preview",
    SUPABASE_PREVIEW_PROJECT_REF: "testref",
    NEXT_PUBLIC_SUPABASE_URL: "https://testref.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    SUPABASE_SECRET_KEY: "test",
  };
  assert.equal(parseConfig(env)?.APP_URL, url);
  assert.equal(
    parseConfig({ ...env, APP_URL: "https://www.monmono.app" }),
    null,
  );
  assert.equal(parseConfig({ ...env, VERCEL_ENV: "production" }), null);
  assert.equal(GET(new Request(url)).status, 404);
  assert.equal(
    internalPath("/app/entrainement/programme/C2.7"),
    "/app/entrainement/programme/C2.7",
  );
  assert.equal(internalPath("/app/entrainement/programme/../admin"), "/app");
});
