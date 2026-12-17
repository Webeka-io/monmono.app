import { z } from "zod";
import { StudioError, transaction } from "./db";

const sha256 = z.string().regex(/^[0-9a-f]{64}$/);

export async function pairMake(userId: string, digest: string): Promise<void> {
  if (
    process.env.PACO_MAKE_PAIRING !== "enabled" ||
    process.env.PACO_MAKE_KEY !== undefined ||
    process.env.PACO_PUBLISH_ENABLED === "true"
  )
    throw new StudioError("L’appairage Make est désactivé.", 403);
  if (!z.uuid().safeParse(userId).success || !sha256.safeParse(digest).success)
    throw new StudioError("Identifiant ou empreinte invalide.", 400);

  await transaction(async (db) => {
    // A row lock alone would allow a second administrator to be added.
    await db.query("lock table studio.studio_members in share mode");
    const admins = await db.query(
      "select user_id from studio.studio_members where role='admin'",
    );
    if (admins.rowCount !== 1 || admins.rows[0].user_id !== userId)
      throw new StudioError("Un administrateur unique est requis.", 403);

    const settings = await db.query(
      "select singleton from studio.paco_settings where singleton and not enabled and paused for update",
    );
    if (settings.rowCount !== 1)
      throw new StudioError("Suspendez et désactivez la diffusion.", 409);

    const inserted = await db.query(
      `insert into studio.paco_make_pairing (digest,created_by)
       select $1,$2 where not exists (select from studio.paco_checks)
       on conflict do nothing`,
      [digest, userId],
    );
    if (inserted.rowCount !== 1)
      throw new StudioError("Make a déjà été appairé ou contrôlé.", 409);
  });
}

export async function makeDigest(): Promise<string | null> {
  return transaction(async (db) => {
    const { rows } = await db.query<{ digest: string }>(
      "select digest from studio.paco_make_pairing",
    );
    return rows[0]?.digest ?? null;
  }, "make");
}
