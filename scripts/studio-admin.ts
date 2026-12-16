import { z } from "zod";
import { transaction, closeStudioPools } from "../lib/studio/db";
async function main() {
  const [flag, userId, ...rest] = process.argv.slice(2);
  if (
    flag !== "--bootstrap" ||
    rest.length ||
    !z.uuid().safeParse(userId).success
  ) {
    console.error(
      "Usage · pnpm studio:admin --bootstrap <UUID Supabase existant>",
    );
    process.exitCode = 1;
    return;
  }
  await transaction(async (db) => {
    await db.query("select pg_advisory_xact_lock(9240027,1)");
    const result = await db.query(
      "insert into studio.studio_members(user_id,role) select $1,'admin' where not exists(select from studio.studio_members where role='admin') returning user_id",
      [userId],
    );
    if (!result.rowCount) throw new Error();
    await db.query(
      "insert into studio.paco_events(kind,actor_id) values('bootstrap_admin',$1)",
      [userId],
    );
  });
  console.log("Premier administrateur du Studio enregistré.");
}
main()
  .catch(() => {
    console.error(
      "Initialisation refusée. Vérifiez le projet, l’UUID et l’absence d’administrateur existant.",
    );
    process.exitCode = 1;
  })
  .finally(closeStudioPools);
