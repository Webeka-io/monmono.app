import { z } from "zod";
import { authorize, fail } from "@/lib/studio/admin";
import { transaction, StudioError } from "@/lib/studio/db";
import { oauthHash } from "@/lib/studio/tiktok-oauth";
import { lockTiktok } from "@/lib/studio/tiktok";
import {
  handle,
  socialId,
  tiktokConfig,
  creator,
} from "@/lib/studio/tiktok-zernio";

export const runtime = "nodejs";
const responseSchema = z.object({
  paco_state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  paco_handle: handle,
  connected: z.literal("tiktok"),
  profileId: socialId,
  accountId: socialId,
});
export async function GET(req: Request) {
  const who = await authorize(req, true).catch(() => null);
  if (!who) return fail(new StudioError("Accès administrateur requis.", 403));
  const finish = (ok: boolean) =>
    new Response(null, {
      status: 303,
      headers: {
        Location: "/admin/studio-paco?tiktok=" + (ok ? "connected" : "failed"),
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  try {
    const config = tiktokConfig();
    const url = new URL(req.url);
    if (
      !config ||
      url.origin !== "https://www.monmono.app" ||
      url.search.length > 4096
    )
      return finish(false);
    for (const key of url.searchParams.keys())
      if (url.searchParams.getAll(key).length !== 1) return finish(false);
    const fields = responseSchema.parse(Object.fromEntries(url.searchParams));
    if (fields.profileId !== config.profile) return finish(false);
    const hash = await oauthHash(
      fields.paco_state,
      who.userId,
      fields.paco_handle,
      config.profile,
    );
    const removed = await transaction((db) =>
      db.query(
        "delete from studio.tiktok_oauth where hash=$1 and user_id=$2 and expires_at>now() returning hash",
        [hash, who.userId],
      ),
    );
    if (!removed.rowCount) return finish(false);
    await creator({
      account_id: fields.accountId,
      username: fields.paco_handle,
      profile_id: config.profile,
    });
    await transaction(async (db) => {
      await lockTiktok(db);
      await db.query(
        "update studio.tiktok_consents set revoked_at=now() where revoked_at is null",
      );
      await db.query(
        `update studio.tiktok_account set profile_id=$1,account_id=$2,username=$3,
      linked_at=now(),linked_by=$4,enabled=false where singleton`,
        [config.profile, fields.accountId, fields.paco_handle, who.userId],
      );
      await db.query(
        "insert into studio.paco_events(kind,actor_id) values ('tiktok_linked',$1)",
        [who.userId],
      );
    });
    return finish(true);
  } catch {
    return finish(false);
  }
}
