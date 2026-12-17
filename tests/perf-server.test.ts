import { test } from "node:test";
import assert from "node:assert/strict";
import { timedFetch } from "../lib/perf-server";

test("Le chronométrage Supabase n’expose ni le compte, ni ses données, ni les erreurs brutes", async (t) => {
  const logs: string[] = [];
  t.mock.method(console, "log", (line: string) => logs.push(line));
  const id = crypto.randomUUID();
  const url = "http://localhost/rest/v1/profiles?user_id=eq.confidentiel";
  const send = timedFetch(id, async () => new Response("confidentiel"));
  const body = await send(url, { headers: { authorization: "confidentiel" } });
  assert.equal(await body.text(), "confidentiel");
  const error = Error("confidentiel");
  const fail = timedFetch(
    id,
    async () => {
      throw error;
    },
    true,
  );
  await assert.rejects(fail("http://localhost/confidentiel"), error);
  assert.equal(logs.length, 2);
  for (const [i, line] of logs.entries()) {
    assert.match(line, /^MM_PERF /);
    assert.doesNotMatch(line, /confidentiel/);
    const trace = JSON.parse(line.slice(8));
    assert.equal(trace.id, id);
    assert.equal(trace.step, i ? "proxy-other" : "profile");
    assert.equal(trace.status, i ? 0 : 200);
    assert.ok(trace.end >= trace.start);
  }
});
