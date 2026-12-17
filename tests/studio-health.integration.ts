import { test } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { heartbeat } from "../worker/health";
import { remind } from "../worker/reminders";

test("Le processus distant écrit sa santé et un seul rappel privé en concurrence", async (t) => {
  await createStudioDatabase(t);
  const adminId = randomUUID();
  const temp = await mkdtemp(join(tmpdir(), "paco-health-"));
  const file = join(temp, "heartbeat");
  t.after(() => rm(temp, { recursive: true, force: true }));
  Object.assign(process.env, {
    PACO_KIT_DIR: "",
    PACO_STORAGE: "local",
    PACO_LOCAL_STORAGE_DIR: temp,
    PACO_HEALTH_FILE: file,
    PACO_EMAIL_ENABLED: "true",
    PACO_REMINDER_ADMIN_ID: adminId,
  });
  t.mock.method(globalThis, "fetch", async () =>
    assert.fail("aucune requête autorisée"),
  );
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  try {
    await db.query("insert into auth.users(id) values($1)", [adminId]);
    await db.query(
      "insert into studio.studio_members(user_id,role) values($1,'admin')",
      [adminId],
    );
    const now = new Date("2032-01-04T09:00:00Z");
    const monday = "2032-01-05";
    await heartbeat(now);
    assert.equal(await readFile(file, "utf8"), now.toISOString());
    const first = (await db.query("select * from studio.paco_heartbeats")).rows;
    assert.equal(first.find((r) => r.component === "worker").ok, true);
    assert.equal(first.find((r) => r.component === "kit").ok, false);
    assert.equal(first.find((r) => r.component === "storage").ok, true);
    process.env.PACO_LOCAL_STORAGE_DIR = "chemin-relatif";
    await heartbeat(new Date(now.getTime() + 60000));
    const {
      rows: [storage],
    } = await db.query(
      "select ok,success_at from studio.paco_heartbeats where component='storage'",
    );
    assert.equal(storage.ok, false);
    assert.equal(storage.success_at.toISOString(), now.toISOString());
    await db.query("update studio.paco_settings set notifications=true");
    await db.query("insert into studio.paco_weeks(monday) values($1)", [
      monday,
    ]);
    const mails: string[] = [];
    const capture = async (mail: { text: string; adminId: string }) => {
      assert.equal(mail.adminId, adminId);
      mails.push(mail.text);
      throw new Error("Perte de réponse du fournisseur");
    };
    await remind(monday, new Date(now.getTime() - 1), capture);
    assert.equal(mails.length, 0);
    await Promise.all([
      remind(monday, now, capture),
      remind(monday, now, capture),
    ]);
    await remind(monday, now, capture);
    assert.equal(mails.length, 1);
    assert.match(mails[0], /0 vidéos à vérifier/);
    assert.match(mails[0], /admin\/studio-paco\?semaine=2032-01-05/);
    const { rows } = await db.query(
      "select ready,blocked,email_state from studio.paco_reminders",
    );
    assert.deepEqual(rows, [{ ready: 0, blocked: 7, email_state: "unknown" }]);
    await db.query("update studio.studio_members set role='editor'");
    await db.query(
      "insert into studio.paco_weeks(monday) values('2032-01-12')",
    );
    await remind("2032-01-12", new Date("2032-01-11T09:00:00Z"), capture);
    assert.equal(mails.length, 1);
    assert.equal(
      (
        await db.query(
          "select email_state from studio.paco_reminders where monday='2032-01-12'",
        )
      ).rows[0].email_state,
      "failed",
    );
  } finally {
    await db.end();
  }
});
