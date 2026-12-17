import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { Client } from "pg";
import { createPacoDatabase } from "./paco-database";
import { reconcile } from "../lib/journal/facts";

test("Journal SQL · provenance, deux appareils, RLS, corrections et retrait", async (t) => {
  const db = await createPacoDatabase(t, "20261218000100");
  const owner = randomUUID();
  const stranger = randomUUID();
  await db.query("insert into auth.users(id) values($1), ($2)", [
    owner,
    stranger,
  ]);
  await db.query(`insert into public.profiles(user_id,data)
    select id,'{"profile":{"ready":true,"ai":true}}' from auth.users`);
  await db.query(
    "insert into public.conversations(id,user_id) select id,id from auth.users",
  );
  async function send(text: string, revision = 1, role = "user") {
    const id = randomUUID();
    const { rows } = await db.query(
      `
      insert into public.messages(user_id,conversation_id,id,role,revision,status,content,created_at)
      values($1,$1,$2,$3,$4,'complete',$5,clock_timestamp()) returning created_at::text
    `,
      [owner, id, role, revision, text],
    );
    return {
      id,
      text,
      revision,
      created_at: rows[0].created_at.replace(" ", "T").replace(/\+00$/, "Z"),
    };
  }
  async function act(action: string, payload: object, client = db) {
    return (
      await client.query("select public.paco_journal($1,$2,$3) as ok", [
        owner,
        action,
        payload,
      ])
    ).rows[0].ok;
  }
  async function days() {
    return (
      await db.query(
        "select date::text,version::int,facts from public.paco_days order by date",
      )
    ).rows;
  }
  // Forget remains available even when no preference has ever been saved.
  assert.equal(
    (
      await db.query("select public.paco_journal($1,'forget','{}') as ok", [
        stranger,
      ])
    ).rows[0].ok,
    true,
  );
  assert.equal(
    (
      await db.query("select * from public.conversations where user_id=$1", [
        stranger,
      ])
    ).rowCount,
    0,
  );
  const text = "Hier, j’ai réussi un créneau sans aide.";
  await send(text);
  assert.equal(await act("settings", { journal: true }), true);
  await send(text, 1, "assistant");
  await send(text, 0);
  assert.equal(
    (await db.query("select * from public.paco_pending")).rowCount,
    0,
  );

  const first = await send(text);
  const [day] = reconcile([], first);
  const fact = day.facts[0];
  const command = { turn: first.id, epoch: 1, put: [day], remove: [] };
  const forged = {
    ...command,
    put: [{ ...day, facts: [{ ...fact, excerpt: "Je n’y suis pas arrivé." }] }],
  };
  await assert.rejects(act("process", forged), /journal_provenance/);
  await assert.rejects(
    act("process", { ...command, put: [{ ...day, date: "2999-12-24" }] }),
    /journal_future/,
  );
  assert.deepEqual(await days(), []);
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
    const results = await Promise.all(
      [db, tab].map((c) => act("process", command, c)),
    );
    assert.deepEqual(results.sort(), [false, true]);
  } finally {
    await tab.end();
  }
  assert.deepEqual(await days(), [{ ...day, version: 2 }]);

  await db.query("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    stranger,
  ]);
  assert.deepEqual(await days(), []);
  await assert.rejects(act("settings", { journal: false }), { code: "42501" });
  await assert.rejects(db.query("delete from public.paco_days"), {
    code: "42501",
  });
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    owner,
  ]);
  assert.deepEqual(await days(), [{ ...day, version: 2 }]);
  await db.query("reset role");

  const second = await send("En fait, il m’a guidé.");
  const corrected = reconcile([day], second);
  assert.equal(
    await act("process", {
      turn: second.id,
      epoch: 2,
      put: corrected,
      remove: [],
      invalidate: true,
    }),
    true,
  );
  const [newDay] = await days();
  assert.equal(newDay.version, 3);
  assert.equal(newDay.facts.at(-1).help, "help");
  const edit = {
    date: day.date,
    version: 3,
    epoch: 3,
    put: [],
    remove: [day.date],
  };
  assert.equal(await act("edit", { ...edit, version: 2 }), false);
  await assert.rejects(
    act("edit", {
      ...edit,
      put: [{ ...newDay, facts: [{ turn: second.id }] }],
    }),
    /journal_manual/,
  );
  const failed = await send("Aujourd’hui, j’ai calé.");
  assert.equal(await act("edit", edit), false);
  for (let i = 0; i < 4; i++) {
    assert.equal(await act("failed", { turn: failed.id, epoch: 3 }), i < 3);
  }
  assert.equal(await act("edit", edit), true);
  assert.equal(await act("process", command), false);
  assert.deepEqual(await days(), []);

  const third = await send(text);
  const after = {
    turn: third.id,
    epoch: 4,
    put: reconcile([], third),
    remove: [],
  };
  assert.equal(await act("process", after), true);
  await send(text);
  assert.equal(await act("forget", {}), true);
  assert.deepEqual(await days(), []);
  assert.equal((await db.query("select * from public.messages")).rowCount, 0);
  assert.equal(
    (await db.query("select * from public.paco_pending")).rowCount,
    0,
  );
  assert.equal(await act("process", after), false);
  await db.query(
    "insert into public.conversations(id,user_id) values ($1,$1)",
    [owner],
  );
  const finalMessage = await send("J’ai réussi un créneau sans aide.");
  assert.equal(
    await act("process", {
      epoch: 6,
      turn: finalMessage.id,
      put: reconcile([], finalMessage),
      remove: [],
    }),
    true,
  );
  const reply = await send("Hier.");
  const [dated] = reconcile([], { ...reply, previous: finalMessage });
  assert.equal(dated.facts[0].replaces, finalMessage.id);
  const postDate = { turn: reply.id, epoch: 7, put: [dated], remove: [] };
  const link = { ...dated.facts[0], practiceExcerpt: "J’ai calé." };
  await assert.rejects(
    act("process", { ...postDate, put: [{ ...dated, facts: [link] }] }),
    /journal_provenance/,
  );
  assert.equal(await act("process", postDate), true);
  assert.equal(
    (await days())[0].facts[0].practiceExcerpt,
    dated.facts[0].practiceExcerpt,
  );
  await send(text);
  await db.query(
    `update public.profiles set data='{"profile":{"ai":false,"ready":true}}', revision=revision+1 where user_id=$1`,
    [owner],
  );
  assert.deepEqual(await days(), []);
  assert.equal(
    (await db.query("select * from public.paco_pending")).rowCount,
    0,
  );
  assert.equal(await act("process", after), false);
  assert.equal(await act("settings", { journal: true }), false);

  await db.query(
    readFileSync("supabase/rollback/20261218000100_paco_journal.sql", "utf8"),
  );
  assert.ok((await db.query("select * from public.messages")).rowCount);
});

