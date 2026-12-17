import { randomBytes } from "node:crypto";
import type { PoolClient } from "pg";
import { z } from "zod";
import { accounts, type Rubric, type Content, type Delivery } from "./types";
import { captionWithTags, validateContent } from "./content";
import { fingerprint, reviewFingerprint } from "./fingerprint";
import { exactRender } from "./weekly-review";
import { captions } from "./captions";
import { rateLimit, transaction, StudioError } from "./db";
import { manifestHash, pacoVoiceId } from "./kit";
import { makeDigest } from "./make-pairing";
import {
  authorizeClaim,
  readForm,
  runId,
  json,
  makeError,
  tokenHash,
  verifyToken,
  validateSignedExport,
  parisWindow,
  lowerUuid,
} from "./make-http";

const schema = z.strictObject({
  mode: z.enum(["preflight", "live"]),
  run_id: runId,
  day: z.iso.date(),
  tiktok: z.enum(["on", "off"]),
  instagram_id: z.string().max(64),
  facebook_id: z.string().max(64),
  youtube_id: z.string().max(64),
});
type Form = z.infer<typeof schema>;
type MainNetwork = keyof typeof accounts;
const networks = Object.keys(accounts) as MainNetwork[];
type Batch = {
  id: string;
  frozen_at: Date | null;
  paused: boolean;
  content: Content;
  rubric: Rubric;
  fingerprint: string;
  path: string;
  sha256: string;
  versionId: string;
  assetId: string;
  jobId: string;
  userId: string;
  reviewId: string;
  attestation: string | null;
  technical: Record<string, unknown>;
  duration_ms: number;
};
type Target = Delivery & { eligible: boolean };

export type MakeServices = {
  isLive: () => boolean;
  now: () => Date;
  origin: string | undefined;
  storageReady: () => Promise<boolean>;
  exportExists: (path: string, sha256: string) => Promise<boolean>;
  signExport: (path: string, seconds: number) => Promise<string>;
  tiktokCandidate: (
    db: PoolClient,
    slot: string,
  ) => Promise<{ account_id: string; consent_id: string } | null>;
};

function accountChecks(form: Form) {
  const instagram = form.instagram_id === accounts.instagram;
  const facebook = form.facebook_id === accounts.facebook;
  const youtube = form.youtube_id === accounts.youtube;
  return {
    instagram,
    facebook,
    youtube,
    accounts: instagram && facebook && youtube,
  };
}

// Each storage operation has its own wall-clock budget. Failure rolls back
// pending grants, even if a remote signer finishes after the deadline.
async function bounded<T>(operation: Promise<T>, limit = 6500): Promise<T> {
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation,
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => reject(new Error("storage_timeout")), limit);
      }),
    ]);
  } finally {
    clearTimeout(timeout);
  }
}

async function preflight(form: Form, services: MakeServices) {
  const clock = parisWindow(services.now());
  const storage = await bounded(services.storageReady()).catch(() => false);
  return transaction(async (db) => {
    const state = await db.query(`select enabled,paused,
        to_regclass('studio.paco_slots') is not null
        and to_regclass('studio.paco_approvals') is not null
        and to_regclass('studio.paco_versions') is not null
        and to_regclass('studio.paco_assets') is not null
        and to_regclass('studio.paco_deliveries') is not null
        and to_regclass('studio.paco_attempts') is not null
        and to_regclass('studio.paco_attestations') is not null
        and to_regclass('studio.paco_decisions') is not null
        and to_regclass('studio.paco_proposals') is not null
        and to_regclass('studio.paco_runs') is not null as schema
        from studio.paco_settings where singleton`);
    const settings = state.rows[0];
    const checks = {
      auth: true,
      ...accountChecks(form),
      schema: settings?.schema === true,
      schedule: form.day === clock.day && clock.open,
      day_matches: clock.day === form.day,
      storage,
      server_enabled: services.isLive(),
      studio_enabled: settings?.enabled === true && !settings.paused,
      write_performed: false,
    };
    await db.query(
      "insert into studio.paco_checks(run_id,day,checks) values($1,$2,$3)",
      [form.run_id, form.day, checks],
    );
    return { action: "preflight", checks };
  }, "make");
}

