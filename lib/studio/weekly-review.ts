import type { PoolClient } from "pg";
import type { Member } from "./admin";
import { captions } from "./captions";
import { validateContent } from "./content";
import { StudioError, transaction } from "./db";
import { fingerprint, reviewFingerprint } from "./fingerprint";
import { manifestHash } from "./kit";
import { parisWindow } from "./make-http";
import { exportExists } from "./storage";
import { accounts, type Command, type Content, type Rubric } from "./types";

type Db = PoolClient;
type Program = Extract<Command, { action: "program" }>;
type Item = Program["items"][number];
type Decision = Extract<Command, { action: "attest" | "replace" | "correct" }>;
type Binding = {
  versionId: string;
  assetId: string;
  contentHash: string;
  jobId: string;
  sha256: string;
};
type Proposal = Binding & {
  id: string;
  day: string;
  state: string;
  path: string;
  duration_ms: number;
  content: Content;
  rubric: Rubric;
  technical: Record<string, unknown>;
};

export function exactRender(
  binding: Binding,
  technical: Record<string, unknown>,
) {
  return (
    technical.ok === true &&
    technical.sha256 === binding.sha256 &&
    technical.jobId === binding.jobId &&
    technical.versionId === binding.versionId &&
    technical.kit === manifestHash &&
    technical.fingerprint === binding.contentHash
  );
}

function proof(p: Binding, reviewId: string, userId: string) {
  return reviewFingerprint({
    versionId: p.versionId,
    assetId: p.assetId,
    jobId: p.jobId,
    contentHash: p.contentHash,
    sha256: p.sha256,
    reviewId,
    userId,
  });
}

async function proposal(db: Db, versionId: string, assetId?: string) {
  const {
    rows: [p],
  } = await db.query<Proposal>(
    `
    select p.id,p.day::text,p.state,e.rubric,v.id as "versionId",v.fingerprint as "contentHash",v.content,
      j.id as "jobId",a.id as "assetId",a.sha256,a.path,a.duration_ms,a.technical
    from studio.paco_proposals p
    join studio.paco_episodes e on e.id=p.episode_id and e.rubric=p.rubric and e.current_version_id=p.version_id
    join studio.paco_versions v on v.id=p.version_id and v.episode_id=e.id
    join studio.paco_render_jobs j on j.id=p.job_id and j.version_id=v.id and j.state='done' and j.kind='render'
    join studio.paco_assets a on a.id=j.output_id and a.id=p.asset_id and a.version_id=v.id and a.kind='export' and a.verified and not a.test_only
    where p.version_id=$1 and p.state in ('ready','scheduled')
      and not exists(select from studio.paco_render_jobs x where x.version_id=v.id and x.state in ('running','queued'))
    for update of p,e for share of j`,
    [versionId],
  );
  if (
    !p ||
    (assetId && assetId !== p.assetId) ||
    p.path !== p.versionId + "/" + p.assetId + ".mp4" ||
    fingerprint(p.content) !== p.contentHash ||
    !exactRender(p, p.technical)
  )
    throw new StudioError(
      "Proposition modifiée ou export de production manquant. Actualisez la semaine.",
      409,
    );
  return p;
}

async function verifyExport(p: Proposal, day: string, now: Date) {
  const errors = validateContent(p.content, day, p.rubric, now, true);
  const subtitle = captions(p.content.subtitles, p.duration_ms).error;
  if (subtitle) errors.push(subtitle);
  if (errors.length) throw new StudioError(errors.join(" "));
  if (!(await exportExists(p.path, p.sha256)))
    throw new StudioError("Export indisponible ou empreinte modifiée.", 409);
}

