import { reconcileStudio } from "../../worker/studio-reconcile";
import { captions } from "./captions";
import { createHash, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import type { Member } from "./admin";
import {
  type Command,
  type Content,
  type Reply,
  type Rubric,
  accounts,
} from "./types";
import { StudioError, transaction, live } from "./db";
import {
  emptyContent,
  contentSchema,
  planEpisodes,
  generateContent,
  validateContent,
  parseMetrics,
} from "./editorial";
import { createUpload, signExport, signPoster, exportExists } from "./storage";
import { fingerprint } from "./fingerprint";
import { parisWindow, validExternalId } from "./make-http";
import { decide, destinations, program, recordReview } from "./weekly-review";

type Result = Omit<Reply, "snapshot">;
type Db = PoolClient;
const editors = new Set([
  "create",
  "save",
  "plan",
  "generate",
  "restore",
  "upload",
  "import",
  "preview",
  "render",
  "cancel",
]);

async function one(
  db: Db,
  sql: string,
  params: unknown[],
  msg = "Élément introuvable ou modifié. Actualisez le Studio.",
) {
  const { rows } = await db.query(sql, params);
  if (rows.length !== 1) throw new StudioError(msg, 409);
  return rows[0];
}
async function checkRole(db: Db, who: Member, command: Command) {
  const {
    rows: [m],
  } = await db.query(
    "select role from studio.studio_members where user_id=$1 for share",
    [who.userId],
  );
  if (
    !m ||
    m.role !== who.role ||
    (!editors.has(command.action) && m.role !== "admin")
  )
    throw new StudioError("Cette action est réservée à l’administrateur.", 403);
}
async function sourceVersion(db: Db, id: string, latest = true) {
  const v = await one(
    db,
    `select v.*,e.current_version_id,e.rubric from studio.paco_versions v join studio.paco_episodes e on e.id=v.episode_id where v.id=$1 for update of e`,
    [id],
  );
  if (latest && v.current_version_id !== v.id)
    throw new StudioError(
      "Une nouvelle version existe. Actualisez l’épisode.",
      409,
    );
  if (fingerprint(v.content) !== v.fingerprint)
    throw new StudioError("Empreinte de version incohérente.", 409);
  return v;
}

async function invalidate(db: Db, who: Member, versionId: string) {
  const slot = await db.query(
    "select id,frozen_at from studio.paco_slots where version_id=$1 for update",
    [versionId],
  );
  if (slot.rows[0]?.frozen_at)
    throw new StudioError(
      "La diffusion a déjà commencé. Cet épisode est figé.",
      409,
    );
  const a = await db.query(
    "select id from studio.paco_approvals where version_id=$1 and revoked_at is null for update",
    [versionId],
  );
  if (a.rowCount && who.role !== "admin")
    throw new StudioError(
      "Un administrateur doit retirer la validation avant modification.",
      403,
    );
  await db.query("delete from studio.paco_previews where version_id=$1", [
    versionId,
  ]);
  await db.query(
    "update studio.tiktok_consents set revoked_at=now() where version_id=$1 and revoked_at is null",
    [versionId],
  );
  await db.query(
    "update studio.paco_approvals set revoked_at=now() where version_id=$1 and revoked_at is null",
    [versionId],
  );
  await db.query(
    "delete from studio.paco_slots where version_id=$1 and frozen_at is null",
    [versionId],
  );
}
async function revision(
  db: Db,
  who: Member,
  episodeId: string,
  content: Content,
  revision: number,
) {
  const c = contentSchema.parse(content);
  const { id } = await one(
    db,
    `insert into studio.paco_versions(episode_id,revision,content,created_by,fingerprint)
 values ($1,$2,$3,$4,$5) returning id`,
    [episodeId, revision, c, who.userId, fingerprint(c)],
  );
  for (const source of c.sources)
    await db.query(
      "insert into studio.paco_sources(version_id,source,checked_by) values ($1,$2,$3)",
      [id, source, source.status === "verified" ? who.userId : null],
    );
  await db.query(
    "update studio.paco_episodes set current_version_id=$1 where id=$2",
    [id, episodeId],
  );
  return { episodeId };
}
export async function createDraft(
  db: Db,
  who: Member,
  rubric: Rubric,
  content: Content,
) {
  const { id } = await one(
    db,
    "insert into studio.paco_episodes(rubric,created_by,created_at) values ($1,$2,clock_timestamp()) returning id",
    [rubric, who.userId],
  );
  return revision(db, who, id, content, 1);
}
async function queue(
  db: Db,
  who: Member,
  versionId: string,
  originalId?: string,
) {
  const v = await sourceVersion(db, versionId);
  await requireManual(db, v);
  const kind = originalId ? "import" : "render";
  const dedup = createHash("sha256")
    .update(
      [
        kind,
        v.id,
        v.fingerprint,
        originalId ?? "",
        process.env.PACO_RENDER_OFFLINE ?? "true",
        process.env.PACO_ASSET_VERSION ?? "v2",
      ].join(":"),
    )
    .digest("hex");
  const previous = await db.query(
    "select state,attempts from studio.paco_render_jobs where dedup_key=$1",
    [dedup],
  );
  if (
    previous.rowCount &&
    !["failed", "cancelled"].includes(previous.rows[0].state)
  )
    throw new StudioError(
      "Un traitement existe déjà pour ce fichier ou cette version.",
      409,
    );
  await invalidate(db, who, versionId);
  await one(
    db,
    `insert into studio.paco_render_jobs(version_id,kind,original_id,dedup_key)
 values ($1,$2,$3,$4) on conflict(dedup_key) do update set state='queued',updated_at=now(),error=null
 where paco_render_jobs.state in ('failed','cancelled') and paco_render_jobs.attempts<3 returning id`,
    [versionId, kind, originalId ?? null, dedup],
    "Nombre maximal d’essais atteint. Corrigez la version.",
  );
}
async function requireManual(
  db: Db,
  v: { id: string; created_by: string | null },
) {
  if (
    !v.created_by ||
    (
      await db.query(
        "select id from studio.paco_proposals where version_id=$1",
        [v.id],
      )
    ).rowCount
  )
    throw new StudioError(
      "Utilisez Ma semaine pour une version préparée automatiquement.",
      409,
    );
}
async function playable(
  db: Db,
  versionId: string,
  assetId: string,
  eligible = false,
  day = parisWindow(new Date()).day,
) {
  const v = await sourceVersion(db, versionId, eligible);
  const asset = await one(
    db,
    `select a.* from studio.paco_assets a
 join studio.paco_render_jobs j on j.output_id=a.id and j.version_id=a.version_id and j.state='done'
 where a.id=$1 and a.version_id=$2 and a.kind='export' and a.verified and a.technical->'ok'='true'::jsonb
 and a.path=a.version_id::text||'/'||a.id::text||'.mp4'
 and a.technical->>'sha256'=a.sha256
 and coalesce(a.technical->>'fingerprint',$3)=$3
 and coalesce(a.technical->>'jobId',j.id::text)=j.id::text
 and coalesce(a.technical->>'versionId',a.version_id::text)=a.version_id::text
 for share of j`,
    [assetId, v.id, v.fingerprint],
    "Export vérifié introuvable.",
  );
  if (eligible) {
    await requireManual(db, v);
    if (asset.test_only)
      throw new StudioError(
        "Les médias de démonstration sont exclus de la diffusion.",
      );
    const problems = validateContent(v.content, day, v.rubric);
    const subtitleError = captions(
      v.content.subtitles,
      asset.duration_ms,
    ).error;
    if (subtitleError) problems.push(subtitleError);
    if (problems.length) throw new StudioError(problems.join(" "));
    const competing = await db.query(
      "select 1 from studio.paco_render_jobs where version_id=$1 and state in ('queued','running')",
      [versionId],
    );
    if (competing.rowCount)
      throw new StudioError(
        "Attendez la fin du traitement avant la validation.",
      );
  }
  if (!(await exportExists(asset.path, asset.sha256)))
    throw new StudioError("Export indisponible ou empreinte modifiée.", 409);
  return { asset, v };
}

async function approve(db: Db, who: Member, ids: string[]) {
  for (const id of [...ids].sort()) {
    const r = await one(
      db,
      `select * from studio.paco_reviews r where id=$1 and user_id=$2
  and not exists(select from studio.paco_approvals where version_id=r.version_id and revoked_at>=r.created_at)
  and not exists(select from studio.paco_render_jobs where version_id=r.version_id and created_at>=r.created_at)`,
      [id, who.userId],
      "Relecture personnelle requise sur l’export actuel.",
    );
    const { v, asset } = await playable(db, r.version_id, r.asset_id, true);
    if (asset.sha256 !== r.sha256)
      throw new StudioError("Le fichier a changé depuis la relecture.");
    await db.query(
      `insert into studio.paco_approvals(version_id,asset_id,user_id,sha256,fingerprint,accounts,review_id)
  values($1,$2,$3,$4,$5,$6,$7)`,
      [v.id, asset.id, who.userId, asset.sha256, v.fingerprint, accounts, id],
    );
  }
}

async function schedule(db: Db, approvalId: string, day: string) {
  const { day: today, open, closed } = parisWindow(new Date());
  if (day < today || (day === today && (open || closed)))
    throw new StudioError(
      "Choisissez une date dont le créneau de 18 h n’est pas encore engagé.",
    );
  const a = await one(
    db,
    `select a.* from studio.paco_approvals a join studio.studio_members m on m.user_id=a.user_id and m.role='admin'
 where a.id=$1 and a.revoked_at is null and a.accounts=$2::jsonb for share of a`,
    [approvalId, accounts],
  );
  const { v, asset } = await playable(db, a.version_id, a.asset_id, true, day);
  if (a.sha256 !== asset.sha256 || v.fingerprint !== a.fingerprint)
    throw new StudioError("Une nouvelle validation est nécessaire.");
  const prior = await db.query(
    "select * from studio.paco_slots where version_id=$1 for update",
    [v.id],
  );
  if (prior.rows[0]?.frozen_at)
    throw new StudioError("Un épisode engagé ne peut pas être déplacé.", 409);
  const { id } = await one(
    db,
    `insert into studio.paco_slots(day,version_id,approval_id,scheduled_at)
 values($1,$2,$3,($1::date+time '18:00') at time zone 'Europe/Paris')
 on conflict(version_id) do update set day=excluded.day,scheduled_at=excluded.scheduled_at,approval_id=excluded.approval_id
 where paco_slots.frozen_at is null returning id`,
    [day, v.id, a.id],
  );
  if (prior.rowCount)
    await db.query(
      "update studio.tiktok_consents set revoked_at=now() where version_id=$1 and revoked_at is null and day<>$2",
      [v.id, day],
    );
  await destinations(db, id);
}

const hosts = {
  instagram: ["instagram.com", "www.instagram.com"],
  facebook: ["facebook.com", "www.facebook.com", "fb.watch"],
  youtube: ["www.youtube.com", "youtube.com", "youtu.be"],
  tiktok: ["www.tiktok.com", "tiktok.com"],
};
async function verify(db: Db, c: Extract<Command, { action: "verify" }>) {
  const d = await one(
    db,
    "select platform,state,external_id from studio.paco_deliveries where id=$1 for update",
    [c.deliveryId],
  );
  if (!["unknown", "submitted"].includes(d.state))
    throw new StudioError(
      "Attendez un reçu ou son expiration avant le contrôle.",
      409,
    );
  if (c.result === "published") {
    if (
      (d.external_id && d.external_id !== c.externalId) ||
      !(d.platform === "tiktok"
        ? /^[a-zA-Z0-9_-]{1,128}$/.test(c.externalId)
        : validExternalId(d.platform, c.externalId))
    )
      throw new StudioError("Vérifiez l’identifiant du réseau.");
    const url = URL.parse(c.link);
    if (
      !url ||
      url.protocol !== "https:" ||
      !hosts[d.platform as keyof typeof hosts]?.includes(url.host) ||
      url.username ||
      url.password ||
      url.pathname === "/"
    )
      throw new StudioError(
        "Indiquez le lien HTTPS de la publication sur le bon réseau.",
      );
    const watch =
      d.platform === "youtube" &&
      url.pathname === "/watch" &&
      url.searchParams.get("v") === c.externalId;
    if (
      d.platform === "youtube" &&
      !watch &&
      !url.pathname.split("/").includes(c.externalId)
    )
      throw new StudioError("Ce lien ne correspond pas à la vidéo YouTube.");
    await db.query(
      "update studio.paco_deliveries set state='published',external_id=$1,link=$2,error=null,updated_at=now() where id=$3",
      [
        c.externalId,
        url.origin + url.pathname + (watch ? "?v=" + c.externalId : ""),
        c.deliveryId,
      ],
    );
  } else {
    const absent = c.result === "absent";
    await db.query(
      "update studio.paco_deliveries set state=$1,error=$2,updated_at=now() where id=$3",
      [
        absent ? "failed_before_send" : "unknown",
        absent
          ? "Absence confirmée par l’administrateur."
          : "Contrôle complémentaire nécessaire.",
        c.deliveryId,
      ],
    );
  }
}

async function apply(
  db: Db,
  who: Member,
  c: Command,
  now: () => Date,
  generated?: Content,
): Promise<Result> {
  const actor = who.userId;
  switch (c.action) {
    case "automation":
      await db.query(
        `update studio.paco_settings set preparation=$1,notifications=$2,prepare_at=$3,remind_at=$4,updated_by=$5,updated_at=now() where singleton`,
        [c.preparation, c.notifications, c.prepare_at, c.remind_at, actor],
      );
      break;
    case "attest":
    case "correct":
    case "replace":
      return decide(db, who, c, now());
    case "create":
      return createDraft(db, who, c.rubric, emptyContent(c.topic, c.rubric));
    case "plan": {
      await db.query("select pg_advisory_xact_lock(9240027,7)");
      const prior = await db.query(
        "select v.content->>'topic' as topic from studio.paco_episodes e join studio.paco_versions v on v.id=e.current_version_id order by e.created_at desc limit 60",
      );
      const batch = planEpisodes(
        c.count,
        prior.rows.map((row) => row.topic),
      );
      const ids: string[] = [];
      for (const item of batch.reverse())
        ids.push(
          (await createDraft(db, who, item.rubric, item.content)).episodeId,
        );
      return { episodeId: ids.at(-1) };
    }
    case "restore":
    case "generate":
    case "save": {
      const selected = await sourceVersion(
        db,
        c.versionId,
        c.action !== "restore",
      );
      const current =
        selected.current_version_id === selected.id
          ? selected
          : await sourceVersion(db, selected.current_version_id);
      const next =
        c.action === "save"
          ? c.content
          : c.action === "restore"
            ? selected.content
            : generated;
      if (!next || !next.topic.trim())
        throw new StudioError("Renseignez le sujet de la vidéo.");
      await invalidate(db, who, current.id);
      await db.query(
        `update studio.paco_proposals set state='blocked',reason='Modification manuelle. Poursuivez depuis l’éditeur.',lease_token=null,lease_until=null,updated_at=now() where version_id=$1`,
        [current.id],
      );
      return revision(db, who, current.episode_id, next, current.revision + 1);
    }
    case "upload": {
      const v = await sourceVersion(db, c.versionId);
      const assetId = randomUUID();
      const path = v.id + "/" + assetId + ".mp4";
      const { url } = await createUpload(path);
      await db.query(
        "insert into studio.paco_assets(id,version_id,path,kind) values ($1,$2,$3,'original')",
        [assetId, v.id, path],
      );
      return { assetId, url };
    }
    case "import": {
      const row = await one(
        db,
        "select version_id from studio.paco_assets where kind='original' and id=$1",
        [c.assetId],
      );
      await queue(db, who, row.version_id, c.assetId);
      break;
    }
    case "render":
      await queue(db, who, c.versionId);
      break;
    case "cancel":
      await one(
        db,
        `update studio.paco_render_jobs set state='cancelled',lease_token=null,lease_until=null,updated_at=now()
    where id=$1 and state in ('queued','running') returning id`,
        [c.jobId],
      );
      break;
    case "preview":
    case "review": {
      const { asset } = await playable(
        db,
        c.versionId,
        c.assetId,
        c.action === "review",
      );
      const params = [c.versionId, c.assetId, actor];
      if (c.action === "preview") {
        const url = await signExport(asset.path, 1800);
        const poster = asset.poster_path
          ? await signPoster(asset.poster_path, 1800)
          : undefined;
        if (who.role === "admin")
          await db.query(
            `insert into studio.paco_previews(version_id,asset_id,user_id) values ($1,$2,$3)
    on conflict(version_id,asset_id,user_id) do update set opened_at=clock_timestamp()`,
            params,
          );
        return { url, poster };
      }
      return {
        reviewId: await recordReview(
          db,
          actor,
          c.versionId,
          c.assetId,
          asset.sha256,
          asset.duration_ms,
        ),
      };
    }
    case "approve":
      await approve(db, who, c.reviewIds);
      break;
    case "revoke": {
      const row = await one(
        db,
        "select version_id from studio.paco_approvals where id=$1 and revoked_at is null",
        [c.approvalId],
      );
      await sourceVersion(db, row.version_id);
      await invalidate(db, who, row.version_id);
      await db.query(
        "update studio.paco_proposals set state='ready',updated_at=now() where version_id=$1 and state='scheduled'",
        [row.version_id],
      );
      break;
    }
    case "schedule":
      await schedule(db, c.approvalId, c.day);
      break;
    case "pauseSlot":
      await one(
        db,
        "update studio.paco_slots set paused=$1 where id=$2 returning id",
        [c.paused, c.slotId],
      );
      break;
    case "settings":
      if (c.enabled && !c.paused) {
        if (!live())
          throw new StudioError(
            "La diffusion réelle est coupée côté serveur.",
            403,
          );
        await one(
          db,
          `select id from studio.paco_checks where created_at>now()-interval '7 days'
      and checks @> '{"auth":true,"accounts":true,"schema":true,"storage":true,"schedule":true,"day_matches":true}'
      and id=(select id from studio.paco_checks order by created_at desc limit 1)`,
          [],
          "Précontrôle Make récent nécessaire.",
        );
      }
      await db.query(
        "update studio.paco_settings set paused=$1,enabled=$2,updated_at=now(),updated_by=$3 where singleton",
        [c.paused, c.enabled, actor],
      );
      break;
    case "verify":
      await verify(db, c);
      break;
    case "rearm":
      await one(
        db,
        `update studio.paco_deliveries d set state='pending',rearmed_at=clock_timestamp(),updated_at=now(),error=null,external_id=null,link=null
    from studio.paco_slots s where d.slot_id=s.id and d.id=$1 and d.state='failed_before_send' and s.frozen_at is not null
    and s.day=(clock_timestamp() at time zone 'Europe/Paris')::date and not s.paused returning d.id`,
        [c.deliveryId],
        "Seul un échec certain du jour peut être réarmé sur un créneau non suspendu.",
      );
      break;
    case "metrics":
      for (const {
        platform,
        external_id,
        collected_at,
        ...metrics
      } of parseMetrics(c.csv)) {
        const d = await one(
          db,
          "select id from studio.paco_deliveries where platform=$1 and external_id=$2 and state in ('published','submitted')",
          [platform, external_id],
          "Identifiant de publication inconnu ou ambigu. Aucun relevé importé.",
        );
        await db.query(
          "insert into studio.paco_metrics(delivery_id,collected_at,source,metrics) values ($1,$2,'CSV',$3)",
          [d.id, collected_at, metrics],
        );
      }
      break;
    case "member":
      if (c.userId === actor)
        throw new StudioError(
          "Vous ne pouvez pas modifier vos propres droits.",
          403,
        );
      if (c.role === "remove")
        await one(
          db,
          "delete from studio.studio_members where user_id=$1 returning user_id",
          [c.userId],
        );
      else
        await db.query(
          "insert into studio.studio_members(user_id,role) values ($1,$2) on conflict(user_id) do update set role=excluded.role",
          [c.userId, c.role],
        );
      if (c.role !== "admin") {
        await db.query("delete from studio.paco_previews where user_id=$1", [
          c.userId,
        ]);
        // Free only uncommitted dates. A demoted reviewer cannot leave a
        // weekly proposal permanently scheduled against a revoked approval.
        await db.query(
          `with removed as (
             delete from studio.paco_slots s using studio.paco_approvals a
             where s.approval_id=a.id and s.frozen_at is null and a.user_id=$1
             returning s.version_id
           ) update studio.paco_proposals set state='ready',updated_at=now()
             where state='scheduled' and version_id in (select version_id from removed)`,
          [c.userId],
        );
        await db.query(
          "update studio.paco_approvals set revoked_at=clock_timestamp() where user_id=$1 and revoked_at is null",
          [c.userId],
        );
        await db.query(
          "update studio.tiktok_consents set revoked_at=now() where user_id=$1 and revoked_at is null",
          [c.userId],
        );
      }
      break;
  }
  return {};
}
export async function execute(
  who: Member,
  c: Command,
  now: () => Date = () => new Date(),
  signal?: AbortSignal,
): Promise<Result> {
  if (c.action === "reconcileStudio") {
    await transaction((db) => checkRole(db, who, c));
    await reconcileStudio("app", signal ?? AbortSignal.timeout(10000));
    return {};
  }
  if (c.action === "program")
    return {
      results: await program(who, c, now, (db) => checkRole(db, who, c)),
    };
  let generated: Content | undefined;
  if (c.action === "generate") {
    const v = await transaction(async (db) => {
      await checkRole(db, who, c);
      return sourceVersion(db, c.versionId);
    });
    generated = await generateContent(
      v.content,
      v.rubric,
      c.part,
      who.userId,
      v.id,
      signal,
    );
  }
  return transaction(async (db) => {
    await checkRole(db, who, c);
    const result = await apply(db, who, c, now, generated);
    const detail =
      c.action === "member"
        ? c.userId + " " + c.role
        : c.action === "schedule"
          ? c.day
          : c.action === "verify"
            ? c.result
            : "versionId" in c
              ? c.versionId
              : (result.episodeId ?? "");
    await db.query(
      "insert into studio.paco_events(kind,actor_id,detail,delivery_id) values($1,$2,$3,$4)",
      [
        "admin_" + c.action,
        who.userId,
        detail,
        "deliveryId" in c ? c.deliveryId : null,
      ],
    );
    return result;
  });
}