test("Repli du journal sans reprise rétroactive et oubli depuis une ancienne version", async (t) => {
  const db = await createPacoDatabase(t, "20261218000100");
  const accounts = [randomUUID(), randomUUID()];
  await db.query("insert into auth.users(id) select unnest($1::uuid[])", [
    accounts,
  ]);
  await db.query(`insert into public.profiles(user_id,data) select id,'{"profile":{"ready":true,"ai":true}}' from auth.users;
    insert into public.conversations(id,user_id) select id,id from auth.users;
    insert into public.paco_preferences(user_id,journal) select id,true from auth.users;
    insert into public.paco_days(user_id,date,version,facts)
    select id,current_date-1,1,'[{"turn":null,"excerpt":"Texte corrigé."}]' from auth.users`);
  await db.query(
    readFileSync("supabase/rollback/20261218000100_paco_journal.sql", "utf8"),
  );
  await db.query("set role service_role");
  await assert.rejects(db.query("select * from public.paco_days"), {
    code: "42501",
  });
  const send = `insert into public.messages(user_id,conversation_id,id,role,revision,status,content)
    select user_id,user_id,gen_random_uuid(),'user',1,'complete','Hier j’ai conduit.' from public.conversations`;
  await db.query(send);
  await db.query("delete from public.conversations where user_id=$1", [
    accounts[1],
  ]);
  await db.query("reset role");
  assert.equal(
    (await db.query("select * from public.paco_pending")).rowCount,
    0,
  );
  await db.query(
    readFileSync("supabase/rollback/restore_paco_journal.sql", "utf8"),
  );
  await db.query("set role service_role");
  assert.deepEqual(
    (await db.query("select user_id from public.paco_days")).rows,
    [{ user_id: accounts[0] }],
  );
  await db.query(send);
  assert.equal(
    (await db.query("select * from public.paco_pending")).rowCount,
    1,
  );
});

test("Oubli du fil · un ancien appareil ne peut rejouer un tour effacé", async (t) => {
  const db = await createPacoDatabase(t);
  const owner = randomUUID(),
    other = randomUUID(),
    old = randomUUID(),
    next = randomUUID();
  await db.query("insert into auth.users(id) values($1), ($2)", [owner, other]);
  await db.query(
    "insert into public.conversations(id,user_id) select id,id from auth.users",
  );
  const add = (user: string, id: string, client = db) =>
    client.query(
      `insert into public.messages(user_id,conversation_id,id,role,status,content)
      values($1,$1,$2,'user','complete','Hier j’ai conduit.'),($1,$1,$2,'assistant','complete','Bien reçu.')`,
      [user, id],
    );
  const checkForgotten = { code: "PT409", message: "paco_forgotten_turn" };
  await add(owner, old);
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
    await db.query("begin");
    await db.query("select public.paco_journal($1,'forget','{}')", [owner]);
    const replay = assert.rejects(add(owner, old, tab), checkForgotten);
    await db.query("commit");
    await replay;
    await db.query(
      "insert into public.conversations(id,user_id) values ($1,$1)",
      [owner],
    );
    await assert.rejects(add(owner, old), checkForgotten);
    await add(other, old);
    await tab.query("begin");
    await add(owner, next, tab);
    const forget = db.query(
      "delete from public.conversations where user_id=$1",
      [owner],
    );
    await tab.query("commit");
    await forget;
  } finally {
    await tab.end();
  }
  assert.equal(
    (await db.query("select * from paco_privacy.forgotten_turns")).rowCount,
    2,
  );
  for (const role of ["authenticated", "service_role"]) {
    await db.query("set role " + role);
    await assert.rejects(
      db.query("select * from paco_privacy.forgotten_turns"),
      { code: "42501" },
    );
    await db.query("reset role");
  }
  await db.query(
    readFileSync("supabase/rollback/20261218000400_paco_forgotten.sql", "utf8"),
  );
  assert.equal(
    (await db.query("select * from paco_privacy.forgotten_turns")).rowCount,
    2,
  );
  await db.query(
    readFileSync("supabase/rollback/restore_paco_forgotten.sql", "utf8"),
  );
  await db.query(
    "insert into public.conversations(id,user_id) values ($1,$1)",
    [owner],
  );
  await assert.rejects(add(owner, old), checkForgotten);
  await assert.rejects(add(owner, next), checkForgotten);
  await add(owner, randomUUID());
  await db.query("delete from auth.users where id=$1", [owner]);
  assert.equal(
    (await db.query("select * from paco_privacy.forgotten_turns")).rowCount,
    0,
  );
  assert.equal(
    (await db.query("select * from public.messages where user_id=$1", [other]))
      .rowCount,
    2,
  );
});
