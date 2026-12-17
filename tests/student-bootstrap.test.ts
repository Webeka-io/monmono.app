import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { bootstrap } from "@/lib/student-server";
import { emptyData } from "@/lib/model";

// Keep real Supabase client, RLS-shaped queries, auth check and redirect code.
// No network: every fetch, including the Auth endpoint, is intercepted.
function fixture(t: TestContext) {
  Object.assign(process.env, {
    APP_URL: "http://127.0.0.1:3000",
    SUPABASE_ENV: "local",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "test",
    SUPABASE_SECRET_KEY: "test",
    PACO_TRIAL_START: new Date(Date.now() - 86400000).toISOString(),
  });
  const user = {
    id: randomUUID(),
    email: "student@example.test",
    created_at: new Date(Date.now() - 3600000).toISOString(),
    email_confirmed_at: new Date(Date.now() - 3600000).toISOString(),
  };
  const cookie = JSON.stringify({
    access_token: "local",
    refresh_token: "local",
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user,
  });
  const next = createRequire(import.meta.url)("next/headers");
  t.mock.method(next, "cookies", async () => ({
    getAll: () => [{ name: "sb-127-auth-token", value: cookie }],
  }));
  t.mock.method(next, "headers", async () => new Headers());
  const data = emptyData();
  data.profile.ready = true;
  const calls: string[] = [];
  const fail = new Set<string>();
  const gate = Promise.withResolvers<void>();
  t.mock.method(globalThis, "fetch", async (input: string) => {
    const url = new URL(input);
    const step = url.pathname.split("/").at(-1)!;
    calls.push(step);
    if (fail.has(step)) return Response.json({}, { status: 403 });
    if (step === "user") return Response.json(user);
    assert.equal(url.searchParams.get("user_id"), "eq." + user.id);
    if (step === "profiles") {
      await gate.promise;
      return Response.json([{ data, revision: 23 }]);
    }
    if (step === "exercise_attempts") {
      assert.equal(url.searchParams.get("limit"), "1");
      assert.equal(url.searchParams.get("order"), "created_at.desc,id.desc");
    } else assert.equal(step, "entitlements");
    return Response.json([]);
  });
  return { calls, fail, data, user, gate };
}

test("Accueil · session confirmée puis profil, droits et dernier résultat en parallèle", async (t) => {
  const { calls, gate } = fixture(t);
  const started = bootstrap();
  await new Promise<void>((done) => setImmediate(done));
  gate.resolve();
  assert.equal(calls[0], "user");
  assert.deepEqual(calls.slice(1).sort(), [
    "entitlements",
    "exercise_attempts",
    "profiles",
  ]);
  const snapshot = await started;
  assert.equal(snapshot.plan, "free");
  assert.equal(snapshot.billing.active, false);
  assert.ok(!("trialUntil" in snapshot.billing));
  assert.equal(snapshot.revision, 23);
  assert.deepEqual(snapshot.attempts, []);
  assert.equal(calls.length, 4);
  assert.ok(!("trialUser" in snapshot));
});

test("Accueil · une ancienne session non confirmée ne déclenche aucune lecture", async (t) => {
  const { calls, user, gate } = fixture(t);
  gate.resolve();
  user.email_confirmed_at = "";
  await assert.rejects(bootstrap(), /NEXT_REDIRECT/);
  assert.deepEqual(calls, ["user"]);
});

test("Accueil · l’échec des droits ne masque pas l’onboarding, ni l’erreur de profil", async (t) => {
  const { data, gate, fail } = fixture(t);
  fail.add("entitlements");
  data.profile.ready = false;
  gate.resolve();
  await assert.rejects(bootstrap(), {
    digest: /NEXT_REDIRECT;replace;\/bienvenue;/,
  });
  data.profile.ready = true;
  await assert.rejects(bootstrap(true), {
    digest: /NEXT_REDIRECT;replace;\/app;/,
  });
  await assert.rejects(bootstrap(), { status: 503 });
  fail.add("profiles");
  await assert.rejects(bootstrap(), /PROFILE_READ/);
  fail.clear();
  fail.add("exercise_attempts");
  await assert.rejects(bootstrap(), /ATTEMPTS_READ/);
});

test("Une panne Auth sur le contrôle de session ne signale pas une déconnexion", async (t) => {
  const { calls } = fixture(t);
  const { POST } = await import("@/app/api/billing/status/route");
  t.mock.method(globalThis, "fetch", async () => {
    calls.push("outage");
    return Response.json({}, { status: 500 });
  });
  const result = await POST(
    new Request("http://127.0.0.1:3000/api/billing/status", {
      method: "POST",
      headers: {
        origin: "http://127.0.0.1:3000",
        "content-type": "application/json",
        "x-student": "test",
      },
      body: JSON.stringify({ local: true }),
    }),
  );
  assert.equal(result.status, 503);
  assert.deepEqual(calls, ["outage"]);
});
