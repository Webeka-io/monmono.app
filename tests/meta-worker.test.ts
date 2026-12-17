import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID, randomBytes } from "node:crypto";
import { dispatchConversions } from "@/lib/marketing/worker";
import { canonical } from "@/lib/marketing/config";
import { pixelId } from "@/lib/marketing/policy";

const fake = () => randomBytes(16).toString("hex");
// Supply an in-memory config and both transports. No process secrets, database,
// Stripe SDK or network are used even for tests of the live-only gate.
const env = {
  VERCEL: "1",
  VERCEL_ENV: "production",
  SUPABASE_ENV: "production",
  APP_URL: canonical,
  NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
  META_CAPI_ENABLED: "true",
  META_CAPI_ACCESS_TOKEN: fake(),
  META_GRAPH_API_VERSION: "v27.0",
  BILLING_ENABLED: "true",
  BILLING_MODE: "live",
  BILLING_LIVE_AUTHORIZED: "true",
  STRIPE_SECRET_KEY: "sk_live_" + fake(),
  STRIPE_PRICE_ID: "price_" + fake(),
  STRIPE_ACCOUNT_ID: "acct_localtest",
  STRIPE_PRODUCT_ID: "prod_" + fake(),
  STRIPE_WEBHOOK_SECRET: "whsec_" + fake(),
};
const now = Math.floor(Date.now() / 1000);
function claim(event_name = "Subscribe") {
  return {
    id: randomUUID(),
    lease: randomUUID(),
    event_id: randomUUID(),
    event_name,
    amount: event_name === "CompleteRegistration" ? undefined : 999,
    event_time: now - 120,
    url: event_name === "CompleteRegistration" ? "/" : "/premium",
    ua: "Mozilla/5.0 (Android 13) AppleWebKit/537.36",
    attempts: 1,
    fbp: "fb.1.1700000000000.123456",
    fbc: "fb.1.1700000000001.fake_click-123",
  };
}
type Entry = Record<string, unknown>;
function harness(rows: Entry[], check: unknown = true) {
  const checks: Entry[] = [],
    finishes: Entry[] = [];
  const posts: { url: string; options: RequestInit }[] = [];
  const store = async (action: string, input: Entry = {}) => {
    if (action === "claim") return rows.shift() ?? null;
    if (action === "check") {
      checks.push(input);
      return check;
    }
    assert.equal(action, "finish");
    finishes.push(input);
  };
  async function send(
    response: () => Response = () => Response.json({ events_received: 1 }),
  ) {
    return dispatchConversions(
      store,
      async (url, options) => {
        posts.push({ url, options });
        return response();
      },
      env,
    );
  }
  function body(index = 0) {
    const { url, options } = posts[index];
    assert.equal(
      url,
      "https://graph.facebook.com/v27.0/" + pixelId + "/events",
    );
    assert.equal(options.method, "POST");
    assert.equal(options.redirect, "manual");
    assert.equal(options.cache, "no-store");
    assert.ok(options.signal);
    assert.ok(options.body instanceof FormData);
    assert.deepEqual([...options.body.keys()].sort(), ["access_token", "data"]);
    assert.equal(options.body.get("access_token"), env.META_CAPI_ACCESS_TOKEN);
    return JSON.parse(String(options.body.get("data")));
  }
  return { posts, checks, finishes, send, body };
}

test("CAPI fermée hors production canonique, sans jeton, en test ou avec une version inconnue", async () => {
  for (const override of [
    { META_CAPI_ENABLED: "false" },
    { META_CAPI_ACCESS_TOKEN: undefined },
    { META_GRAPH_API_VERSION: "v99.0" },
    { META_PIXEL_ID: "123" },
    { APP_URL: "https://monmono.app" },
    { VERCEL_ENV: "preview" },
    { SUPABASE_ENV: "local" },
    { BILLING_MODE: "test" },
    { META_TEST_EVENT_CODE: "TEST123" },
  ]) {
    const result = await dispatchConversions(
      async () => assert.fail("aucune réservation"),
      async () => assert.fail("aucun envoi"),
      { ...env, ...override },
    );
    assert.deepEqual(result, {
      enabled: false,
      accepted: 0,
      failed: 0,
      retry: 0,
    });
  }
});

test("CAPI ne transmet que les champs autorisés, le montant vérifié et l’heure de l’action", async () => {
  const rows = ["CompleteRegistration", "InitiateCheckout", "Subscribe"].map(
    claim,
  );
  const h = harness(
    rows.map((row) => ({
      ...row,
      session: "secret",
      email: "fictif@example.invalid",
      ip: "127.0.0.1",
    })),
  );
  assert.deepEqual(await h.send(), {
    enabled: true,
    accepted: 3,
    failed: 0,
    retry: 0,
  });
  rows.forEach((row, index) => {
    const { event_name, event_id, event_time, fbp, fbc, ua, id, lease } = row;
    assert.deepEqual(h.checks[index], { id, lease });
    assert.deepEqual(h.finishes[index], {
      id,
      lease,
      state: "accepted",
      reason: "accepted",
    });
    assert.deepEqual(h.body(index), [
      {
        event_name,
        event_id,
        event_time,
        action_source: "website",
        event_source_url: canonical + row.url,
        user_data: { fbp, fbc, client_user_agent: ua },
        ...(index === 0
          ? {}
          : { custom_data: { currency: "EUR", value: 9.99 } }),
      },
    ]);
  });
});

