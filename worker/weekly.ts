import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { StudioError, transaction } from "../lib/studio/db";
import { fingerprint } from "../lib/studio/fingerprint";
import { contentSchema, validatePrivateContent } from "../lib/studio/content";
import { planEpisodes } from "../lib/studio/planning";
import type { Content, Proposal, Rubric } from "../lib/studio/types";
import { exportExists } from "../lib/studio/storage";
import { exactRender } from "../lib/studio/weekly-review";
import { generationReady } from "../lib/studio/generation-ready";
import { productionChecks } from "./library";
import { billing } from "./budget";
import { remind } from "./reminders";
import { AstraTopicError, generateEpisode } from "./astra";

const paris = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const plus = (day: string, n: number) =>
  new Date(Date.parse(day + "T12:00:00Z") + n * 86400000)
    .toISOString()
    .slice(0, 10);
export function cycle(now: Date, prepareAt = "09:00", remindAt = "10:00") {
  const [day, time] = paris.format(now).split(" ");
  const weekday = new Date(day).getUTCDay() || 7;
  return {
    day,
    time,
    monday: plus(day, 8 - weekday),
    prepare: weekday > 5 || (weekday === 5 && time >= prepareAt),
    reminder: weekday === 7 && time >= remindAt,
  };
}

type Seed = {
  id: string;
  episode_id: string;
  rubric: Rubric;
  fingerprint: string;
  content: Content;
};
type Work = Proposal & {
  lease_token: string;
  revisions: number;
  seed?: Content;
};
const worker = <T>(fn: (db: PoolClient) => Promise<T>) =>
  transaction(fn, "worker");

async function createWeek(db: PoolClient, monday: string, now: Date) {
  const { rowCount } = await db.query(
    "insert into studio.paco_weeks(monday,created_at) values ($1,$2) on conflict do nothing",
    [monday, now],
  );
  if (!rowCount) return;
  const first = (
    await db.query("select count(*)=1 as first from studio.paco_weeks")
  ).rows[0].first;
  // Sur la première semaine seulement. Comparaison exacte avec les objets du
  // planificateur existant, sans écraser un seul champ libre ni restaurer une version.
  const seeds = first
    ? (
        await db.query<Seed>(`
 select v.id,v.episode_id,e.rubric,v.fingerprint,v.content
 from studio.paco_episodes e join studio.paco_versions v on e.current_version_id=v.id
 where v.revision=1 and v.created_by is not null and v.content->>'answer'=''
 and not exists(select from studio.paco_versions vv where vv.episode_id=e.id and vv.id<>v.id)
 and not exists(select from studio.paco_assets where version_id=v.id)
 and not exists(select from studio.paco_render_jobs where version_id=v.id)
 and not exists(select from studio.paco_approvals where version_id=v.id)
 and not exists(select from studio.paco_slots where version_id=v.id)
 order by e.created_at,e.id limit 100 for update of e`)
      ).rows
    : [];
  const plans = planEpisodes(30, []);
  plans.push(
    ...planEpisodes(
      30,
      plans.map((p) => p.content.topic),
    ),
  );
  const compatible = new Set(
    plans.map((p) => p.rubric + fingerprint(p.content)),
  );
  for (let i = 0; i < 7; i++) {
    const day = plus(monday, i),
      rubric = plans[i].rubric;
    const index = seeds.findIndex(
      (s) =>
        s.rubric === rubric &&
        s.fingerprint === fingerprint(s.content) &&
        compatible.has(rubric + s.fingerprint),
    );
    const seed = seeds[index];
    const result = await db.query(
      `insert into studio.paco_proposals(monday,day,rubric,episode_id,version_id,next_try,created_at,updated_at)
 select $1,$2,$3,$4,$5,$6,$6,$6 where not exists(select from studio.paco_slots where day=$2)
 on conflict do nothing`,
      [monday, day, rubric, seed?.episode_id, seed?.id, now],
    );
    if (seed && result.rowCount) seeds.splice(index, 1);
  }
}

