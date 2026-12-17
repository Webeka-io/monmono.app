import { test } from "node:test";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { createPacoDatabase } from "./paco-database";
import { goalHistory, type GoalEvent } from "../lib/journal/goals";
import { reconcile } from "../lib/journal/facts";
import { emptyData, today } from "../lib/model";

test("Objectifs SQL · publication atomique, rejeu, correction, concurrence, droits et retrait", async (t) => {
  const db = await createPacoDatabase(t, "20261218000400");
  const owner = randomUUID(),
    stranger = randomUUID();
  await db.query("insert into auth.users(id) values($1), ($2)", [
    owner,
    stranger,
  ]);
  await db.query(`insert into public.profiles(user_id,data)
    select id,'{"profile":{"ready":true,"ai":true}}' from auth.users;
    insert into public.conversations(id,user_id) select id,id from auth.users;
    insert into public.paco_preferences(user_id,journal,epoch) select id,true,1 from auth.users`);
  async function send(text: string, complete = false) {
    const id = randomUUID();
    const at = (await db.query("select clock_timestamp()::text at")).rows[0].at
      .replace(" ", "T")
      .replace(/\+00$/, "Z");
    await db.query(
      `
      insert into public.messages(user_id,conversation_id,id,role,revision,status,content,created_at)
      values($1,$1,$2,'user',1,'complete',$3,$4),($1,$1,$2,'assistant',1,$5,$6,$4)
    `,
      [
        owner,
        id,
        text,
        at,
        complete ? "complete" : "pending",
        complete ? "Voici le conseil." : "",
      ],
    );
    return { id, text, revision: 1, created_at: at };
  }
  async function journal(action: string, input: object) {
    return (
      await db.query("select public.paco_journal($1,$2,$3) as ok", [
        owner,
        action,
        input,
      ])
    ).rows[0].ok;
  }
  async function act(action: string, input: object, user = owner) {
    return (
      await db.query("select public.paco_goal_action($1,$2,$3) as ok", [
        user,
        action,
        input,
      ])
    ).rows[0].ok;
  }
  async function events(): Promise<GoalEvent[]> {
    return (
      await db.query(
        "select *,at::text,lesson_date::text from public.paco_goal_events order by id",
      )
    ).rows;
  }
  const old = await send("Hier, j’ai réussi un créneau sans aide.", true);
  const [day] = reconcile([], old);
  assert.ok(day);
  assert.ok(
    await journal("process", {
      epoch: 1,
      turn: old.id,
      put: [day],
      remove: [],
    }),
  );
  await db.query(
    readFileSync("supabase/migrations/20261218000500_paco_goals.sql", "utf8"),
  );
  const [legacy] = await events();
  assert.equal(legacy.legacy, true);
  assert.equal(legacy.turn, old.id);
  assert.equal(legacy.lesson_date, day.date);
  assert.equal(goalHistory(emptyData(), [legacy], 2, day)[0].active, true);

  const first = await send("Aujourd’hui, j’ai eu du mal à m’insérer.");
  const [practice] = reconcile([], first);
  assert.ok(practice);
  assert.ok(
    await journal("process", {
      epoch: 2,
      turn: first.id,
      put: [practice],
      remove: [],
    }),
  );
  const goalId = randomUUID();
  const cmd = {
    epoch: 3,
    turn: first.id,
    at: first.created_at,
    answer: "Comparez vos observations à l’insertion.",
    event: {
      goalId,
      goal: "Décrire mon repère à l’insertion.",
      criterion: "J’indique ce que j’observe.",
    },
  };
  assert.equal(await act("finish", cmd, stranger), false);
  assert.equal(
    await act("finish", { ...cmd, at: "2025-01-02T00:00:00Z" }),
    false,
  );
  assert.equal((await events()).length, 1);
  assert.equal(await act("finish", cmd), true);
  assert.equal(await act("finish", cmd), false);
  assert.equal((await events()).length, 2);
  assert.equal((await events())[1].lesson_date, practice.date);
  assert.equal(
    (
      await db.query(
        "select content from public.messages where role='assistant' and id=$1",
        [first.id],
      )
    ).rows[0].content,
    cmd.answer,
  );

  const edit = {
    epoch: 4,
    revision: 1,
    event: {
      target: goalId,
      goalId,
      chosen: true,
      goal: "Annoncer mon choix.",
      criterion: "J’indique un indice.",
    },
  };
  assert.equal(await act("edit", edit), true);
  assert.equal(await act("edit", edit), false);
  assert.equal(
    await act("edit", {
      ...edit,
      epoch: 5,
      event: { target: goalId, outcome: "missed" },
    }),
    true,
  );
  const visible = goalHistory(emptyData(), await events(), 6, day).find(
    (g) => g.active,
  );
  assert.equal(visible?.goal, edit.event.goal);
  assert.equal(visible?.missed, true);
  assert.equal(visible?.origin, "student");

  await db.query("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    stranger,
  ]);
  assert.deepEqual(await events(), []);
  await assert.rejects(act("edit", edit), { code: "42501" });
  await assert.rejects(db.query("delete from public.paco_goal_events"), {
    code: "42501",
  });
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
    owner,
  ]);
  assert.equal((await events()).length, 4);
  await db.query("reset role");

  // A new answer prepared against version 7 cannot recreate a deleted source.
  const late = await send("Je reviens de leçon.");
  assert.ok(
    await journal("process", { epoch: 6, turn: late.id, put: [], remove: [] }),
  );
  const remove = {
    epoch: 7,
    date: practice.date,
    version: 3,
    put: [],
    remove: [practice.date],
  };
  assert.ok(await journal("edit", remove));
  assert.equal((await events()).length, 1);
  assert.ok(
    await act("finish", {
      ...cmd,
      epoch: 7,
      turn: late.id,
      at: late.created_at,
    }),
  );
  assert.deepEqual(await events(), [legacy]);
  assert.equal(
    (
      await db.query(
        "select status from public.messages where role='assistant' and id=$1",
        [late.id],
      )
    ).rows[0].status,
    "complete",
  );
  // Move the original observation without rewriting its evidence.
  const destination = today();
  assert.ok(
    await journal("edit", {
      epoch: 8,
      date: day.date,
      version: 2,
      put: [{ ...day, date: destination }],
      remove: [day.date],
    }),
  );
  assert.equal((await events())[0].lesson_date, destination);

  // A retraction of a story without a date cannot remove another lesson.
  const undated = await send("J’ai déjà réussi un créneau avec de l’aide.");
  assert.ok(
    await journal("process", {
      epoch: 9,
      turn: undated.id,
      put: [],
      remove: [],
    }),
  );
  assert.ok(
    await act("finish", {
      ...cmd,
      epoch: 10,
      turn: undated.id,
      at: undated.created_at,
    }),
  );
  assert.equal((await events()).length, 2);
  const correction = await send("En fait c’était mon frère, pas moi.");
  assert.ok(
    await journal("process", {
      epoch: 11,
      turn: correction.id,
      put: [],
      remove: [],
      invalidate: true,
      retract: undated.id,
    }),
  );
  assert.deepEqual(
    (await events()).map((e) => e.turn),
    [old.id],
  );

  await db.query(
    readFileSync("supabase/rollback/20261218000500_paco_goals.sql", "utf8"),
  );
  await db.query("set role service_role");
  await assert.rejects(events(), { code: "42501" });
  await assert.rejects(act("edit", edit), { code: "42501" });
  await db.query("reset role");
  await db.query(
    readFileSync("supabase/rollback/restore_paco_goals.sql", "utf8"),
  );
  assert.equal((await events())[0].turn, old.id);
  assert.ok(await journal("settings", { journal: false }));
  assert.deepEqual(await events(), []);
  assert.ok(await journal("settings", { journal: true }));
  assert.deepEqual(await events(), []);
  // Editing a validated profile item keeps its UUID. Prior success is
  // invalidated, while an independent next proposal is still available.
  const profileId = randomUUID();
  const updateNote = (text: string) =>
    db.query(
      "update public.profiles set revision=revision+1, data=jsonb_set(data,'{notes}',$2) where user_id=$1",
      [owner, JSON.stringify([{ id: profileId, kind: "goal", text }])],
    );
  await updateNote("Expliquer mon repère au créneau.");
  await db.query(
    "insert into public.paco_goal_events(user_id,turn,target,outcome) values ($1,$2,$3,'success')",
    [owner, first.id, profileId],
  );
  await db.query(
    "insert into public.paco_goal_events(user_id,turn,target,goal_id,goal,criterion,outcome) values ($1,$2,$3,$4,'Autre objectif','Critère','tried')",
    [owner, late.id, profileId, goalId],
  );
  await updateNote("Décrire mon geste au démarrage.");
  const kept = await events();
  assert.equal(kept.length, 1);
  assert.equal(kept[0].goal, "Autre objectif");
  assert.equal(kept[0].target, null);
  assert.equal(kept[0].outcome, null);

  await db.query(
    "insert into public.paco_goal_events(user_id,turn,goal_id,goal,criterion) values ($1,$2,$3,'Objectif','Critère')",
    [owner, old.id, goalId],
  );
  await db.query(
    "update public.profiles set revision=revision+1, data=jsonb_set(data,'{profile,ai}','false') where user_id=$1",
    [owner],
  );
  assert.deepEqual(await events(), []);
});
