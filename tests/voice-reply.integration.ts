import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { createPacoDatabase } from "./paco-database";
import { replyCharacters, normalizeReply } from "../lib/vocal/reply-policy";

const sqlFile = (name: string) =>
  readFileSync("supabase/" + name + ".sql", "utf8");
const revision = "20261218000600_paco_reply_turns";
const sample =
  " \tÀ l’arrêt, repère la limite de la place et dis à ton moniteur ce qui t’aide à choisir quand tourner.\u00a0";
const audio = Buffer.from(
  "MP3 simulé en base, jamais fourni au navigateur",
).toString("base64");

async function scenario(t: TestContext, before = false) {
  const db = await createPacoDatabase(t, before ? "20261218000500" : undefined);
  const second = async () => {
    const tab = new Client({
      host: "127.0.0.1",
      port: 54322,
      user: "postgres",
      password: process.env.LOCAL_DB_PASSWORD ?? "postgres",
      database: (await db.query("select current_database() as name")).rows[0]
        .name,
    });
    await tab.connect();
    return tab;
  };
  const create = async (pilot = false, keep = true) => {
    const user = randomUUID();
    await db.query("insert into auth.users(id) values($1)", [user]);
    await db.query("insert into public.profiles(user_id,data) values($1,$2)", [
      user,
      { profile: { ready: true, ai: true } },
    ]);
    await db.query(
      "insert into public.conversations(id,user_id) values($1,$1)",
      [user],
    );
    await db.query(
      "insert into public.entitlements(user_id,pilot) values($1,$2)",
      [user, pilot],
    );
    if (keep)
      await db.query(
        "insert into public.paco_preferences(user_id,journal) values ($1,true)",
        [user],
      );
    return user;
  };
  const message = async (user: string, text = sample) => {
    const id = randomUUID();
    await db.query(
      `insert into public.messages(user_id,conversation_id,id,role,status,content)
      values ($1,$1,$2,'user','complete','Je cale au démarrage.'),($1,$1,$2,'assistant','complete',$3)`,
      [user, id, text],
    );
    return id;
  };
  const action = async (
    user: string,
    command: string,
    input: object = {},
    client = db,
  ) =>
    (
      await client.query("select public.paco_reply_action($1,$2,$3) as value", [
        user,
        command,
        {
          mode: "test",
          scope: "monmono-test",
          pilot: true,
          tier: "free",
          history: 6,
          rate: 15,
          mock: true,
          eligible: true,
          characters: replyCharacters(sample),
          ...input,
        },
      ])
    ).rows[0].value;
  const generate = async (user: string, text = sample, opts: object = {}) => {
    const id = await message(user, text);
    const args = { id, characters: replyCharacters(text), ...opts };
    await action(user, "offer", args);
    const claim = await action(user, "claim", args);
    assert.ok(claim.operation);
    assert.equal(claim.text, normalizeReply(text));
    const done = await action(user, "finish", {
      ...args,
      operation: claim.operation,
      success: true,
      audio,
    });
    assert.equal(done.allowed, true);
    return id;
  };
  return { db, second, create, message, action, generate };
}