async function reconcile(now: Date) {
  const renders = await worker(
    async (db) =>
      (
        await db.query(`
 select p.id,p.job_id,j.state,j.error,a.id as asset_id,a.path,a.sha256,a.test_only,
 a.technical,v.content,v.fingerprint as "contentHash", v.id as "versionId",a.id as "assetId",p.job_id as "jobId",
 a.verified and a.kind='export' and a.technical->>'ok'='true' and e.current_version_id=p.version_id
 and a.version_id=j.version_id and a.version_id=p.version_id and j.kind='render' as valid
 from studio.paco_proposals p join studio.paco_render_jobs j on j.id=p.job_id
 join studio.paco_versions v on v.id=p.version_id and v.episode_id=p.episode_id
 join studio.paco_episodes e on e.id=p.episode_id left join studio.paco_assets a on a.id=j.output_id
 where p.state='rendering' and j.state in ('failed','cancelled','done') limit 14`)
      ).rows,
  );
  for (const r of renders) {
    const ok =
      r.valid &&
      r.path === r.versionId + "/" + r.assetId + ".mp4" &&
      fingerprint(r.content) === r.contentHash &&
      exactRender(r, r.technical) &&
      (!r.test_only || process.env.SUPABASE_ENV === "local") &&
      (await exportExists(r.path, r.sha256));
    await worker((db) =>
      db.query(
        `update studio.paco_proposals set state=$3,asset_id=$4,reason=$5,updated_at=$6 where id=$1 and job_id=$2 and state='rendering'`,
        [
          r.id,
          r.job_id,
          ok ? "ready" : "blocked",
          ok ? r.asset_id : null,
          ok ? "" : (r.error ?? "Rendu annulé, absent ou empreinte invalide."),
          now,
        ],
      ),
    );
  }
}
async function claim(now: Date, requireHealth: boolean) {
  return worker(async (db) => {
    await db.query("select pg_advisory_xact_lock(9240027,42)");
    const {
      rows: [s],
    } = await db.query(
      "select preparation,prepare_at,remind_at from studio.paco_settings where singleton for share",
    );
    const clock = cycle(now, s.prepare_at, s.remind_at);
    if (!s.preparation) return { clock };
    if (clock.prepare) await createWeek(db, clock.monday, now);
    await db.query(
      `update studio.paco_proposals set state='occupied',reason='Créneau déjà réservé.',updated_at=$1
 where state in ('queued','writing','rendering','blocked') and day in(select day from studio.paco_slots)`,
      [now],
    );
    await db.query(
      `update studio.paco_proposals set state='blocked',reason='Date dépassée, aucun rattrapage.',updated_at=$1
 where state in ('queued','writing') and (day+time '18:00') at time zone 'Europe/Paris' <= $1`,
      [now],
    );
    // Un bail expiré avant réservation peut reprendre. Après un appel interrompu,
    // on ne présume jamais un remboursement, même après redémarrage du service.
    await db.query(
      `update studio.paco_proposals p set
 state=case when attempts>=3 or exists(select from studio.paco_costs c where c.label='week/'||p.id::text and c.created_at>=p.updated_at)
 then 'blocked' else 'queued' end,reason='Traitement interrompu. Contrôlez les appels facturés.',lease_token=null,lease_until=null
 where state='writing' and lease_until<=$1`,
      [now],
    );
    if (requireHealth) {
      const health = await db.query(
        "select component,checked_at,ok from studio.paco_heartbeats",
      );
      if (!generationReady(health.rows, now)) return { clock };
    }
    // Une seule rédaction simultanée pour tenir compte des sujets du même lot.
    const {
      rows: [work],
    } = await db.query<Work>(
      `update studio.paco_proposals set state='writing',attempts=attempts+1,
 lease_token=gen_random_uuid(),lease_until=$1::timestamptz+interval '10 minutes',updated_at=$1
 where id=(select id from studio.paco_proposals where state='queued' and next_try<=$1 and attempts<3
 and not exists(select from studio.paco_proposals where state='writing') order by day limit 1 for update skip locked)
 returning *,day::text as day,
   (select count(*)::int from studio.paco_decisions d where d.proposal_id=paco_proposals.id
       and d.decision in ('correct','reject')) as revisions`,
      [now],
    );
    if (!work) return { clock };
    if (work.version_id)
      work.seed = (
        await db.query("select content from studio.paco_versions where id=$1", [
          work.version_id,
        ])
      ).rows[0].content;
    const history = (
      await db.query(
        `select v.content->>'topic' as topic, v.content->>'question' as question,v.content->>'scene' as scene,
 exists(select from studio.paco_decisions d where d.version_id=v.id and decision='reject') as refused,
 stats.views,stats.retention
 from studio.paco_versions v left join lateral (
 select max((m.metrics->>'views')::float) as views,avg((m.metrics->>'retention')::float) as retention
 from studio.paco_slots s join studio.paco_deliveries d on d.slot_id=s.id join studio.paco_metrics m on m.delivery_id=d.id
 where s.version_id=v.id) stats on true
 where v.id is distinct from $1 order by refused desc,v.created_at desc limit 120`,
        [work.version_id],
      )
    ).rows;
    return { clock, work, history };
  });
}
async function checkWriter(db: PoolClient, w: Work, now: Date) {
  const { rowCount } = await db.query(
    `select 1 from studio.paco_proposals p cross join studio.paco_settings s
      where p.id=$1 and p.state='writing' and p.lease_token=$2 and p.lease_until>$3
        and (p.day+time '18:00') at time zone 'Europe/Paris'>$3 and s.singleton and s.preparation
        and not exists(select from studio.paco_slots where day=p.day)
      for update of p for share of s`,
    [w.id, w.lease_token, now],
  );
  if (!rowCount)
    throw new StudioError(
      "Rédaction suspendue. Vérifiez la préparation, le bail et la date proposée.",
    );
}
async function enqueue(w: Work, c: Content, model: string, now: Date) {
  await worker(async (db) => {
    await checkWriter(db, w, now);
    let episodeId = w.episode_id,
      revision = 1;
    if (episodeId) {
      const {
        rows: [v],
      } = await db.query(
        `select v.revision from studio.paco_episodes e join studio.paco_versions v on e.current_version_id=v.id
 where e.id=$1 and v.id=$2 and not exists(select from studio.paco_approvals where version_id=v.id)
 and not exists(select from studio.paco_render_jobs where version_id=v.id and state in ('running','queued'))
 for update of e`,
        [episodeId, w.version_id],
      );
      if (!v) throw new StudioError("Modification manuelle conservée.");
      revision = v.revision + 1;
    } else
      episodeId = (
        await db.query(
          "insert into studio.paco_episodes(rubric) values ($1) returning id",
          [w.rubric],
        )
      ).rows[0].id;
    const hash = fingerprint(c);
    const {
      rows: [v],
    } = await db.query(
      `insert into studio.paco_versions(episode_id,revision,content,fingerprint) values($1,$2,$3,$4) returning id`,
      [episodeId, revision, c, hash],
    );
    for (const source of c.sources)
      await db.query(
        "insert into studio.paco_sources(version_id,source) values($1,$2)",
        [v.id, source],
      );
    await db.query(
      "update studio.paco_episodes set current_version_id=$1 where id=$2",
      [v.id, episodeId],
    );
    const key = createHash("sha256")
      .update(
        [
          "render",
          v.id,
          hash,
          "",
          process.env.PACO_RENDER_OFFLINE ?? "true",
          process.env.PACO_ASSET_VERSION ?? "v2",
        ].join(":"),
      )
      .digest("hex");
    const {
      rows: [j],
    } = await db.query(
      "insert into studio.paco_render_jobs(version_id,kind,dedup_key) values($1,'render',$2) returning id",
      [v.id, key],
    );
    await db.query(
      `update studio.paco_proposals set state='rendering',episode_id=$2,version_id=$3,job_id=$4,model=$5,
 reason='',updated_at=$6,lease_token=null,lease_until=null where id=$1`,
      [w.id, episodeId, v.id, j.id, model, now],
    );
  });
}
export async function weeklyTick(
  now = new Date(),
  generate: typeof generateEpisode = generateEpisode,
  capture?: Parameters<typeof remind>[2],
  signal?: AbortSignal,
) {
  const started = Date.now();
  const current = () =>
    new Date(now.getTime() + Math.max(0, Date.now() - started));
  await reconcile(now);
  const {
    clock,
    work: w,
    history,
  } = await claim(now, generate === generateEpisode);
  if (clock.reminder) await remind(clock.monday, now, capture);
  if (!w) return;
  try {
    if (generate === generateEpisode) await productionChecks(false);
    // A correction or replacement restarts the retry counter. Bind its
    // provider keys to the durable human decision sequence, while keeping
    // the same aggregate label and preserving original request keys.
    const revision = w.revisions ? "/revision-" + w.revisions : "";
    const scope = "week/" + w.id + revision + "/" + w.attempts;
    const result = await generate({
      day: w.day,
      rubric: w.rubric,
      now,
      seed: w.attempts === 1 || w.instruction ? w.seed : undefined,
      correction: w.instruction || undefined,
      history: history ?? [],
      ...billing(scope, undefined, (db) => checkWriter(db, w, current())),
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(480000)])
        : AbortSignal.timeout(480000),
    });
    const c = contentSchema.parse(result.content);
    if (
      !c.sources.length ||
      c.sources.some((s) => s.status !== "pending" || s.reviewer) ||
      c.rights !== "pending"
    )
      throw new StudioError("Preuves de travail invalides.");
    const [error] = validatePrivateContent(c, w.day, w.rubric, now);
    if (error) throw new AstraTopicError(error);
    await enqueue(w, c, result.model, current());
  } catch (error) {
    const reason =
      error instanceof StudioError || error instanceof AstraTopicError
        ? error.message
        : "Rédaction interrompue. Vérifiez Astra, les preuves et les réservations avant reprise.";
    await worker((db) =>
      db.query(
        `update studio.paco_proposals set state=$3,reason=$4,lease_token=null,lease_until=null,updated_at=$5,
 next_try=$5::timestamptz+interval '1 minute' where id=$1 and state='writing' and lease_token=$2`,
        [w.id, w.lease_token, "blocked", reason.slice(0, 400), now],
      ),
    );
  }
}