test("Consentement retiré ou illisible entre la réservation et chaque envoi", async () => {
  for (const check of [false, null, "true", 1]) {
    const h = harness([{ ...claim(), attempts: 2 }], check);
    assert.equal((await h.send()).accepted, 0);
    assert.equal(h.posts.length, 0);
    assert.equal(h.finishes[0]?.reason, "revoked");
  }
  const row = claim();
  await assert.rejects(
    dispatchConversions(
      async (action) => {
        if (action === "claim") return row;
        throw new Error("SQL indisponible");
      },
      async () => assert.fail("aucun envoi"),
      env,
    ),
    /SQL indisponible/,
  );
});

test("Les contextes douteux, incomplets ou hors délai ne sont jamais envoyés", async () => {
  const row = claim();
  for (const override of [
    { ua: "Stripe/1.0" },
    { ua: "fictif@example.invalid" },
    { ua: "" },
    { ua: "              " },
    { ua: "Browser\nsecret" },
    { fbp: undefined, fbc: undefined },
    { fbc: "faux" },
    { fbp: "cookie" },
    { url: "/premium?billing=returned" },
    { url: "/app" },
    { event_name: "Purchase" },
    { event_id: row.id },
    { event_time: now + 3600 },
    { event_time: now - 86400 * 6 },
    { attempts: 6 },
  ]) {
    const h = harness([{ ...row, ...override }]);
    assert.equal((await h.send()).failed, 1);
    assert.equal(h.posts.length, 0);
  }
});

test("Une reprise conserve le même événement et ne fabrique pas de clic", async () => {
  const original = { ...claim(), fbc: undefined };
  const h = harness([
    original,
    { ...original, attempts: 2, lease: randomUUID() },
  ]);
  assert.equal(
    (await h.send(() => new Response(null, { status: 429 }))).retry,
    1,
  );
  assert.equal(h.posts.length, 1);
  assert.equal(h.finishes[0].reason, "rate_limited");
  assert.equal((await h.send()).accepted, 1);
  assert.deepEqual(h.body(0), h.body(1));
  assert.deepEqual(h.body()[0].user_data, {
    fbp: original.fbp,
    client_user_agent: original.ua,
  });
  assert.equal(h.checks.length, 2);
});

test("Reprises réseau bornées et refus des réponses ambiguës, sans journaliser les erreurs du fournisseur", async () => {
  const cases: [() => Response, string, string][] = [
    [
      () => {
        throw new Error(env.META_CAPI_ACCESS_TOKEN);
      },
      "network",
      "retry",
    ],
    [() => new Response(null, { status: 503 }), "server_error", "retry"],
    [() => new Response(null, { status: 403 }), "unauthorized", "failed"],
    [() => new Response(null, { status: 400 }), "bad_request", "failed"],
    [() => new Response(null, { status: 307 }), "bad_request", "failed"],
    [() => new Response("invalide"), "invalid_response", "failed"],
    [
      () =>
        Response.json({
          events_received: 1,
          error: { message: env.META_CAPI_ACCESS_TOKEN },
        }),
      "invalid_response",
      "failed",
    ],
    ...[0, 2, "1", null].map((n): [() => Response, string, string] => [
      () => Response.json({ events_received: n }),
      "invalid_response",
      "failed",
    ]),
  ];
  for (const [response, reason, state] of cases) {
    const row = claim(),
      h = harness([row, claim()]);
    await h.send(response);
    assert.equal(h.posts.length, 1);
    assert.deepEqual(h.finishes, [
      { id: row.id, lease: row.lease, state, reason },
    ]);
  }
  const h = harness([{ ...claim(), attempts: 5 }]);
  assert.equal(
    (await h.send(() => new Response(null, { status: 429 }))).failed,
    1,
  );
});

test("Une exécution traite au plus 25 réservations", async () => {
  const h = harness(Array.from({ length: 26 }, () => claim()));
  assert.equal((await h.send()).accepted, 25);
  assert.equal(h.posts.length, 25);
});

test("CAPI · le trimestre et le semestre transmettent le total effectivement prélevé, un montant absent est bloqué", async () => {
  const h = harness([
    { ...claim("InitiateCheckout"), amount: 2499 },
    { ...claim(), amount: 3999 },
    { ...claim(), amount: 666 },
    { ...claim(), amount: undefined },
  ]);
  assert.deepEqual(await h.send(), {
    enabled: true,
    accepted: 2,
    failed: 2,
    retry: 0,
  });
  assert.deepEqual(h.body()[0].custom_data, { currency: "EUR", value: 24.99 });
  assert.deepEqual(h.body(1)[0].custom_data, { currency: "EUR", value: 39.99 });
});
