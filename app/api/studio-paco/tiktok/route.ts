import { readJson } from "@/lib/ai/request";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { origin } from "@/lib/server";
import { authorize, fail } from "@/lib/studio/admin";
import { transaction, StudioError } from "@/lib/studio/db";
import {
  json,
  parisWindow,
  validateSignedExport,
} from "@/lib/studio/make-http";
import { oauthHash } from "@/lib/studio/tiktok-oauth";
import {
  target,
  evidence,
  lockTiktok,
  previewTicket,
  checkTicket,
} from "@/lib/studio/tiktok";
import {
  tiktokConfig,
  handle,
  connectUrl,
  creator,
  selection,
  checkSelection,
  socialId,
} from "@/lib/studio/tiktok-zernio";
import { signExport } from "@/lib/studio/storage";

export const runtime = "nodejs";
const commands = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("connect"), username: handle }),
  z.strictObject({
    action: z.literal("toggle"),
    enabled: z.boolean(),
    account: socialId,
  }),
  z.strictObject({ action: z.literal("preview"), versionId: z.uuid() }),
  z.strictObject({
    action: z.literal("consent"),
    versionId: z.uuid(),
    ticket: z.string().max(80),
    options: selection,
  }),
  z.strictObject({ action: z.literal("withdraw"), id: z.uuid() }),
]);
export async function GET(req: Request) {
  try {
    await authorize(req, true);
    const p = new URL(req.url).searchParams;
    if (p.size > 1 || (p.size && !p.has("version")))
      throw new StudioError("Paramètres invalides.");
    const id = p.size ? z.uuid().parse(p.get("version")) : null;
    const config = tiktokConfig();
    return await transaction(async (db) => {
      const {
        rows: [account],
      } = await db.query(
        "select username,account_id,profile_id,enabled from studio.tiktok_account where singleton",
      );
      const consent = id
        ? (
            await db.query(
              `select c.id,c.day::text as day,c.username,c.settings,c.created_at,
      exists(select 1 from studio.tiktok_jobs j where j.consent_id=c.id and j.state not in ('queued','sending')) sent
      from studio.tiktok_consents c where c.version_id=$1 and c.revoked_at is null order by created_at desc limit 1`,
              [id],
            )
          ).rows[0]
        : null;
      return json({
        configured: !!config,
        active: !!config?.active,
        enabled: !!account?.enabled,
        account:
          account?.profile_id === config?.profile ? account?.account_id : null,
        username: account?.username,
        consent: consent ?? null,
      });
    });
  } catch (error) {
    return fail(error);
  }
}

async function parse(req: Request) {
  if (new URL(req.url).search) throw new StudioError("Requête invalide.");
  const parsed = commands.safeParse(await readJson(req, 16384));
  if (!parsed.success)
    throw new StudioError("Vérifie les champs et les confirmations TikTok.");
  return parsed.data;
}
export async function POST(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    const cmd = await parse(req);
    if (cmd.action === "withdraw")
      return await transaction(async (db) => {
        await lockTiktok(db);
        const result = await db.query(
          `update studio.tiktok_consents c set revoked_at=now() where c.id=$1 and revoked_at is null
     and not exists(select from studio.tiktok_jobs j where j.consent_id=c.id and j.state not in ('queued','sending'))`,
          [cmd.id],
        );
        if (!result.rowCount)
          throw new StudioError(
            "Accord absent ou déjà transmis. Vérifie la diffusion.",
            409,
          );
        await db.query(
          "insert into studio.paco_events(kind,actor_id) values ('tiktok_withdrawn',$1)",
          [userId],
        );
        return json({ ok: true });
      });
    const config = tiktokConfig();
    if (cmd.action === "toggle")
      return await transaction(async (db) => {
        await lockTiktok(db);
        const {
          rows: [account],
        } = await db.query(
          "select account_id,profile_id,username from studio.tiktok_account where account_id=$1",
          [cmd.account],
        );
        if (!account)
          throw new StudioError("Compte modifié. Recharge la page.", 409);
        if (cmd.enabled) await creator(account);
        else
          await db.query(
            "update studio.tiktok_consents set revoked_at=now() where revoked_at is null",
          );
        await db.query(
          "update studio.tiktok_account set enabled=$1 where singleton",
          [cmd.enabled],
        );
        await db.query(
          "insert into studio.paco_events(kind,actor_id) values ($1,$2)",
          [cmd.enabled ? "tiktok_enabled" : "tiktok_disabled", userId],
        );
        return json({ ok: true });
      });
    if (!config) throw new StudioError("Zernio est désactivé.", 503);
    if (cmd.action === "connect") {
      const state = randomBytes(32).toString("base64url");
      const hash = await oauthHash(state, userId, cmd.username, config.profile);
      const callback = new URL("/api/studio-paco/tiktok/callback", origin());
      if (callback.protocol !== "https:")
        throw new StudioError("Retour HTTPS requis.");
      callback.searchParams.set("paco_state", state);
      callback.searchParams.set("paco_handle", cmd.username);
      await transaction(async (db) => {
        await db.query(
          "delete from studio.tiktok_oauth where user_id=$1 or expires_at<=now()",
          [userId],
        );
        await db.query(
          "insert into studio.tiktok_oauth(hash,user_id,expires_at) values($1,$2,now()+interval '10 minutes')",
          [hash, userId],
        );
      });
      return json({ url: await connectUrl(config.profile, callback.href) });
    }
    return await transaction(async (db) => {
      if (cmd.action === "consent") await lockTiktok(db);
      const t = await target(db, { versionId: cmd.versionId }, config.profile);
      const now = parisWindow(new Date());
      if (
        !t ||
        t.started ||
        t.day < now.day ||
        (t.day === now.day && now.closed)
      )
        throw new StudioError(
          "Planifie d’abord une version approuvée, importée sans logo ni lien promotionnel. Le départ doit rester à venir.",
          409,
        );
      if (t.consent_id)
        throw new StudioError("Retire d’abord l’accord existant.", 409);
      const info = await creator(t);
      if (
        !info.creator.canPostMore ||
        info.postingLimits.maxVideoDurationSec * 1000 < t.duration_ms
      )
        throw new StudioError(
          "Durée ou plafond TikTok dépassé. Vérifie le compte et réessaie plus tard.",
          409,
        );
      if (cmd.action === "preview") {
        const url = validateSignedExport(await signExport(t.path, 900), t.path);
        return json({
          url,
          ticket: previewTicket(t, userId),
          info,
          day: t.day,
          username: t.username,
          caption: t.content.instagram.caption,
          sha256: t.sha256,
        });
      }
      checkTicket(t, userId, cmd.ticket);
      const previous = await db.query(
        "select 1 from studio.tiktok_consents where version_id=$1 and revoked_at>=to_timestamp($2::double precision/1000)",
        [t.version_id, Number(cmd.ticket.split(".")[0])],
      );
      if (previous.rowCount)
        throw new StudioError("L’accord a été retiré. Recharge l’aperçu.", 409);
      checkSelection(cmd.options, info, t.duration_ms);
      await db.query(
        `insert into studio.tiktok_consents(version_id,day,account_id,username,sha256,settings,user_id,proof)
      values ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          t.version_id,
          t.day,
          t.account_id,
          t.username,
          t.sha256,
          cmd.options,
          userId,
          evidence(t, userId, cmd.options),
        ],
      );
      await db.query(
        "insert into studio.paco_events(kind,actor_id) values ('tiktok_consent',$1)",
        [userId],
      );
      return json({ ok: true });
    });
  } catch (error) {
    return fail(error);
  }
}