async function loadBatch(db: PoolClient, day: string) {
  const { rows } = await db.query<Batch>(
    `
    select s.id,s.frozen_at,s.paused,v.content,v.fingerprint,e.rubric,a.path,a.sha256,a.duration_ms,a.technical,
      v.id as "versionId",a.id as "assetId",p.user_id as "userId",r.id as "reviewId",j.id as "jobId",t.fingerprint as attestation
      from studio.paco_slots s
      join studio.paco_versions v on v.id=s.version_id
      join studio.paco_episodes e on e.id=v.episode_id and e.current_version_id=v.id
      join studio.paco_approvals p on p.id=s.approval_id and p.version_id=v.id and p.revoked_at is null
        and p.fingerprint=v.fingerprint and p.accounts=$2::jsonb
      join studio.studio_members m on m.user_id=p.user_id and m.role='admin'
      join studio.paco_assets a on a.id=p.asset_id and a.sha256=p.sha256 and a.kind='export'
        and a.technical->'ok'='true'::jsonb and a.technical->>'sha256'=a.sha256 and a.verified and not a.test_only and a.duration_ms between 3000 and 90000
        and a.version_id=v.id and a.path=v.id::text||'/'||a.id::text||'.mp4'
      join studio.paco_reviews r on r.id=p.review_id and r.version_id=v.id and r.asset_id=a.id and r.sha256=a.sha256 and r.user_id=p.user_id
      join studio.paco_render_jobs j on j.version_id=v.id and j.output_id=a.id and j.state='done'
        and coalesce(a.technical->>'fingerprint',v.fingerprint)=v.fingerprint
        and coalesce(a.technical->>'jobId',j.id::text)=j.id::text
        and coalesce(a.technical->>'versionId',v.id::text)=v.id::text
      left join studio.paco_attestations t on t.review_id=r.id
     where s.day=$1 and s.scheduled_at=(s.day+time '18:00') at time zone 'Europe/Paris'
       and ( (v.created_by is not null and t.review_id is null and not exists(select from studio.paco_proposals where version_id=v.id))
         or (t.job_id=j.id and j.kind='render' and t.sources and t.rights and t.youtube and exists(
           select from studio.paco_proposals q join studio.paco_decisions d on d.proposal_id=q.id
           where q.episode_id=e.id and q.version_id=v.id and q.asset_id=a.id and q.job_id=j.id and q.state='scheduled'
             and d.decision='approve' and d.user_id=r.user_id and d.asset_id=a.id and d.version_id=v.id and d.day=s.day
             and d.attestations->>'reviewId'=r.id::text and d.attestations->>'fingerprint'=t.fingerprint
         )))
       and not exists (select from studio.paco_render_jobs x where x.version_id=v.id and
         (x.state in ('running','queued') or x.created_at>r.created_at))
       and not exists (
          select 1 from studio.paco_slots dispatched
          join studio.paco_approvals previous on previous.id=dispatched.approval_id
          where dispatched.frozen_at is not null and dispatched.id<>s.id and previous.sha256=a.sha256
       )
     for update of s skip locked for share of p,e`,
    [day, accounts],
  );
  return rows[0] as Batch | undefined;
}

function details(content: Content, platform: MainNetwork) {
  const tags = content.hashtags;
  if (platform === "instagram")
    return { caption: captionWithTags(content.instagram.caption, tags) };
  const { title, description } = content[platform];
  const base = { title, description: captionWithTags(description, tags) };
  if (platform === "facebook") return base;
  return {
    ...base,
    made_for_kids: content.youtube.made_for_kids,
    contains_synthetic_media: content.youtube.contains_synthetic_media,
  };
}

async function issue(
  db: PoolClient,
  form: Form,
  target: Delivery,
  consentId?: string,
) {
  const token = randomBytes(32).toString("base64url");
  await db.query(
    `insert into studio.paco_attempts(delivery_id,run_id,token_hash,expires_at,consent_id)
       values ($1,$2,$3,clock_timestamp()+interval '2 hours',$4)`,
    [target.id, form.run_id, tokenHash(token), consentId ?? null],
  );
  const result = await db.query(
    `update studio.paco_deliveries set state='claimed',error=null,updated_at=clock_timestamp()
      where id=$1 and state='pending'`,
    [target.id],
  );
  if (result.rowCount !== 1) throw new Error("claim_conflict");
  return {
    action: "send",
    account_id: target.account_id,
    delivery_id: target.id,
    receipt_token: token,
  };
}