test("V4 · une seule réservation financière et deux quotas sous le même verrou", async (t) => {
  const { db, action, second, create, message } = await scenario(t);
  const other = await second();
  try {
    const user = await create(true),
      manager = await create(),
      outside = await create(true);
    const opts = {
      tier: "pilot",
      history: 30,
      mock: false,
      budget: { monthly: 1000000, daily: 1000000 },
      caps: { global: 2000000, voice: 2000000 },
    };
    const call = (cmd: string, data: object = {}, client = db) =>
      action(user, cmd, { ...opts, ...data }, client);
    const id = await message(user);
    // No v4 price, no offer and no future conversion of this old text.
    assert.deepEqual(await call("offer", { id }), {});
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [manager],
    );
    const price = {
      scope: "monmono-test",
      user: manager,
      source: "contract",
      model: "elevenlabs/eleven-v4",
      step: "speech",
      fx: "1",
      fxSource: "isolated-test",
      effective: new Date().toISOString(),
      character: "0.00008",
      maxUsd: "0.1",
      serviceTier: "standard",
    };
    assert.ok(
      (
        await db.query(
          "select public.paco_gateway_action('test','price',$1) as value",
          [price],
        )
      ).rows[0].value.ok,
    );
    assert.deepEqual(await call("offer", { id }), {});
    const ids = [];
    for (let i = 0; i < 5; i++) {
      const turn = await message(user);
      ids.push(turn);
      await call("offer", { id: turn, eligible: i < 3 });
    }
    const [first, secondId, third] = ids;
    assert.deepEqual((await call("available", { ids })).voices, {
      [first]: "available",
      [secondId]: "available",
      [third]: "available",
    });
    assert.equal(
      (await db.query("select * from paco_finance.calls")).rowCount,
      0,
    );
    assert.deepEqual(
      await action(outside, "claim", { ...opts, id: first }),
      {},
    );
    assert.deepEqual(await call("claim", { id: randomUUID() }), {});
    assert.deepEqual(await call("claim", { id: first, tier: "free" }), {});
    await assert.rejects(
      call("claim", { id: first, caps: { voice: 1, global: 1000000 } }),
      /reply_unfunded/,
    );
    assert.equal((await call("balance")).count, 0);
    const claims = await Promise.all(
      [db, other].map((c) => call("claim", { id: first }, c)),
    );
    assert.equal(claims.filter((c) => c.operation && c.reservation).length, 1);
    assert.equal(claims.filter((c) => c.pending).length, 1);
    const { operation, text } = claims.find((c) => c.operation);
    assert.equal(text, normalizeReply(sample));
    assert.equal(
      (await call("active", { id: first, operation })).allowed,
      true,
    );
    assert.equal((await call("balance")).characters, replyCharacters(sample));
    assert.equal(
      (await db.query("select * from paco_finance.calls")).rowCount,
      1,
    );
    assert.equal(
      (await db.query("select * from paco_voice.calls")).rowCount,
      0,
    );
    assert.equal((await db.query("select * from public.quotas")).rowCount, 0);
    await call("finish", { id: first, operation, success: true, audio });
    await call("finish", { id: first, operation, success: false });
    const another = await call("claim", { id: secondId });
    await call("finish", {
      id: secondId,
      operation: another.operation,
      success: true,
      audio,
    });
    assert.equal((await call("claim", { id: first }, other)).audio, audio);
    assert.equal(
      (await call("claim", { id: first, budget: { monthly: 1 } })).audio,
      audio,
    );
    assert.equal(
      (await db.query("select * from public.paco_reply_replays")).rowCount,
      2,
    );
    assert.equal(
      (await db.query("select * from paco_finance.calls")).rowCount,
      2,
    );
    assert.equal((await call("balance")).count, 2);
    await db.query("delete from paco_voice.reply_audio where turn_id=$1", [
      first,
    ]);
    assert.deepEqual(await call("claim", { id: first }), {});
    const last = await call("claim", { id: third });
    await call("finish", { operation: last.operation, success: false });
    assert.deepEqual(await call("claim", { id: third }), {});
    assert.equal((await call("balance")).count, 2);
    assert.equal(
      (await db.query("select * from paco_finance.calls where provision>0"))
        .rowCount,
      3,
    );
  } finally {
    await other.end();
  }
});