export async function recordReview(
  db: Db,
  userId: string,
  versionId: string,
  assetId: string,
  sha256: string,
  duration: number,
) {
  const watched = await db.query(
    `
    delete from studio.paco_previews where version_id=$1 and asset_id=$2 and user_id=$3
     and opened_at>clock_timestamp()-interval '30 minutes'
     and clock_timestamp()>=opened_at+($4::int * interval '1 millisecond')`,
    [versionId, assetId, userId, duration],
  );
  if (watched.rowCount !== 1)
    throw new StudioError(
      "Regardez l’aperçu en entier avant de confirmer la relecture.",
      409,
    );
  const {
    rows: [review],
  } = await db.query(
    "insert into studio.paco_reviews(version_id,asset_id,user_id,sha256,created_at) values ($1,$2,$3,$4,clock_timestamp()) returning id",
    [versionId, assetId, userId, sha256],
  );
  return review.id as string;
}

export async function decide(db: Db, who: Member, c: Decision, now: Date) {
  const p = await proposal(db, c.versionId, c.assetId);
  if (p.state !== "ready")
    throw new StudioError(
      "Révoquez la programmation avant de modifier cette vidéo.",
      409,
    );
  const user = who.userId;
  if (c.action === "attest") {
    if (c.rights !== true || c.sources !== true || c.youtube !== true)
      throw new StudioError(
        "Confirmez les sources, les droits et les déclarations YouTube.",
      );
    await verifyExport(p, p.day, now);
    const reviewId = await recordReview(
      db,
      user,
      p.versionId,
      p.assetId,
      p.sha256,
      p.duration_ms,
    );
    await db.query(
      `insert into studio.paco_attestations(review_id,job_id,fingerprint,sources,rights,youtube)
      values ($1,$2,$3,$4,$5,$6)`,
      [
        reviewId,
        p.jobId,
        proof(p, reviewId, user),
        c.sources,
        c.rights,
        c.youtube,
      ],
    );
    return { reviewId };
  }
  const replace = c.action === "replace";
  const instruction = c.action === "correct" ? c.instruction : "";
  await db.query(
    `insert into studio.paco_decisions(proposal_id,version_id,asset_id,user_id,decision,instruction,day)
    values ($1,$2,$3,$4,$5,$6,$7)`,
    [
      p.id,
      p.versionId,
      p.assetId,
      user,
      replace ? "reject" : "correct",
      instruction,
      p.day,
    ],
  );
  await db.query("delete from studio.paco_previews where version_id=$1", [
    p.versionId,
  ]);
  await db.query(
    `update studio.paco_proposals set state='queued',instruction=$2,asset_id=null,job_id=null,
    episode_id=case when $3 then null else episode_id end,version_id=case when $3 then null else version_id end,
    next_try=now(),attempts=0,reason='',updated_at=now() where id=$1`,
    [p.id, instruction, replace],
  );
  return {};
}

export async function destinations(db: Db, slotId: string) {
  for (const [platform, account] of Object.entries(accounts))
    await db.query(
      `insert into studio.paco_deliveries(slot_id,platform,account_id) values($1,$2,$3)
      on conflict(slot_id,platform) do nothing`,
      [slotId, platform, account],
    );
}

function beforeWindow(day: string, now: Date) {
  const current = parisWindow(now);
  return (
    day > current.day ||
    (day === current.day && !current.open && !current.closed)
  );
}

class DayConflict extends StudioError {
  constructor() {
    super("Date occupée ou passée. Choisissez un autre jour libre.", 409);
  }
}