// No provider requests here. Isolate this optional branch with a savepoint.
async function tiktok(
  db: PoolClient,
  services: MakeServices,
  form: Form,
  slot: Batch,
  existing?: Target,
) {
  const disabled = { action: "skip", reason: "disabled" };
  if (form.tiktok === "off" || (slot.frozen_at && !existing?.eligible))
    return disabled;
  await db.query("savepoint tiktok");
  try {
    // Account changes and consent withdrawal use the same lock. Do not
    // delay the other networks when an operator is changing the account.
    const lock = await db.query(
      "select pg_try_advisory_xact_lock(9240027,32) as acquired",
    );
    if (!lock.rows[0].acquired)
      return { action: "skip", reason: "consent_busy" };
    const consent = await services.tiktokCandidate(db, slot.id);
    if (
      !consent ||
      !lowerUuid.safeParse(consent.consent_id).success ||
      !consent.account_id ||
      (existing &&
        (existing.account_id !== consent.account_id || !existing.eligible))
    )
      return disabled;
    const target =
      existing ??
      (
        await db.query<Delivery>(
          "insert into studio.paco_deliveries(slot_id,platform,account_id,state) values($1,'tiktok',$2,'pending') returning *",
          [slot.id, consent.account_id],
        )
      ).rows[0];
    return {
      ...(await issue(db, form, target, consent.consent_id)),
      approval: "confirmed",
      consent_id: consent.consent_id,
    };
  } catch {
    await db.query("rollback to savepoint tiktok");
    await db.query(
      "insert into studio.paco_events(kind,detail) values('tiktok_unavailable',$1)",
      [form.day],
    );
    return { action: "skip", reason: "unavailable" };
  } finally {
    await db.query("release savepoint tiktok");
  }
}

// Bind this installation to the account that requested personal review.
// An imported file or a later administrator cannot take the weekly route.
export function ownerApproved(
  slot: Pick<Batch, "userId" | "technical" | "attestation">,
  ownerHash: string | undefined,
) {
  return (
    !!ownerHash &&
    verifyToken(slot.userId, ownerHash) &&
    !!slot.attestation &&
    slot.technical.kit === manifestHash &&
    slot.technical.voiceId === pacoVoiceId &&
    slot.technical.voice === "Mon Mono - Paco" &&
    slot.technical.outroFrames === 138
  );
}

