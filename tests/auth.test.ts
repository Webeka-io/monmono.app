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
    const journal = "/app/progression?tab=progression";
    assert.equal(internalPath(path), journal);
    const dated = path + (path.includes("?") ? "&" : "?") + "date=2028-02-29";
    assert.equal(internalPath(dated), journal + "&date=2028-02-29");
  }
  assert.equal(
    internalPath("/app/progression?date=2026-03-19&vue=defis"),
    "/app/progression?tab=progression&date=2026-03-19",
  );
});

test("Le suivi reste déplié après reconnexion et la préparation ouvre le fil", () => {
  const suivi = "/app/progression?tab=progression&section=suivi#suivi";
  assert.equal(internalPath("/app/suivi"), suivi);
  assert.equal(internalPath(suivi), suivi);
  // Le serveur ne reçoit pas le fragment quand on suit le favori directement.
  assert.equal(internalPath(suivi.split("#")[0]), suivi);
  assert.equal(
    internalPath("/app/suivi?date=2026-03-19"),
    "/app/progression?tab=progression&date=2026-03-19&section=suivi#suivi",
  );
  for (const path of ["/app/preparation", "/app/paco#preparation"])
    assert.equal(internalPath(path), "/app/paco?intent=preparer");
});

test("Le retour ne vise qu’une page interne explicitement autorisée", () => {
  for (const path of [
    "/bienvenue",
    "/app/debrief",
    "/app/debrief?objectif=C2.6",
    "/app/progression",
    "/app/progression?tab=objectifs",
    "/app/progression?tab=progression",
    "/app/progression?tab=progression&date=2026-03-19",
    "/app/paco",
    "/app/paco?intent=preparer",
    "/app/paco?intent=raconter",
    "/app/paco?intent=preparer&goalId=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
    "/app/paco?intent=bilan&goalId=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
    "/app/paco?intent=commencer",
    "/app/paco?intent=revoir&date=2026-03-19",
    "/app/preparation?fiche=1",
    "/app/progression?date=2026-03-19",
    "/app/videos?video=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
    "/app/videos?id=paco-app-13",
    "/app/videos?id=paco-app-14&theme=giratoires&format=erreur&groupe=C2&suivi=objectif",
    "/app/videos?theme=priorites",
    "/app/entrainement/cycliste",
    "/app/entrainement/erreurs",
    "/app/entrainement/examen",
    "/app/entrainement/manoeuvres?fiche=creneau&scene=3",
    "/app/entrainement/programme/C2.6?exercice=mm-c2-6-s2",
    "/app/entrainement/oral?notion=ps-22",
    "/app/entrainement/oral?id=5945dc6a-9c4c-44c5-8744-1da1fb954b9f",
  ]) {
    assert.equal(internalPath(path), path, path);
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
    "/app/videos?id=paco-app-14&theme=priorites&theme=stress",
    "/app/videos?theme=autre",
    "/app/videos?id=paco-app-14&next=example",
    "/app/entrainement/inexistant",
    "/app/entrainement/programme/C2.9",
    "/app/entrainement/programme/C2.6?exercice=mm-c2-1-s2",
    "/app/entrainement/manoeuvres?fiche=creneau&scene=4",
    "/app/debrief?objectif=C4.8",
    "/app/paco?intent=revoir&date=2026-02-29",
    "/app/paco?intent=revoir",
    "/app/paco?intent=envoyer",
    "/app/paco?intent=preparer&date=2026-03-19",
    "/app/progression?tab=conduite",
    "/app/progression?tab=objectifs&tab=progression",
    "/app/progression?tab=progression&date=2026-02-29",
    "/app/progression?date=2026-03-19&date=2026-03-21",
    "/app/progression?tab=progression#//example.org",
    "/app/progression?tab=progression&section=autre",
    "/app/progression/route?next=/app/progression/route",
    "/app/suivi?date=2026-03-19&next=//example.org",
    "/bienvenue?next=/bienvenue",
  ]) {
    assert.equal(internalPath(path), "/app", String(path));
  }
});
