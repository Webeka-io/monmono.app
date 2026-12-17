import test from "node:test";
import assert from "node:assert/strict";
import { internalPath, parseConfig, trustedOrigin } from "../app/auth/config";

const local = {
  APP_URL: "http://127.0.0.1:3000",
  SUPABASE_ENV: "local",
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "unit-test-public",
  SUPABASE_SECRET_KEY: "unit-test-server",
};

test("L’authentification est désactivée sans configuration complète", () => {
  assert.equal(parseConfig({}), null);
  for (const key of Object.keys(local)) {
    assert.equal(parseConfig({ ...local, [key]: "" }), null);
  }
  assert.ok(parseConfig(local));
  assert.equal(parseConfig({ ...local, APP_URL: "https://monmono.app" }), null);
});

test("Une preview ne réutilise ni la production ni une configuration locale", () => {
  const preview = {
    ...local,
    APP_URL: "https://test.vercel.app",
    NEXT_PUBLIC_SUPABASE_URL: "https://testref.supabase.co",
    VERCEL_ENV: "preview",
    SUPABASE_ENV: "preview",
    SUPABASE_PREVIEW_PROJECT_REF: "testref",
  };
  assert.ok(parseConfig(preview));
  assert.equal(parseConfig({ ...preview, SUPABASE_ENV: "production" }), null);
  assert.equal(
    parseConfig({ ...preview, SUPABASE_PREVIEW_PROJECT_REF: "" }),
    null,
  );
  assert.equal(
    parseConfig({
      ...preview,
      NEXT_PUBLIC_SUPABASE_URL: "https://prodref.supabase.co",
    }),
    null,
  );
  assert.equal(
    parseConfig({ ...preview, APP_URL: "http://test.vercel.app" }),
    null,
  );
  assert.equal(parseConfig({ ...local, VERCEL_ENV: "preview" }), null);
  assert.equal(trustedOrigin(local.APP_URL, parseConfig(preview)), false);
});

test("Les changements de session sont limités à l’origine déclarée", () => {
  const config = parseConfig(local);
  assert.ok(trustedOrigin(local.APP_URL, config));
  assert.ok(trustedOrigin("http://localhost:3000", config));
  for (const candidate of [
    null,
    "null",
    "http://localhost:3001",
    "http://localhost.evil.test:3000",
  ]) {
    assert.equal(trustedOrigin(candidate, config), false);
  }
});

test("Les favoris des anciennes vues de progression rouvrent uniquement le journal après connexion", () => {
  for (const path of [
    "/app/progression/route",
    "/app/progression?vue=defis",
    "/app/progression?vue=conduite",
  ]) {
    assert.equal(internalPath(path), "/app/progression?tab=progression");
  }
  assert.equal(
    internalPath("/app/progression?vue=defis&date=2026-03-19"),
    "/app/progression?date=2026-03-19",
  );
});

test("Le retour ne vise qu’une page interne explicitement autorisée", () => {
  for (const path of [
    "/bienvenue",
    "/app/debrief",
    "/app/preparation",
    "/app/progression",
    "/app/progression?tab=objectifs",
    "/app/progression?tab=progression",
    "/app/progression?tab=progression&date=2026-03-19",
    "/app/paco?intent=preparer&goalId=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
    "/app/paco?intent=bilan&goalId=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
    "/app/suivi",
    "/app/paco?intent=commencer",
    "/app/paco?intent=revoir&date=2026-03-19",
    "/app/preparation?fiche=1",
    "/app/progression?date=2026-03-19",
    "/app/videos?video=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
    "/app/videos?id=paco-app-13",
    "/app/entrainement/cycliste",
  ]) {
    assert.equal(internalPath(path), path);
  }
  for (const path of [
    null,
    "//example.org",
    "/app/../auth/logout",
    "/app/%2f",
    "javascript:void(0)",
    "/app?redirect=//example.org",
    "/app/paco?intent=commencer&redirect=https://example.org",
    "/app/progression?date=2026-03-19%0aexample.org",
    "/app/progression?tab=progression&next=//example.org",
    "/app/progression?tab=other",
    "/app/paco?intent=bilan&goalId=un-objectif",
    "/app/paco?intent=preparer&goalId=5945dc6a-9c4c-44c5-8744-1da1fb954b9f&next=/premium",
    "/app/progression?vue=defis&next=//example.org",
    "/app/videos?video=5945dc6a-9c4c-44c5-8744-1da1fb954b9f&next=/premium",
    "/app/videos?video=invalid",
  ]) {
    assert.equal(internalPath(path), "/app");
  }
});