async function claim(form: Form, services: MakeServices) {
  if (!services.isLive()) return { action: "skip", reason: "disabled" };
  return transaction(async (db) => {
    const run = await db.query(
      `insert into studio.paco_runs(run_id,day,action,reason)
      values($1,$2,'skip','not_ready') on conflict(run_id) do nothing`,
      [form.run_id, form.day],
    );
    if (!run.rowCount) return { action: "skip", reason: "duplicate_run" };
    async function skip(reason: string) {
      await db.query("update studio.paco_runs set reason=$2 where run_id=$1", [
        form.run_id,
        reason,
      ]);
      return { action: "skip", reason };
    }
    const checks = accountChecks(form);
    if (
      !checks.instagram ||
      !checks.facebook ||
      (form.youtube_id && !checks.youtube)
    )
      return skip("account_mismatch");
    const now = parisWindow(services.now());
    if (form.day !== now.day || !now.open) return skip("outside_schedule");
    const settings = await db.query(
      "select enabled,paused from studio.paco_settings where singleton for share",
    );
    if (!settings.rows[0]?.enabled || settings.rows[0].paused)
      return skip("suspended");
    const slot = await loadBatch(db, form.day);
    if (!slot) return skip("no_approved_episode");
    if (slot.paused) return skip("suspended");
    if (
      (process.env.PACO_MAKE_PAIRING === "enabled" ||
        process.env.PACO_REVIEWER_SHA256 !== undefined) &&
      !ownerApproved(slot, process.env.PACO_REVIEWER_SHA256)
    )
      return skip("invalid_approval");
    const binding = {
      versionId: slot.versionId,
      assetId: slot.assetId,
      jobId: slot.jobId,
      sha256: slot.sha256,
      contentHash: slot.fingerprint,
    };
    if (
      (slot.attestation !== null &&
        (!exactRender(binding, slot.technical) ||
          reviewFingerprint({
            ...binding,
            userId: slot.userId,
            reviewId: slot.reviewId,
          }) !== slot.attestation)) ||
      validateContent(
        slot.content,
        form.day,
        slot.rubric,
        services.now(),
        slot.attestation !== null,
      ).length ||
      captions(slot.content.subtitles, slot.duration_ms).error ||
      fingerprint(slot.content) !== slot.fingerprint ||
      !/^[a-f0-9]{64}$/.test(slot.sha256)
    )
      return skip("invalid_approval");

    const { rows } = await db.query<Target>(
      `
      select d.*,d.state='pending' and
        (not $2::boolean or d.rearmed_at is not null) and
        not exists (select 1 from studio.paco_attempts a where a.delivery_id=d.id
          and (d.rearmed_at is null or a.created_at>=d.rearmed_at)) as eligible
      from studio.paco_deliveries d where d.slot_id=$1 order by d.platform for update of d`,
      [slot.id, Boolean(slot.frozen_at)],
    );
    const targets = new Map(rows.map((d) => [d.platform, d]));
    if (networks.some((key) => targets.get(key)?.account_id !== accounts[key]))
      return skip("account_mismatch");
    if (!rows.some((d) => d.eligible)) return skip("already_claimed");

    if (!checks.youtube && targets.get("youtube")?.eligible) {
      const id = targets.get("youtube")!.id;
      await db.query(
        "update studio.paco_deliveries set state='failed_before_send',error='youtube_missing',updated_at=clock_timestamp() where id=$1",
        [id],
      );
      await db.query(
        "insert into studio.paco_events(kind,delivery_id,detail) values('youtube_missing',$1,$2)",
        [id, form.day],
      );
    }
    const ready = networks.filter((p) => targets.get(p)!.eligible && checks[p]);
    if (
      !ready.length &&
      !(targets.get("tiktok")?.eligible && form.tiktok === "on")
    )
      return skip("nothing_to_send");

    let video_url: string;
    try {
      if (
        !(await bounded(services.exportExists(slot.path, slot.sha256), 12500))
      )
        return skip("export_unavailable");
      video_url = validateSignedExport(
        await bounded(services.signExport(slot.path, 7200)),
        slot.path,
        services.origin,
      );
    } catch {
      return skip("export_unavailable");
    }
    const clock = parisWindow(services.now());
    if (!services.isLive() || form.day !== clock.day || !clock.open)
      return skip("outside_schedule");

    const response: Record<string, object> = {};
    for (const platform of networks) {
      const target = targets.get(platform)!;
      if (ready.includes(platform)) {
        response[platform] = {
          ...(await issue(db, form, target)),
          ...details(slot.content, platform),
        };
      } else {
        response[platform] = {
          action: "skip",
          reason: checks[platform]
            ? "already_" + target.state
            : "youtube_missing",
        };
      }
    }
    const optional = await tiktok(
      db,
      services,
      form,
      slot,
      targets.get("tiktok"),
    );
    if (!ready.length && optional.action !== "send")
      return skip("nothing_to_send");
    await db.query(
      "update studio.paco_slots set frozen_at=clock_timestamp() where id=$1 and frozen_at is null",
      [slot.id],
    );
    await db.query(
      "update studio.paco_runs set action='publish',reason='approved' where run_id=$1",
      [form.run_id],
    );
    return {
      action: "publish",
      approval: "approved",
      video_url,
      ...response,
      tiktok: optional,
    };
  }, "make");
}

// A configured server key always takes priority. The pairing path only accepts
// a 32-byte key, never the digest that the Studio stores.
export async function authenticateMake(
  req: Request,
  env: Record<string, string | undefined> = process.env,
  readDigest = makeDigest,
) {
  if (env.PACO_MAKE_KEY !== undefined || env.PACO_MAKE_PAIRING !== "enabled")
    return authorizeClaim(req, env.PACO_MAKE_KEY);
  const sent = req.headers.get("x-paco-key");
  if (!sent || !/^[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(sent))
    throw new StudioError("invalid_key", 401);
  const digest = await readDigest();
  if (!digest || !verifyToken(sent, digest))
    throw new StudioError("invalid_key", 401);
}

export async function makeClaim(req: Request, services: MakeServices) {
  try {
    await authenticateMake(req);
    const form = await readForm(req, schema);
    await rateLimit("claim", 120);
    const result =
      form.mode === "preflight"
        ? await preflight(form, services)
        : await claim(form, services);
    return json({
      contract: "paco.make.v1",
      day: form.day,
      run_id: form.run_id,
      ...result,
    });
  } catch (error) {
    return makeError(error);
  }
}
