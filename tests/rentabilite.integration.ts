import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { prepareJournal } from "./rentabilite-db";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { readRecords, writeRecords, participation } from "@/lib/profit/storage";
import { reference } from "@/lib/profit/simulator";
import { marketingHeader } from "@/lib/profit/journal";

test("Rentabilité · rôles, import concurrent, retrait, sphères test et live, simulation privée", async (t) => {
  await createStudioDatabase(t);
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  try {
    await prepareJournal(db);
    const [manager, other, editor, student] = Array.from({ length: 4 }, () =>
      randomUUID(),
    );
    await db.query("insert into auth.users(id) select unnest($1::uuid[])", [
      [manager, other, editor, student],
    ]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin'),($2,'admin'),($3,'editor')",
      [manager, other, editor],
    );
    const from = "2025-01-01T00:00:00Z",
      to = "2031-02-01T00:00:00Z";
    const line = "2027-01-03;meta;F-123;EUR;HT;82,00;";
    const cmd = { kind: "import" as const, csv: marketingHeader + "\n" + line };
    for (const account of [editor, student]) {
      await assert.rejects(writeRecords(account, cmd), { code: "42501" });
      await assert.rejects(readRecords(account, from, to), { code: "42501" });
      await assert.rejects(participation(account, from, to), { code: "42501" });
    }
    for (const role of [
      "anon",
      "authenticated",
      "service_role",
      "paco_make",
      "paco_worker",
      "paco_admin",
    ]) {
      const check = (
        await db.query(
          "select has_table_privilege($1,'profit_private.journal','select') as exposed, has_function_privilege($1,'profit_private.write_records(uuid,text,jsonb)','execute') as callable",
          [role],
        )
      ).rows[0];
      assert.deepEqual(check, {
        exposed: false,
        callable: role === "paco_admin",
      });
    }
    const writes = await Promise.all([
      writeRecords(manager, cmd),
      writeRecords(manager, cmd),
    ]);
    assert.deepEqual(writes.sort(), [0, 1]);
    await assert.rejects(
      writeRecords(manager, {
        ...cmd,
        csv:
          cmd.csv.replace("82,00", "89,00") +
          "\n" +
          line.replace("F-123", "F-100"),
      }),
      { code: "23505" },
    );
    assert.equal((await readRecords(manager, from, to)).journal.length, 1);
    assert.equal(
      (
        await db.query("select * from profit_private.read_records($1,'live')", [
          manager,
        ])
      ).rowCount,
      0,
    );
    await writeRecords(manager, {
      kind: "scenario",
      reference: "Mix courant",
      details: reference,
    });
    assert.equal((await readRecords(manager, from, to)).variants.length, 1);
    assert.equal((await readRecords(other, from, to)).variants.length, 0);
    await db.query(
      "insert into public.exercise_attempts values($1,'2026-12-01 14:00Z'),($1,'2026-12-01 15:00Z')",
      [student],
    );
    const facts = await participation(manager, from, to);
    assert.equal(facts.activity.length, 1);
    assert.equal(facts.registrations.length, 4);
    assert.ok(!JSON.stringify(facts).includes(student));
    await db.query("delete from studio.studio_members where user_id=$1", [
      manager,
    ]);
    await assert.rejects(readRecords(manager, from, to), { code: "42501" });
  } finally {
    await db.end();
  }
});