async function reserve(db: Db, user: string, item: Item, now: () => Date) {
  const { reviewId, day } = item;
  const p = await proposal(db, item.versionId);
  const signature = proof(p, reviewId, user);
  const review = await db.query(
    `
     select r.id from studio.paco_reviews r join studio.paco_attestations t on t.review_id=r.id
     where r.id=$1 and r.user_id=$2 and r.version_id=$3 and r.asset_id=$4 and r.sha256=$5
       and t.fingerprint=$6 and t.job_id=$7 and t.sources and t.rights and t.youtube
       and not exists(select from studio.paco_approvals a where a.version_id=r.version_id and a.revoked_at>=r.created_at)
       and not exists(select from studio.paco_render_jobs j where j.version_id=r.version_id and j.created_at>=r.created_at)
  `,
    [reviewId, user, p.versionId, p.assetId, p.sha256, signature, p.jobId],
  );
  if (review.rowCount !== 1)
    throw new StudioError(
      "Relecture personnelle et attestations requises sur l’export actuel.",
      409,
    );
  if (p.state === "scheduled") {
    const same = await db.query(
      `select s.id from studio.paco_slots s join studio.paco_approvals a
      on a.id=s.approval_id and a.revoked_at is null and a.review_id=$1 and a.accounts=$2::jsonb
      where s.day=$3 and s.version_id=$4`,
      [reviewId, accounts, day, p.versionId],
    );
    if (same.rowCount) return;
    throw new StudioError("Cet épisode est déjà planifié.", 409);
  }
  if (!beforeWindow(day, now())) throw new DayConflict();
  if (day !== p.day) {
    const collision = await db.query(
      "select id from studio.paco_slots where day=$1",
      [p.day],
    );
    if (!collision.rowCount && beforeWindow(p.day, now()))
      throw new StudioError(
        "Confirmez la date proposée pour cet épisode.",
        409,
      );
    if (
      (
        await db.query(
          "select id from studio.paco_proposals where day=$1 and state<>'occupied'",
          [day],
        )
      ).rowCount
    )
      throw new DayConflict();
  }
  await verifyExport(p, day, now());
  if (!beforeWindow(day, now())) throw new DayConflict();
  const {
    rows: [approval],
  } = await db.query(
    `
    insert into studio.paco_approvals(version_id,asset_id,user_id,sha256,fingerprint,accounts,review_id)
      values ($1,$2,$3,$4,$5,$6,$7) returning id`,
    [p.versionId, p.assetId, user, p.sha256, p.contentHash, accounts, reviewId],
  );
  const {
    rows: [slot],
  } = await db.query(
    `
    insert into studio.paco_slots(day,version_id,approval_id,scheduled_at)
      values($1,$2,$3,($1::date+time '18:00') at time zone 'Europe/Paris')
      on conflict(day) do nothing returning id`,
    [day, p.versionId, approval.id],
  );
  if (!slot) throw new DayConflict();
  await destinations(db, slot.id);
  await db.query(
    `insert into studio.paco_decisions(proposal_id,version_id,asset_id,user_id,decision,attestations,day)
    values ($1,$2,$3,$4,'approve',$5,$6)`,
    [
      p.id,
      p.versionId,
      p.assetId,
      user,
      { reviewId, fingerprint: signature },
      day,
    ],
  );
  await db.query(
    "update studio.paco_proposals set state='scheduled',updated_at=now() where id=$1",
    [p.id],
  );
  await db.query(
    "insert into studio.paco_events(kind,actor_id,detail) values ('admin_program',$1,$2)",
    [user, p.versionId + " " + day],
  );
}

export async function program(
  who: Member,
  command: Program,
  now: () => Date,
  authorize: (db: Db) => Promise<void>,
) {
  // One transaction per episode. In particular a conflict rolls its approval
  // back without affecting any other member of the selection.
  return Promise.all(
    command.items.map(async (item) => {
      const { day, versionId } = item;
      try {
        await transaction(async (db) => {
          await authorize(db);
          await reserve(db, who.userId, item, now);
        });
        return { day, versionId, ok: true };
      } catch (error) {
        if (error instanceof StudioError && error.status === 403) throw error;
        let suggestion: string | undefined;
        if (error instanceof DayConflict) {
          const clock = parisWindow(now());
          suggestion = await transaction(async (db) => {
            await authorize(db);
            const {
              rows: [row],
            } = await db.query(
              `
            select d::text as day from (select greatest($1::date+1,$2::date+$3::int)+i as d from generate_series(0,365) i) dates
            where not exists(select from studio.paco_slots where day=d)
              and not exists(select from studio.paco_proposals where day=d and state<>'occupied')
            order by d limit 1`,
              [day, clock.day, clock.open || clock.closed ? 1 : 0],
            );
            return row?.day;
          });
        }
        return {
          day,
          versionId,
          ok: false,
          suggestion,
          error:
            error instanceof StudioError
              ? error.message
              : "Réservation impossible. Actualisez la semaine.",
        };
      }
    }),
  );
}
