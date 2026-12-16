import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Client } from "pg";
import { createStudioDatabase } from "./studio-database";
import { makeFixture } from "./studio-make-fixture";

test("Le repli retire l’accès technique et conserve les versions, sans rallumer la diffusion", async (t) => {
  await createStudioDatabase(t);
  const { versionId } = await makeFixture(t, "2032-01-19");
  const db = new Client({ connectionString: process.env.PACO_DATABASE_URL });
  await db.connect();
  try {
    await db.query(
      readFileSync("supabase/rollback/20261216000100_studio.sql", "utf8"),
    );
    const withdrawn = await db.query(
      "select to_regclass('studio.paco_slots') is null as missing,has_schema_privilege('paco_admin','studio_hold_20261216000100','usage') as visible",
    );
    assert.deepEqual(withdrawn.rows, [{ missing: true, visible: false }]);
    await db.query(
      readFileSync("supabase/rollback/restore_studio.sql", "utf8"),
    );
    const restored = await db.query(
      "select id,paused,enabled from studio.paco_versions,studio.paco_settings where id=$1",
      [versionId],
    );
    assert.deepEqual(restored.rows, [
      { id: versionId, paused: true, enabled: false },
    ]);
  } finally {
    await db.end();
  }
});