test("Découverte · reliquat exact, concurrence, abonnement, retour à vie, réécoute et effacement", async (t) => {
  const { db, create, generate, message, action, second } = await scenario(t);
  const user = await create();
  for (let i = 0; i < 4; i++) await generate(user, "É".repeat(220));
  const tooLong = await message(user, "é".repeat(121));
  assert.equal(
    (await action(user, "offer", { id: tooLong, characters: 121 })).state,
    "quota",
  );
  assert.equal((await action(user, "claim", { id: tooLong })).quota, true);
  const ids = [
    await message(user, "é".repeat(120)),
    await message(user, "ê".repeat(120)),
  ];
  for (const id of ids) await action(user, "offer", { id, characters: 120 });
  const other = await second();
  let winner;
  try {
    const results = await Promise.all(
      [db, other].map((c, i) => action(user, "claim", { id: ids[i] }, c)),
    );
    assert.equal(results.filter((r) => r.quota).length, 1);
    winner = ids[results.findIndex((r) => r.operation)];
    const { operation } = results.find((r) => r.operation);
    await action(user, "finish", {
      id: winner,
      operation,
      audio,
      success: true,
    });
  } finally {
    await other.end();
  }
  const full = {
    count: 5,
    characters: 1000,
    tier: "free",
    start: null,
    end: null,
    countLimit: 5,
    characterLimit: 1000,
  };
  assert.deepEqual(await action(user, "balance"), full);
  assert.equal((await action(user, "claim", { id: winner })).audio, audio);
  await db.query(
    `update public.entitlements set status='active',stripe_mode='test',
    paid_from=now()-interval '1 day',paid_until=now()+interval '3 months',billing_anchor=now()-interval '1 day' where user_id=$1`,
    [user],
  );
  const paid = await action(user, "balance", { tier: "premium" });
  assert.equal(paid.count, 0);
  assert.equal(paid.countLimit, 200);
  assert.equal(paid.characterLimit, 30000);
  const period = (
    await db.query("select public.quota_v2($1,$2) p", [
      user,
      { action: "period", mode: "test" },
    ])
  ).rows[0].p;
  assert.equal(paid.start, period.start);
  assert.equal(paid.end, period.end);
  await generate(user, sample, { tier: "premium", history: 30 });
  await db.query(
    "update public.entitlements set status='canceled' where user_id=$1",
    [user],
  );
  assert.deepEqual(await action(user, "balance"), full);
  await db.query("delete from public.conversations where user_id=$1", [user]);
  assert.equal(
    (await db.query("select * from paco_voice.reply_audio")).rowCount,
    0,
  );
  assert.deepEqual(await action(user, "claim", { id: winner }), {});
  assert.deepEqual(await action(user, "balance"), full);
  await db.query("delete from auth.users where id=$1", [user]);
  assert.equal(
    (await db.query("select * from public.paco_reply_decisions")).rowCount,
    0,
  );
});

test("V4 · cache de session, corrections, plafond de l’historique, retrait des autorisations, RLS", async (t) => {
  const { db, create, message, generate, action } = await scenario(t);
  const session = await create(false, false);
  const ephemeral = await generate(session);
  assert.deepEqual(await action(session, "claim", { id: ephemeral }), {
    cached: true,
  });
  assert.equal(
    (await db.query("select * from paco_voice.reply_audio")).rowCount,
    0,
  );
  await db.query(
    "insert into public.paco_preferences(user_id,written_only) values ($1,true)",
    [session],
  );
  await db.query(
    "update public.paco_preferences set written_only=false where user_id=$1",
    [session],
  );
  assert.deepEqual(await action(session, "claim", { id: ephemeral }), {});
  const user = await create();
  const id = await generate(user);
  await db.query(
    "update public.messages set content='Correction' where user_id=$1 and role='user' and id=$2",
    [user, id],
  );
  assert.deepEqual(await action(user, "claim", { id }), {});
  const old = await generate(user);
  for (let i = 0; i < 3; i++) await message(user);
  assert.deepEqual(await action(user, "claim", { id: old }), {});
  const current = await generate(user);
  await db.query(
    "update public.paco_preferences set written_only=true where user_id=$1",
    [user],
  );
  assert.equal((await action(user, "allowed")).allowed, false);
  assert.deepEqual(await action(user, "claim", { id: current }), {});
  assert.equal(
    (await db.query("select * from paco_voice.reply_audio")).rowCount,
    0,
  );
  await db.query(
    "update public.paco_preferences set written_only=false where user_id=$1",
    [user],
  );
  await generate(user);
  const pending = await message(user);
  await action(user, "offer", { id: pending });
  const { operation } = await action(user, "claim", { id: pending });
  assert.ok(operation);
  await db.query(
    `update public.profiles set revision=revision+1, data='{"profile":{"ready":true,"ai":false}}' where user_id=$1`,
    [user],
  );
  assert.deepEqual(
    await action(user, "finish", {
      id: pending,
      operation,
      success: true,
      audio,
    }),
    {},
  );
  assert.equal(
    (await db.query("select * from paco_voice.reply_audio")).rowCount,
    0,
  );
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    session,
  ]);
  await db.query("set role authenticated");
  assert.equal(
    (
      await db.query(
        "select offered from public.paco_reply_decisions where user_id=$1",
        [user],
      )
    ).rowCount,
    0,
  );
  await assert.rejects(
    action(user, "claim", { id: current }),
    /permission denied/,
  );
  await assert.rejects(
    db.query("select * from paco_voice.reply_audio"),
    /permission denied/,
  );
  await assert.rejects(
    db.query("select * from public.paco_reply_replays"),
    /permission denied/,
  );
  await db.query("reset role");
});

