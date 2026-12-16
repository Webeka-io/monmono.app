import { createHmac, timingSafeEqual } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";
import { StudioError, transaction, consumeQuota } from "./db";
import {
  json,
  readForm,
  receipt,
  makeError,
  lowerUuid,
  parisWindow,
  runId,
  tokenHash,
  verifyToken,
} from "./make-http";
import { validateContent } from "./content";
import { fingerprint } from "./fingerprint";
import { accounts, type Content, type Rubric } from "./types";
import {
  type Account,
  type Capabilities,
  type Selection,
  selection,
  socialId,
  checkSelection,
  tiktokConfig,
} from "./tiktok-zernio";

export type Target = Account & {
  slot_id: string;
  version_id: string;
  approval_id: string;
  sha256: string;
  path: string;
  day: string;
  duration_ms: number;
  content: Content;
  rubric: Rubric;
  fingerprint: string;
  enabled: boolean;
  open: boolean;
  started: boolean;
  linked_at: Date;
  consent_id: string | null;
  settings: unknown;
  proof: string | null;
  user_id: string | null;
};

// All account changes, withdrawals and the final handoff use this same
// transaction lock. No network request is made in the three-network claim.
export async function lockTiktok(db: PoolClient) {
  await db.query("select pg_advisory_xact_lock(9240027,32)");
}
export async function target(
  db: PoolClient,
  by: { slotId: string } | { versionId: string },
  profile: string,
) {
  const result = await db.query<Target>(
    `
 select s.id slot_id,s.version_id,s.approval_id,s.day::text as day,
        s.frozen_at is not null started, m.enabled and not m.paused as open,
        v.content,v.fingerprint,e.rubric,a.sha256,a.path,a.duration_ms,
        t.enabled,t.username,t.account_id,t.profile_id,t.linked_at,
        c.id consent_id,c.settings,c.user_id,c.proof
 from studio.paco_slots s
 join studio.paco_approvals b on b.id=s.approval_id and b.version_id=s.version_id and b.revoked_at is null
 join studio.studio_members reviewer on reviewer.user_id=b.user_id and reviewer.role='admin' and b.accounts=$3::jsonb
 join studio.paco_assets a on a.id=b.asset_id and a.kind='export' and a.verified and not a.test_only
   and a.sha256=b.sha256 and a.duration_ms between 3000 and 90000
 join studio.paco_reviews r on r.id=b.review_id and r.sha256=a.sha256 and r.asset_id=a.id and r.version_id=b.version_id
 join studio.paco_versions v on v.id=b.version_id and v.fingerprint=b.fingerprint
 join studio.paco_episodes e on e.id=v.episode_id and e.current_version_id=v.id
 join studio.paco_versions asset_version on asset_version.id=a.version_id and asset_version.episode_id=e.id
 join studio.paco_settings m on m.singleton
 join studio.tiktok_account t on t.singleton and t.profile_id=$2 and t.account_id is not null
 left join lateral (
   select c.* from studio.tiktok_consents c
   join studio.studio_members op on op.user_id=c.user_id and op.role='admin'
   where c.version_id=v.id and c.day=s.day and c.revoked_at is null and c.sha256=a.sha256
     and c.account_id=t.account_id and c.username=t.username and c.created_at>=t.linked_at
   order by c.created_at desc limit 1
 ) c on true
 where ${"slotId" in by ? "s.id" : "s.version_id"}=$1 and not s.paused
 and s.scheduled_at=(s.day+time '18:00') at time zone 'Europe/Paris'
 and exists(select from studio.paco_render_jobs j where j.output_id=a.id and j.kind='import' and j.state='done')
 limit 1`,
    ["slotId" in by ? by.slotId : by.versionId, profile, accounts],
  );
  const item = result.rows[0];
  if (
    !item ||
    !item.linked_at ||
    !item.username ||
    fingerprint(item.content) !== item.fingerprint ||
    validateContent(item.content, item.day, item.rubric).length
  )
    return null;
  return item;
}

function binding(t: Target, user: string) {
  return JSON.stringify([
    user,
    t.slot_id,
    t.version_id,
    t.approval_id,
    t.sha256,
    t.fingerprint,
    t.day,
    "18:00 Europe/Paris",
    t.profile_id,
    t.account_id,
    t.username,
    t.linked_at,
  ]);
}

export function previewTicket(t: Target, user: string, issued = Date.now()) {
  const key = process.env.ZERNIO_API_KEY;
  if (!key) throw new StudioError("Connexion Zernio indisponible.", 503);
  return (
    issued +
    "." +
    createHmac("sha256", key)
      .update("preview:" + issued + ":" + binding(t, user))
      .digest("hex")
  );
}
export function checkTicket(t: Target, user: string, ticket: string) {
  const stamp = Number(ticket.split(".")[0]);
  if (
    !Number.isSafeInteger(stamp) ||
    Date.now() - stamp < t.duration_ms - 500 ||
    Date.now() - stamp > 900000 ||
    !/^\d{13}\.[a-f0-9]{64}$/.test(ticket) ||
    !timingSafeEqual(
      Buffer.from(ticket),
      Buffer.from(previewTicket(t, user, stamp)),
    )
  )
    throw new StudioError(
      "Regarde la vidéo jusqu’au bout. Si l’aperçu a expiré, recharge la page.",
      409,
    );
}

