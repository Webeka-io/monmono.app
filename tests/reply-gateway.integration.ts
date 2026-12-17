import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { createPacoDatabase } from "./paco-database";
import { replyModel, replyCharacters } from "../lib/vocal/reply-policy";

test("Vocaux v4 · budget atomique, activation unique et provisions après interruption", async (t) => {
  const db = await createPacoDatabase(t);
  const user = randomUUID();
  await db.query("insert into auth.users(id) values($1)", [user]);
  await db.query(
    'insert into public.profiles(user_id,data) values($1,\'{"profile":{"ready":true,"ai":true}}\'::jsonb)',
    [user],
  );
  await db.query("insert into public.conversations(id,user_id) values($1,$1)", [
    user,
  ]);
  await db.query(
    "insert into public.entitlements(user_id,pilot) values($1,true)",
    [user],
  );
  await db.query(
    "insert into studio.studio_members(user_id,role) values($1,'admin')",
    [user],
  );

  const text = "E\u0301coute l’avis de ton moniteur. " + "é".repeat(268) + ".";
  const characters = replyCharacters(text);
  assert.equal(characters, 300);
  const opts = {
    scope: "monmono-test",
    mode: "test",
    caps: { global: 24000, voice: 24000, text: 24000, audio: 24000 },
    budget: { monthly: 24000, daily: 24000 },
    tier: "pilot",
    pilot: true,
    history: 30,
    rate: 5,
  };
  const action = async (command: string, input: object = {}) =>
    (
      await db.query("select public.paco_reply_action($1,$2,$3) as value", [
        user,
        command,
        { ...opts, ...input },
      ])
    ).rows[0].value;
  const cost = async (command: string, input: object = {}) =>
    (
      await db.query(
        "select public.paco_gateway_action('test',$1,$2) as value",
        [command, { scope: opts.scope, caps: opts.caps, user, ...input }],
      )
    ).rows[0].value;

  const price = {
    model: replyModel,
    step: "speech",
    source: "contract",
    fx: "1",
    fxSource: "isolated-test",
    effective: new Date().toISOString(),
    serviceTier: "standard",
    character: "0.00008",
    maxUsd: "0.024",
  };
  assert.ok((await cost("price", price)).ok);
  assert.deepEqual(await cost("available"), {
    reply: true,
    voice: false,
    text: false,
    audio: false,
  });
  // Adding a v4 price must not stand in for Flash or break the existing
  // count of the three active prices used by a continuous call.
  const callPrice = { ...price, maxUsd: "0.001", character: undefined };
  await cost("price", {
    ...callPrice,
    model: "openai/gpt-4.1-mini",
    step: "text",
    input: "0.000001",
    cached: "0",
    output: "0.000001",
  });
  await cost("price", {
    ...callPrice,
    model: "openai/gpt-transcribe",
    step: "transcription",
    second: "0.00002",
    minimumMs: 0,
    incrementMs: 1000,
  });
  assert.equal((await cost("available")).voice, false);
  await cost("price", {
    ...callPrice,
    model: "elevenlabs/eleven-flash-v2.5",
    character: "0.00004",
  });
  assert.equal((await cost("available")).voice, true);
  async function offer() {
    const id = randomUUID();
    await db.query(
      `insert into public.messages(user_id,conversation_id,id,role,status,content)
      values ($1,$1,$2,'user','complete','Je cale au démarrage.'),($1,$1,$2,'assistant','complete',$3)`,
      [user, id, text],
    );
    assert.ok(
      (await action("offer", { id, eligible: true, characters })).state,
    );
    return id;
  }
  const first = await offer(),
    lost = await offer(),
    second = await offer(),
    last = await offer();
  assert.equal(
    (await db.query("select * from paco_finance.calls")).rowCount,
    0,
  );
  for (const caps of [
    { global: 23999, voice: 24000 },
    { global: 24000, voice: 23999 },
  ])
    await assert.rejects(
      action("claim", { id: first, caps }),
      /reply_unfunded/,
    );
  for (const budget of [
    { monthly: 23999, daily: 24000 },
    { monthly: 24000, daily: 23999 },
  ])
    await assert.rejects(
      action("claim", { id: first, budget }),
      /reply_unfunded/,
    );
  assert.equal((await action("balance")).count, 0);
  const pre = await action("claim", { id: first });
  assert.ok(pre.reservation);
  assert.equal((await cost("available")).reply, false);
  await assert.rejects(action("claim", { id: second }), /reply_unfunded/);
  assert.equal((await action("balance")).count, 1);
  // A grant revoked before the network call has no cost.
  const cancelled = { id: pre.reservation, operation: pre.operation };
  assert.ok((await cost("reply_cancel", cancelled)).ok);
  await action("finish", { operation: pre.operation, success: false });
  assert.equal((await action("balance")).count, 0);
  assert.equal((await cost("available")).reply, true);
  // Simulate process death after the database commits but before the SDK has
  // received the prepaid ticket. No new request is made on the lost turn.
  const unissued = await action("claim", { id: lost });
  assert.equal((await cost("available")).reply, false);
  const age = async (id: string) =>
    db.query(
      "update paco_finance.calls set at_time=clock_timestamp()-interval '121 seconds' where id=$1",
      [id],
    );
  await age(unissued.reservation);
  await db.query(
    "update public.paco_reply_decisions set listened_at=clock_timestamp()-interval '121 seconds' where operation=$1",
    [unissued.operation],
  );
  assert.equal((await cost("available")).reply, true);
  assert.equal((await action("balance")).count, 0);
  assert.deepEqual(await action("claim", { id: lost }), {});
  assert.equal(
    (
      await cost("reply_dispatch", {
        id: unissued.reservation,
        operation: unissued.operation,
        model: replyModel,
        characters,
        tier: opts.tier,
      })
    ).ok,
    false,
  );
  const hold = await action("claim", { id: second });
  const ticket = {
    id: hold.reservation,
    operation: hold.operation,
    characters,
    tier: opts.tier,
    model: replyModel,
  };
  assert.equal(
    (await cost("reply_dispatch", { ...ticket, characters: 299 })).ok,
    false,
  );
  assert.equal(
    (await cost("reply_dispatch", { ...ticket, user: randomUUID() })).ok,
    false,
  );
  assert.equal((await cost("reply_dispatch", ticket)).ok, true);
  assert.equal((await cost("reply_dispatch", ticket)).ok, false);
  assert.equal((await cost("reply_cancel", ticket)).ok, false);
  // Even without a generation ID, an activated ticket is never auto-released.
  await age(hold.reservation);
  await cost("available");
  assert.equal(
    (
      await db.query("select technical from paco_finance.calls where id=$1", [
        hold.reservation,
      ])
    ).rows[0].technical,
    "reserved",
  );
  await db.query(
    "update paco_finance.calls set at_time=clock_timestamp() where id=$1",
    [hold.reservation],
  );
  await cost("settle", { id: hold.reservation, technical: "aborted" });
  await cost("result", { id: hold.reservation, outcome: "rejected" });
  await action("finish", { operation: hold.operation, success: false });
  assert.equal((await action("balance")).count, 0);
  assert.deepEqual(await action("claim", { id: second }), {});
  await assert.rejects(action("claim", { id: last }), /reply_unfunded/);
  const totals = async () =>
    (
      await db.query(
        "select technical,characters,paco_finance.exposure(c)::integer as amount from paco_finance.calls c order by at_time",
      )
    ).rows;
  assert.deepEqual(await totals(), [
    { technical: "unsent", characters, amount: 0 },
    { technical: "unsent", characters, amount: 0 },
    { technical: "aborted", characters, amount: 24000 },
  ]);
  await db.query(
    readFileSync(
      "supabase/rollback/20261218000700_paco_reply_gateway.sql",
      "utf8",
    ),
  );
  assert.equal((await totals()).length, 3);
});