test("Migration des décisions Flash et retour arrière non destructif", async (t) => {
  const { db, create, message, action, generate } = await scenario(t, true);
  const user = await create();
  const old = await message(user, "Écoute historique.");
  await db.query(
    `insert into public.paco_reply_decisions(user_id,practice_day,turn_id,tier,offered,outcome,listened_at)
    values ($1,current_date-4,$2,'free',true,'success',now()-interval '4 days'),
    ($1,current_date-3,gen_random_uuid(),'free',true,'offered',null),
    ($1,current_date-2,gen_random_uuid(),'free',true,'fallback',now()-interval '2 days'),
    ($1,current_date-1,gen_random_uuid(),null,false,'text',null)`,
    [user, old],
  );
  await db.query(sqlFile("migrations/" + revision));
  await db.query(sqlFile("migrations/20261218000700_paco_reply_gateway"));
  assert.equal((await action(user, "balance")).count, 1);
  assert.equal((await action(user, "balance")).characters, 18);
  assert.deepEqual(await action(user, "claim", { id: old }), {});
  const current = await generate(user);
  await db.query(sqlFile("rollback/" + revision));
  assert.deepEqual(await action(user, "claim", { id: current }), {});
  assert.equal(
    (await db.query("select * from public.paco_reply_decisions")).rowCount,
    5,
  );
  await db.query(sqlFile("rollback/restore_paco_reply_turns"));
  assert.equal((await action(user, "claim", { id: current })).audio, audio);
  assert.equal((await action(user, "balance")).count, 2);
});

test("Période Premium du 31, plafond indépendant de 30 000 caractères, offre avant le renouvellement", async (t) => {
  const { db, action, create, generate, message } = await scenario(t);
  const user = await create();
  const opts = { tier: "premium", history: 30 };
  // This throwaway database alone gets a fixture clock. No timestamp can
  // be passed to the production API or its RPC.
  await db.query(`do $$begin
    execute replace(pg_get_functiondef('public.paco_reply_action(uuid,text,jsonb)'::regprocedure),
      'moment:=clock_timestamp();','moment:=current_setting(''fixture.time'')::timestamptz;');
    end $$;`);
  const at = (instant: string) =>
    db.query("select set_config('fixture.time',$1,false)", [instant]);
  await db.query(
    `update public.entitlements set status='active',stripe_mode='test',
    paid_from='2071-01-31 13:15+00',paid_until='2071-04-30 13:15+00',billing_anchor='2071-01-31 13:15+00'
    where user_id=$1`,
    [user],
  );
  await at("2071-02-28 13:14:59+00");
  await db.query(
    `insert into public.paco_reply_decisions
    (user_id,practice_day,turn_id,tier,offered,outcome,listened_at,characters,completed_at)
    select $1,'2071-02-01',gen_random_uuid(),'premium',true,'success','2071-02-01',300,'2071-02-01'
      from generate_series(1,99)`,
    [user],
  );
  const turn = await generate(user, "é".repeat(300), opts);
  const balance = await action(user, "balance", opts);
  assert.equal(balance.characters, 30000);
  assert.equal(balance.count, 100);
  const next = await message(user);
  assert.equal(
    (await action(user, "offer", { id: next, ...opts })).state,
    "quota",
  );
  assert.equal(
    (await action(user, "claim", { id: next, ...opts })).quota,
    true,
  );
  await at("2071-02-28 13:15:00+00");
  const renewal = await action(user, "balance", opts);
  assert.equal(renewal.start, balance.end);
  assert.equal(renewal.count, 0);
  assert.equal(Date.parse(renewal.end), Date.parse("2071-03-31T13:15Z"));
  assert.equal(
    (await action(user, "claim", { id: turn, ...opts })).audio,
    audio,
  );
  assert.ok((await action(user, "claim", { id: next, ...opts })).operation);
});

