import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { createPacoDatabase } from "./paco-database";

test("Vocal du jour · concurrence, droits, plafond par compte et une réservation Gateway sans débit d’appel", async (t) => {
  const db = await createPacoDatabase(t);
  const tab = new Client({
    host: "127.0.0.1",
    port: 54322,
    user: "postgres",
    password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
    database: (await db.query("select current_database() as name")).rows[0]
      .name,
  });
  await tab.connect();
  try {
    const accounts = Array.from({ length: 6 }, () => randomUUID());
    const [voice, text, other, limited, discovery, manager] = accounts;
    await db.query("insert into auth.users(id) select unnest($1::uuid[])", [
      accounts,
    ]);
    await db.query(
      `insert into public.profiles(user_id,data) select id,'{"profile":{"ready":true,"ai":true}}'::jsonb from auth.users`,
    );
    await db.query(
      "insert into public.conversations(id,user_id) select id,id from auth.users",
    );
    await db.query(
      "insert into public.entitlements(user_id,pilot) select id,true from auth.users",
    );
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [manager],
    );
    const options = {
      scope: "monmono-test",
      mode: "test",
      budget: { monthly: 100000, daily: 100000 },
      tier: "pilot",
    };
    const answer = "Demande à ton moniteur de comparer les gestes au calme.";
    const addTurn = async (user: string) => {
      const id = randomUUID();
      await db.query(
        `insert into public.messages(user_id,conversation_id,id,role,status,content)
       values ($1,$1,$2,'user','complete','Je cale au démarrage.'),($1,$1,$2,'assistant','complete',$3)`,
        [user, id, answer],
      );
      return id;
    };
    const action = async (
      user: string,
      command: string,
      input: object,
      client = db,
    ) =>
      (
        await client.query(
          "select public.paco_reply_action($1,$2,$3) as value",
          [user, command, { ...options, ...input }],
        )
      ).rows[0].value;
    const cost = async (cmd: string, input: object, client = db) =>
      (
        await client.query(
          "select public.paco_gateway_action('test',$1,$2) as value",
          [
            cmd,
            {
              scope: "monmono-test",
              caps: { global: 200000, voice: 200000 },
              serviceTier: "standard",
              ...input,
            },
          ],
        )
      ).rows[0].value;
    const id = await addTurn(voice);
    const outsider = await addTurn(other);
    // No trusted price yet, zero opportunity.
    await action(other, "draw", { id: outsider, first: 100 });
    assert.deepEqual(await action(other, "available", {}), {});
    const price = {
      user: manager,
      source: "contract",
      model: "elevenlabs/eleven-flash-v2.5",
      step: "speech",
      fx: "1",
      fxSource: "isolated-test",
      effective: new Date().toISOString(),
      character: "0.00001",
      maxUsd: "0.1",
    };
    assert.ok((await cost("price", price)).ok);
    await action(text, "draw", {
      id: await addTurn(text),
      first: 0,
      next: 100,
    });
    for (let i = 0; i < 10; i++)
      await action(
        text,
        "draw",
        { id: await addTurn(text), first: 100, next: 100 },
        tab,
      );
    assert.deepEqual(await action(text, "available", {}), {});
    assert.equal(
      (
        await db.query(
          "select * from public.paco_reply_decisions where user_id=$1",
          [text],
        )
      ).rowCount,
      1,
    );

    // Multiple devices encounter the same one-shot offer.
    await Promise.all(
      [db, tab].map((c) =>
        action(voice, "draw", { id, first: 100, next: 0 }, c),
      ),
    );
    assert.deepEqual(await action(voice, "available", {}), { id });
    assert.equal(
      (await db.query("select * from paco_finance.calls")).rowCount,
      0,
    );
    assert.deepEqual(await action(other, "claim", { id }), {});
    assert.deepEqual(await action(voice, "claim", { id, tier: "free" }), {});
    assert.deepEqual(
      await action(voice, "claim", { id, budget: { monthly: 1 } }),
      {},
    );
    await db.query(
      "insert into public.paco_preferences(user_id,written_only) values ($1,true)",
      [voice],
    );
    assert.deepEqual(await action(voice, "claim", { id }), {});
    await db.query(
      "update public.paco_preferences set written_only=false where user_id=$1",
      [voice],
    );
    const claims = await Promise.all(
      [db, tab].map((c) => action(voice, "claim", { id }, c)),
    );
    assert.equal(claims.filter((c) => c.operation).length, 1);
    const { operation, text: spoken } = claims.find((c) => c.operation);
    assert.equal(spoken, answer);
    assert.deepEqual(await action(voice, "available", {}), {});
    const charge = {
      user: voice,
      operation,
      session: operation,
      tier: "pilot",
      bucket: "voice",
      feature: "voice",
      step: "speech",
      model: price.model,
      characters: spoken.length,
      replyBudget: options.budget,
    };
    assert.equal(
      (await cost("reserve", { ...charge, replyBudget: { monthly: 10 } })).ok,
      false,
    );
    const charges = await Promise.all(
      [db, tab].map((c) => cost("reserve", charge, c)),
    );
    assert.equal(charges.filter((c) => c.ok).length, 1);
    assert.equal(
      (await db.query("select * from paco_finance.calls")).rowCount,
      1,
    );
    assert.equal(
      (await db.query("select * from paco_voice.calls")).rowCount,
      0,
    );
    assert.equal((await db.query("select * from public.quotas")).rowCount, 0);
    await action(voice, "finish", { operation, success: false });
    await action(voice, "finish", { operation, success: true });
    assert.deepEqual(await action(voice, "claim", { id }), {});
    assert.equal(
      (
        await db.query(
          "select outcome from public.paco_reply_decisions where user_id=$1",
          [voice],
        )
      ).rows[0].outcome,
      "fallback",
    );

    // Old free discovery, even in a different civil month, disallows another one.
    await db.query(
      `insert into public.paco_reply_decisions(user_id,practice_day,turn_id,tier,offered,outcome)
      values($1,(now() at time zone 'Europe/Paris')::date-50,gen_random_uuid(),'free',true,'offered')`,
      [discovery],
    );
    const max = { monthly: 500000, daily: 500000 };
    await action(discovery, "draw", {
      id: await addTurn(discovery),
      tier: "free",
      budget: max,
      first: 100,
      next: 100,
    });
    assert.deepEqual(
      await action(discovery, "available", { tier: "free", budget: max }),
      {},
    );
    await action(limited, "draw", {
      id: await addTurn(limited),
      first: 100,
      next: 100,
    });
    assert.deepEqual(await action(limited, "available", { budget: max }), {});

    // Freeze *only* this throwaway DB's decision clock beyond the first
    // eight days of a month. There is intentionally no HTTP/RPC clock input.
    await db.query(`do $$begin
      execute replace(pg_get_functiondef('public.paco_reply_action(uuid,text,jsonb)'::regprocedure),
        'moment:=clock_timestamp();', 'moment:=''2071-03-19 00:01:00+01''::timestamptz;');
      end $$;`);
    assert.deepEqual(await action(voice, "available", {}), {});
    await db.query(
      `insert into public.paco_reply_decisions(user_id,practice_day,turn_id,tier,offered,outcome)
      select $1,'2071-03-01'::date+step,gen_random_uuid(),'pilot',true,'offered'
      from generate_series(0,7) step`,
      [limited],
    );
    for (const user of [voice, limited, text]) {
      const nextId = await addTurn(user);
      await db.query(
        "update public.messages set created_at='2071-03-18 23:00:15+00' where user_id=$1 and id=$2",
        [user, nextId],
      );
      await action(user, "draw", { id: nextId, first: 0, next: 100 });
      if (user === limited) {
        assert.deepEqual(await action(user, "available", {}), {});
      } else {
        assert.deepEqual(await action(user, "available", {}), { id: nextId });
        const receipt = await action(user, "claim", { id: nextId });
        assert.equal(receipt.text, answer);
        await action(user, "finish", {
          operation: receipt.operation,
          success: true,
        });
        assert.deepEqual(await action(user, "available", {}), {});
      }
    }

    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      other,
    ]);
    await db.query("set role authenticated");
    assert.equal(
      (
        await db.query(
          "select offered from public.paco_reply_decisions where user_id=$1",
          [voice],
        )
      ).rowCount,
      0,
    );
    await assert.rejects(action(other, "draw", { id }), /permission denied/);
    await assert.rejects(
      db.query("delete from public.paco_reply_decisions"),
      /permission denied/,
    );
    await db.query("reset role");
    await db.query("delete from auth.users where id=$1", [voice]);
    assert.equal(
      (
        await db.query(
          "select * from public.paco_reply_decisions where user_id=$1",
          [voice],
        )
      ).rowCount,
      0,
    );
    await db.query(
      readFileSync("supabase/rollback/20261218000300_paco_replies.sql", "utf8"),
    );
    assert.equal(
      (await db.query("select * from paco_finance.calls")).rowCount,
      1,
    );
    assert.equal(
      (
        await db.query(
          "select to_regclass('public.paco_reply_decisions') as table_name",
        )
      ).rows[0].table_name,
      null,
    );
    await db.query(
      readFileSync(
        "supabase/migrations/20261218000300_paco_replies.sql",
        "utf8",
      ),
    );
    assert.equal(
      (
        await db.query(
          "select * from public.paco_reply_decisions where user_id=$1 and offered",
          [discovery],
        )
      ).rowCount,
      1,
    );
  } finally {
    await tab.end();
  }
});
