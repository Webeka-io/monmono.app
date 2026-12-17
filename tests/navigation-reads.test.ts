import { test } from "node:test";
import assert from "node:assert/strict";
import { canPrefetch, navigationReads } from "../lib/navigation-reads";

test("Le préchargement se coupe avec économie de données ou débit réduit", () => {
  for (const effectiveType of ["slow-2g", "2g", "3g"])
    assert.equal(canPrefetch({ effectiveType }), false);
  assert.equal(canPrefetch({ saveData: true, effectiveType: "4g" }), false);
  assert.equal(canPrefetch({ downlink: 1.9 }), false);
  assert.equal(canPrefetch({ downlink: 9, effectiveType: "4g" }), true);
});

test("Lecture au clic seulement, à usage unique et liée à un seul élève", async (t) => {
  const urls: string[] = [];
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    assert.equal(new Headers(init.headers).get("x-student"), "A");
    // Only the account settings request the additional voice balances.
    assert.equal(new Headers(init.headers).has("x-paco-replies"), false);
    assert.equal(init.cache, "no-store");
    assert.equal(init.method, undefined);
    urls.push(url);
    return new Response();
  });
  const a = navigationReads("A");
  const b = navigationReads("B");
  assert.deepEqual(urls, []);
  a.navigate("/app/paco");
  assert.deepEqual(urls, ["/api/chat", "/api/quotas", "/api/journal?"]);
  assert.equal(a.take("/api/chat", "B"), undefined);
  assert.equal(b.take("/api/chat", "B"), undefined);
  assert.ok(await a.take("/api/chat", "A"));
  assert.equal(a.take("/api/chat", "A"), undefined);
  a.navigate("/app/progression");
  assert.equal(a.take("/api/quotas", "A"), undefined);
  a.clear();
  assert.equal(a.take("/api/journal?", "A"), undefined);
});