test("Échec du stockage, interruption après réservation, correction du journal et oubli sans nouvelle synthèse", async (t) => {
  const { db, action, create, message, generate } = await scenario(t);
  const user = await create();
  const id = await message(user);
  await action(user, "offer", { id });
  const first = await action(user, "claim", { id });
  // A refused storage write cannot leave success marked in isolation.
  await db.query(
    "alter table paco_voice.reply_audio add constraint fixture_offline check(false)",
  );
  await assert.rejects(
    action(user, "finish", {
      id,
      operation: first.operation,
      success: true,
      audio,
    }),
    /fixture_offline/,
  );
  await action(user, "finish", { operation: first.operation, success: false });
  assert.equal((await action(user, "balance")).count, 0);
  await db.query(
    "alter table paco_voice.reply_audio drop constraint fixture_offline",
  );
  assert.deepEqual(await action(user, "claim", { id }), {});
  const lost = await message(user);
  await action(user, "offer", { id: lost });
  const pending = await action(user, "claim", { id: lost });
  assert.ok(pending.operation);
  await db.query(
    "update public.paco_reply_decisions set listened_at=now()-interval '3 minutes' where turn_id=$1",
    [lost],
  );
  assert.equal((await action(user, "balance")).count, 0);
  assert.deepEqual(await action(user, "claim", { id: lost }), {});
  assert.deepEqual(
    await action(user, "finish", {
      id: lost,
      operation: pending.operation,
      success: true,
      audio,
    }),
    {},
  );
  const corrected = await generate(user);
  const independent = await generate(user);
  await db.query(
    "insert into public.paco_days(user_id,date,version,facts) values($1,current_date,1,$2)",
    [user, JSON.stringify([{ turn: corrected }, { turn: independent }])],
  );
  await db.query(
    "update public.paco_days set version=2,facts=$2 where user_id=$1",
    [user, JSON.stringify([{ turn: independent }])],
  );
  assert.deepEqual(await action(user, "claim", { id: corrected }), {});
  assert.equal((await action(user, "claim", { id: independent })).audio, audio);
  await db.query("delete from public.paco_days where user_id=$1", [user]);
  assert.deepEqual(await action(user, "claim", { id: independent }), {});
  assert.equal((await action(user, "balance")).count, 2);
});

