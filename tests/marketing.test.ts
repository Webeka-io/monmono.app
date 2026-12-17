import test from "node:test";
import assert from "node:assert/strict";
import { browserSignals } from "../lib/marketing/proof";
import {
  decision,
  expires,
  publicPath,
  safeSource,
  realClick,
} from "../lib/marketing/policy";
import { pixelEnabled } from "../lib/marketing/config";
import { GET, POST } from "../app/api/marketing/consent/route";

test("Meta · origine canonique stricte et coupure sur les previews, alias et codes de test", async () => {
  const env = {
    VERCEL: "1",
    VERCEL_ENV: "production",
    SUPABASE_ENV: "production",
    APP_URL: "https://www.monmono.app",
    NEXT_PUBLIC_SUPABASE_URL: "https://rnlcflixvukjyrkcpqof.supabase.co",
    META_PIXEL_ENABLED: "true",
  };
  assert.equal(pixelEnabled(env), true);
  for (const change of [
    { VERCEL_ENV: "preview" },
    { SUPABASE_ENV: "preview" },
    { VERCEL: "" },
    { META_TEST_EVENT_CODE: "sample" },
    { META_PIXEL_ID: "other" },
    { APP_URL: "https://monmono.app" },
    { APP_URL: "https://www.monmono.app.example.com" },
    { META_PIXEL_ENABLED: "false" },
  ]) {
    assert.equal(pixelEnabled({ ...env, ...change }), false);
  }
  const url = "https://other.example/api/marketing/consent";
  const response = await GET(new Request(url));
  assert.equal((await response.json()).enabled, false);
  assert.match(response.headers.get("cache-control") ?? "", /no-store/);
  assert.equal(
    (
      await POST(
        new Request(url, {
          method: "POST",
          headers: { origin: "https://other.example" },
        }),
      )
    ).status,
    403,
  );
});
test("Meta · aucun suivi avant décision courante, six mois calendaires, refus précédent respecté", () => {
  const at = Date.parse("2024-08-31T09:10Z"),
    end = Date.parse("2025-02-28T09:10Z");
  const yes = { at, version: 2, choice: "accepted" };
  assert.equal(expires(at), end);
  assert.deepEqual(decision(yes, end - 1), yes);
  assert.equal(decision(yes, end), null);
  assert.equal(decision(yes, at - 1), null);
  assert.equal(decision({ ...yes, version: 1 }, at), null);
  assert.equal(
    decision({ ...yes, version: 1, choice: "refused" }, at)?.choice,
    "refused",
  );
  for (const choice of [true, 1, "yes", null, "unknown"])
    assert.equal(decision({ ...yes, choice }, at), null);
});
test("Meta · aucune URL privée, aucun paramètre sensible, ni agent Stripe", () => {
  const site = "https://www.monmono.app";
  for (const path of ["/", "/premium"])
    assert.equal(publicPath(site + path), path);
  for (const path of [
    "/app",
    "/premium?billing=returned",
    "/#access_token=private",
    "/admin",
    "/connexion",
    "/premium?fbclid=realExample",
  ]) {
    assert.equal(publicPath(site + path), null);
    assert.equal(safeSource(site + path), false);
  }
  assert.equal(
    realClick(new URL(site + "/?fbclid=example_fake_123")),
    "example_fake_123",
  );
  for (const path of [
    "/?fbclid=short",
    "/?fbclid=example_fake_123&email=no",
    "/app?fbclid=example_fake_123",
  ])
    assert.equal(realClick(new URL(site + path)), null);
  const now = Date.now(),
    ua = "Mozilla/5.0 test",
    fbp = "fb.1." + now + ".123",
    fbc = "fb.1." + now + ".example_fake_123";
  assert.deepEqual(browserSignals({ ua, fbp, fbc }, now), { ua, fbp, fbc });
  assert.equal(browserSignals({ ua, fbp, fbc }, now + 91 * 86400000), null);
  for (const bad of [
    { ua: "Stripe/1.0", fbp },
    { ua: "mail@example.test", fbc },
    { ua, fbp: "fake" },
    { ua, fbc: "fb.1." + now + ".@" },
    { ua },
  ])
    assert.equal(browserSignals(bad, now), null);
});