export function evidence(t: Target, user: string, options: Selection) {
  return tokenHash(binding(t, user) + JSON.stringify(selection.parse(options)));
}
export function validConsent(t: Target | null) {
  if (!t?.open || !t.enabled || !t.consent_id || !t.user_id) return null;
  const choices = selection.safeParse(t.settings);
  if (!choices.success || t.proof !== evidence(t, t.user_id, choices.data))
    return null;
  return { ...t, consent_id: t.consent_id, settings: choices.data };
}
export async function tiktokCandidate(db: PoolClient, slotId: string) {
  const config = tiktokConfig();
  if (!config?.active) return null;
  const {
    rows: [locked],
  } = await db.query(
    "select pg_try_advisory_xact_lock(9240027,32) as acquired",
  );
  if (!locked.acquired) return null;
  const current = validConsent(await target(db, { slotId }, config.profile));
  return current
    ? { account_id: current.account_id, consent_id: current.consent_id }
    : null;
}

export const orderSchema = z.strictObject({
  day: z.iso.date(),
  run_id: runId,
  delivery_id: lowerUuid,
  account_id: socialId,
  consent_id: lowerUuid,
});
export type Order = z.infer<typeof orderSchema>;
export function assertWindow(day: string, now: Date) {
  const window = parisWindow(now);
  if (!window.open || window.day !== day)
    throw new StudioError("outside_window", 409);
}

async function authenticatedAttempt(
  db: PoolClient,
  order: Order,
  token: string,
  lock: boolean,
) {
  const {
    rows: [at],
  } = await db.query(
    `
  select a.id,a.token_hash,a.received_at,d.slot_id,d.state,a.expires_at <= clock_timestamp() as expired
  from studio.paco_attempts a join studio.paco_deliveries d on d.id=a.delivery_id
  join studio.paco_slots s on s.id=d.slot_id
  where d.platform='tiktok' and d.id=$1 and d.account_id=$2 and a.run_id=$3 and a.consent_id=$4
    and s.day=$5 and s.frozen_at is not null and a.token_hash=$6
    and (d.rearmed_at is null or a.created_at>=d.rearmed_at)
  ${lock ? "for update of a,d" : ""}`,
    [
      order.delivery_id,
      order.account_id,
      order.run_id,
      order.consent_id,
      order.day,
      tokenHash(token),
    ],
  );
  if (!at || !verifyToken(token, at.token_hash) || at.expired)
    throw new StudioError("invalid_token", 401);
  return at;
}

export async function enqueue(
  db: PoolClient,
  order: Order,
  token: string,
  profile: string,
  inspect: (account: Account) => Promise<Capabilities>,
  now = new Date(),
) {
  assertWindow(order.day, now);
  await lockTiktok(db);
  // Recheck expiry and binding under the same lock as consent withdrawal.
  const at = await authenticatedAttempt(db, order, token, true);
  if (at.received_at) {
    const existing = await db.query(
      "select 1 from studio.tiktok_jobs where attempt_id=$1 and consent_id=$2",
      [at.id, order.consent_id],
    );
    if (existing.rowCount) return;
    throw new StudioError("receipt_conflict", 409);
  }
  const t = validConsent(await target(db, { slotId: at.slot_id }, profile));
  if (
    at.state !== "claimed" ||
    !t ||
    t.day !== order.day ||
    t.account_id !== order.account_id ||
    t.consent_id !== order.consent_id
  )
    throw new StudioError("invalid_consent", 409);
  checkSelection(t.settings, await inspect(t), t.duration_ms);
  await db.query(
    "insert into studio.tiktok_jobs(attempt_id,consent_id,state) values ($1,$2,'queued')",
    [at.id, t.consent_id],
  );
  await db.query(
    "update studio.paco_attempts set received_at=now(),outcome='queued' where id=$1",
    [at.id],
  );
  await db.query(
    "insert into studio.paco_events(kind,delivery_id) values ('tiktok_queued',$1)",
    [order.delivery_id],
  );
}

// The HTTP route supplies the only production adapter. Tests pass isolated
// capabilities and a fixed clock; neither is controlled by the request.
export async function makeTiktok(
  req: Request,
  service: {
    config: ReturnType<typeof tiktokConfig>;
    inspect: (a: Account) => Promise<Capabilities>;
    now: () => Date;
  },
) {
  try {
    const token = receipt(req);
    const fields = await readForm(req, orderSchema);
    const config = service.config;
    if (!config?.active) throw new StudioError("disabled", 503);
    assertWindow(fields.day, service.now());
    // Unknown tokens cannot take the shared TikTok lock or consume a quota.
    // Commit the charge before the provider call, including failed calls.
    await transaction(async (db) => {
      const at = await authenticatedAttempt(db, fields, token, false);
      await consumeQuota(db, "tiktok:" + at.id, 120);
    }, "make");
    await transaction(
      (db) =>
        enqueue(
          db,
          fields,
          token,
          config.profile,
          service.inspect,
          service.now(),
        ),
      "make",
    );
    return json({ ok: true, state: "queued" }, 202);
  } catch (e) {
    return makeError(e);
  }
}