test("Rectification sans date, compteurs indépendants, limite de débit et arrêt d’urgence", async (t) => {
  const { db, action, create, generate, message } = await scenario(t);
  const user = await create();
  assert.deepEqual(
    (await db.query("select public.paco_reply_limits() as limits")).rows[0]
      .limits,
    [
      { paid: false, generations: 5, characters: 1000 },
      { paid: true, generations: 200, characters: 30000 },
    ],
  );
  const source = await generate(user);
  await db.query(
    "insert into public.paco_goal_events(user_id,turn,target,outcome) values($1,$2,$3,'missed')",
    [user, source, randomUUID()],
  );
  await db.query("delete from public.paco_goal_events where user_id=$1", [
    user,
  ]);
  assert.deepEqual(await action(user, "claim", { id: source }), {});
  const revocable = await message(user);
  await action(user, "offer", { id: revocable });
  assert.deepEqual(await action(user, "claim", { id: revocable, rate: 1 }), {});
  await db.query("update paco_voice.control set stopped=true");
  assert.deepEqual(await action(user, "claim", { id: revocable }), {});
  await db.query("update paco_voice.control set stopped=false");
  for (let i = 0; i < 4; i++) await generate(user);
  assert.ok((await action(user, "balance")).characters < 1000);
  assert.equal(
    (await action(user, "offer", { id: await message(user) })).state,
    "quota",
  );
});

test("Repli 00700, 00600, 00500 puis restauration en ordre croissant sans perte", async (t) => {
  const { db, action, create, generate } = await scenario(t);
  const user = await create(true);
  const opts = { tier: "pilot", history: 30 };
  const turn = await generate(user, sample, opts);
  await db.query(
    "insert into public.paco_goal_events(user_id,turn,target,outcome) values($1,$2,$3,'missed')",
    [user, turn, randomUUID()],
  );
  await db.query(
    "insert into studio.studio_members(user_id,role) values($1,'admin')",
    [user],
  );
  const budget = { monthly: 100000, daily: 100000 };
  const price = {
    scope: "monmono-test",
    user,
    source: "contract",
    model: "elevenlabs/eleven-v4",
    step: "speech",
    fx: "1",
    fxSource: "isolated-test",
    effective: new Date().toISOString(),
    character: "0.00008",
    maxUsd: "0.025",
    serviceTier: "standard",
  };
  await db.query("select public.paco_gateway_action('test','price',$1)", [
    price,
  ]);
  const status = async () =>
    (
      await db.query(
        `select
      (select count(*)::int from public.paco_goal_events) goals,
      (select count(*)::int from paco_voice.reply_audio) audio,
      (select count(*)::int from public.paco_reply_decisions) decisions,
      (select count(*)::int from paco_finance.rates) rates,
      has_table_privilege('authenticated','public.paco_goal_events','SELECT') read_goals,
      has_function_privilege('service_role','public.paco_goal_action(uuid,text,jsonb)','EXECUTE') write_goals,
      has_function_privilege('authenticated','paco_finance.reply_funded(text,text,timestamptz,int,jsonb)','EXECUTE') public_finance,
      (select bool_and(enabled) from paco_voice.reply_limits) as enabled,
      paco_finance.reply_funded('test','monmono-test',clock_timestamp(),120,$1) funded,
      pg_get_functiondef('paco_finance.reply_funded(text,text,timestamptz,int,jsonb)'::regprocedure) definition`,
        [budget],
      )
    ).rows[0];
  const before = await status();
  assert.ok(
    before.read_goals &&
      before.write_goals &&
      before.enabled &&
      before.funded &&
      !before.public_finance,
  );
  await db.query(sqlFile("rollback/20261218000700_paco_reply_gateway"));
  assert.equal((await status()).funded, false);
  await db.query(sqlFile("rollback/" + revision));
  await db.query(sqlFile("rollback/20261218000500_paco_goals"));
  const stopped = await status();
  assert.deepEqual(stopped, {
    ...before,
    definition: stopped.definition,
    enabled: false,
    read_goals: false,
    write_goals: false,
    funded: false,
  });
  assert.deepEqual(await action(user, "claim", { id: turn, ...opts }), {});
  await db.query(sqlFile("rollback/restore_paco_goals"));
  await db.query(sqlFile("rollback/restore_paco_reply_turns"));
  await db.query(sqlFile("rollback/restore_paco_reply_gateway"));
  assert.deepEqual(await status(), before);
  assert.equal(
    (await action(user, "claim", { id: turn, ...opts })).audio,
    audio,
  );
});
