import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { PoolClient } from "pg";
import { StudioError, transaction } from "../lib/studio/db";
import {
  discardOutput,
  downloadImport,
  exportExists,
  posterExists,
  storeOutput,
} from "../lib/studio/storage";
import type { Content, Rubric } from "../lib/studio/types";
import { planEpisode, renderEpisode } from "./engine/index";
import { fingerprint } from "../lib/studio/fingerprint";
import { validatePrivateContent } from "../lib/studio/content";
import { reserveCost } from "./budget";
import { inspectRender } from "./engine/quality";
import { MediaError, normalize, posterFor } from "./video";

type Work = {
  id: string;
  version_id: string;
  fingerprint: string;
  day: string | null;
  lease_token: string;
  kind: "import" | "render";
  original_id: string | null;
  path: string | null;
  content: Content;
  rubric: Rubric;
};

type Lease = Pick<Work, "id" | "lease_token">;

function tx<T>(fn: (db: PoolClient) => Promise<T>) {
  return transaction(fn, "worker");
}

class LostLease extends Error {}

async function event(db: PoolClient, id: string, kind: string, detail = "") {
  await db.query(
    "insert into studio.paco_events(job_id,kind,detail) values($1,$2,$3)",
    [id, kind, detail],
  );
}

export async function takeJob() {
  return tx(async (db) => {
    await db.query(`with abandoned as (
   update studio.paco_render_jobs
      set state='failed',updated_at=now(),lease_token=null,lease_until=null,
          error='Trois interruptions successives. Vérifie le worker avant de relancer.'
    where state='running' and lease_until<=now() and attempts>=3
    returning id
   ) insert into studio.paco_events(job_id,kind) select id,'job_exhausted' from abandoned`);
    const {
      rows: [job],
    } = await db.query<Work>(`
   with picked as (
     select id from studio.paco_render_jobs j
      where (state='queued' or (state='running' and lease_until<=now())) and attempts<3
        and (not exists(select from studio.paco_proposals p where p.job_id=j.id)
          or exists(select from studio.paco_settings where singleton and preparation))
      order by created_at,id limit 1 for update skip locked
   ), leased as (
     update studio.paco_render_jobs j
        set state='running',updated_at=now(),progress=1,error=null,attempts=attempts+1,
            lease_token=gen_random_uuid(),lease_until=now()+interval '90 seconds'
       from picked where picked.id=j.id returning j.*
   )
   select j.id,j.version_id,j.lease_token,j.kind,j.original_id,a.path,v.content,v.fingerprint,e.rubric,p.day::text
     from leased j join studio.paco_versions v on j.version_id=v.id
     join studio.paco_episodes e on v.episode_id=e.id
     left join studio.paco_proposals p on p.job_id=j.id and p.version_id=j.version_id
     left join studio.paco_assets a on a.id=j.original_id and a.version_id=j.version_id and a.kind='original'`);
    if (!job) return null;
    await event(db, job.id, "job_started");
    return job;
  });
}

// Chaque écriture exige le bail courant, même après un redémarrage du worker.
async function renew(db: PoolClient, job: Lease, pct: number) {
  const result = await db.query(
    `update studio.paco_render_jobs
  set progress=greatest(progress,$3),lease_until=now()+interval '90 seconds',updated_at=now()
  where id=$1 and state='running' and lease_token=$2 and lease_until>now()`,
    [job.id, job.lease_token, pct],
  );
  if (!result.rowCount) throw new LostLease();
}

export async function chargeVoice(job: Lease, characters: number, key: string) {
  const unit = Number(process.env.PACO_COST_PER_CHARACTER);
  if (
    !Number.isFinite(unit) ||
    unit <= 0 ||
    !Number.isSafeInteger(characters) ||
    characters <= 0
  )
    throw new MediaError("Coût de la voix ou plafonds de dépense absents.");
  const estimate = (n: number) => Math.ceil(unit * n * 1e6) / 1e6;
  const cost = estimate(characters);
  const settle = await reserveCost("voice", key, cost, new Date(), {
    label: job.id,
    characters,
    async beforeReserve(db) {
      await renew(db, job, 1);
      // Disabling weekly preparation must also stop paid takes in a queued
      // or interrupted weekly job. Manual jobs remain independent.
      const {
        rows: [proposal],
      } = await db.query(
        `select s.preparation and p.state='rendering'
          and (p.day+time '18:00') at time zone 'Europe/Paris'>$2
          and not exists(select from studio.paco_slots where day=p.day) as allowed
         from studio.paco_proposals p cross join studio.paco_settings s
         where p.job_id=$1 and s.singleton for share of p,s`,
        [job.id, new Date()],
      );
      if (proposal && !proposal.allowed)
        throw new MediaError(
          "Prise suspendue. Vérifiez la préparation et la date proposée.",
        );
    },
  });
  await tx(async (db) => {
    await renew(db, job, 1);
    await event(db, job.id, "voice_cost", String(cost));
    await db.query(
      "update studio.paco_render_jobs set cost=cost+$2 where id=$1",
      [job.id, cost],
    );
  });
  return (actualCharacters?: number) =>
    settle(
      actualCharacters === undefined ? undefined : estimate(actualCharacters),
      undefined,
      actualCharacters,
    );
}

async function currentVersion(db: PoolClient, job: Work) {
  const current = await db.query(
    `select 1 from studio.paco_render_jobs j
    join studio.paco_versions v on v.id=j.version_id
    join studio.paco_episodes e on e.id=v.episode_id and e.current_version_id=v.id
    where j.id=$1 and v.id=$2 and v.fingerprint=$3 and e.rubric=$4
    and j.kind=$5 and j.original_id is not distinct from $6
    and ($7::date is null or exists(select from studio.paco_proposals p where p.job_id=j.id
    and p.version_id=v.id and p.day=$7 and p.state='rendering'))
    for update of e`,
    [
      job.id,
      job.version_id,
      job.fingerprint,
      job.rubric,
      job.kind,
      job.original_id,
      job.day,
    ],
  );
  if (!current.rowCount || fingerprint(job.content) !== job.fingerprint)
    throw new MediaError("La version ou la tâche de rendu a changé.");
}

async function prepare(
  job: Work,
  dir: string,
  signal: AbortSignal,
  progress: (value: number) => Promise<void>,
) {
  if (job.kind === "import") {
    if (!job.path)
      throw new MediaError("Original introuvable. Vérifie le transfert.");
    const mp4 = join(dir, "source.mp4");
    await downloadImport(job.path, mp4);
    return {
      mp4,
      srt: null,
      vtt: null,
      poster: null,
      offline: false,
      manifest: null,
    };
  }
  if (!process.env.PACO_KIT_DIR)
    throw new MediaError("Kit de production absent sur le worker.");
  if (!["true", "false"].includes(process.env.PACO_RENDER_OFFLINE || "")) {
    throw new MediaError(
      "Indique le mode du worker avec PACO_RENDER_OFFLINE avant de générer la voix.",
    );
  }
  const offline = process.env.PACO_RENDER_OFFLINE === "true";
  if (
    offline &&
    (process.env.SUPABASE_ENV !== "local" ||
      process.env.VERCEL ||
      process.env.PACO_PUBLISH_ENABLED === "true")
  ) {
    throw new MediaError(
      "La simulation vocale est réservée au poste local, diffusion désactivée.",
    );
  }
  if (!offline) {
    const today = new Intl.DateTimeFormat("sv-SE", {
      timeZone: "Europe/Paris",
    }).format(new Date());
    const errors = validatePrivateContent(
      job.content,
      job.day ?? today,
      job.rubric,
    );
    if (errors.length) throw new MediaError(errors[0]);
    if (job.day && job.day < today)
      throw new MediaError("La date proposée est passée.");
  }
  // Seul le validateur éditorial pur renvoie des consignes publiques.
  try {
    planEpisode(job.rubric, job.content);
  } catch (e) {
    throw new MediaError(
      e instanceof Error && e.constructor === Error
        ? e.message
        : "Texte ou scène invalide.",
    );
  }
  if (
    !offline &&
    (!process.env.ELEVENLABS_API_KEY || !process.env.ELEVENLABS_VOICE_ID)
  )
    throw new MediaError(
      "Voix officielle non configurée. Aucun remplacement automatique.",
    );
  try {
    const result = await renderEpisode({
      dir,
      signal,
      offline,
      rubric: job.rubric,
      content: job.content,
      onProgress: (pct) => progress(Math.min(60, Math.ceil(pct * 0.6))),
      charge: async (characters, key) => {
        await tx((db) => currentVersion(db, job));
        return chargeVoice(job, characters, key);
      },
    });
    return {
      ...result,
      srt: await readFile(result.srt, "utf8"),
      vtt: await readFile(result.vtt, "utf8"),
    };
  } catch (e) {
    if (e instanceof LostLease || e instanceof MediaError) throw e;
    if (
      e instanceof StudioError ||
      (e instanceof Error &&
        ("kitFile" in e ||
          /^(Texte illisible|PACO_CACHE_DIR|Raccourcis le titre)/.test(
            e.message,
          )))
    )
      throw new MediaError(e.message);
    if (e instanceof Error && e.message.startsWith("ElevenLabs indisponible"))
      throw new MediaError(
        "Voix indisponible. Vérifie le quota et la voix ElevenLabs.",
      );
    throw new MediaError(
      "Rendu interrompu. Vérifie le kit, le texte, la voix et les dépendances du worker.",
    );
  }
}

async function complete(job: Work, dir: string, signal: AbortSignal) {
  const progress = (pct: number) => {
    signal.throwIfAborted();
    return tx((db) => renew(db, job, pct));
  };
  await tx((db) => currentVersion(db, job));
  const source = await prepare(job, dir, signal, progress);
  await progress(62);
  const destination = join(dir, "export.mp4");
  const { testOnly, inputSha256, ...report } = await normalize(
    source.mp4,
    destination,
    signal,
    source.offline,
  );
  const poster = source.poster || join(dir, "poster.jpg");
  if (!source.poster) await posterFor(destination, poster, signal);
  const technical = source.manifest
    ? (
        await inspectRender(
          source.manifest,
          poster,
          source.vtt,
          source.srt,
          report,
          source.offline,
          planEpisode(job.rubric, job.content),
          signal,
          destination,
        )
      ).proof
    : {
        posterSha256: createHash("sha256")
          .update(await readFile(poster))
          .digest("hex"),
      };
  await progress(85);
  const id = randomUUID();
  const path = job.version_id + "/" + id + ".mp4";
  const jpg = job.version_id + "/" + id + ".jpg";
  // Une intention persistée avant le transfert permet le nettoyage si le
  // processus meurt entre l'écriture du bucket et la validation en base.
  await tx(async (db) => {
    await renew(db, job, 86);
    await event(db, job.id, "upload_started", id);
  });
  await storeOutput(path, destination);
  await progress(94);
  await storeOutput(jpg, poster);
  if (
    !(await exportExists(path, report.sha256)) ||
    !(await posterExists(jpg, technical.posterSha256))
  )
    throw new MediaError("Export illisible dans le stockage privé.");
  signal.throwIfAborted();
  await tx(async (db) => {
    await renew(db, job, 99);
    await currentVersion(db, job);
    if (job.original_id) {
      await db.query(
        `update studio.paco_assets set sha256=$2,test_only=$3 where id=$1 and kind='original'`,
        [job.original_id, inputSha256, testOnly],
      );
    }
    await db.query(
      `insert into studio.paco_assets(id,version_id,kind,path,sha256,duration_ms,technical,verified,test_only,srt,vtt,poster_path)
   values ($1,$2,'export',$3,$4,$5,$6,true,$7,$8,$9,$10)`,
      [
        id,
        job.version_id,
        path,
        report.sha256,
        Math.round(report.duration * 1000),
        {
          ok: true,
          ...report,
          ...technical,
          versionId: job.version_id,
          fingerprint: job.fingerprint,
          jobId: job.id,
        },
        testOnly,
        source.srt,
        source.vtt,
        jpg,
      ],
    );
    await db.query(
      `update studio.paco_render_jobs set state='done',updated_at=now(),output_id=$2,
    lease_until=null,lease_token=null,progress=100 where id=$1`,
      [job.id, id],
    );
    await event(db, job.id, "job_done", id);
  });
}

export async function processJob(
  job: Work,
  shutdown = AbortSignal.timeout(30 * 60_000),
) {
  const cancel = new AbortController();
  const signal = AbortSignal.any([cancel.signal, shutdown]);
  const heartbeat = setInterval(() => {
    tx((db) => renew(db, job, 1)).catch(() => cancel.abort());
  }, 5000);
  let dir;
  try {
    dir = await mkdtemp(join(tmpdir(), "studio-paco-"));
    await tx((db) => renew(db, job, 2));
    await complete(job, dir, signal);
    return "done";
  } catch (error) {
    if (error instanceof LostLease || signal.aborted) return "interrupted"; // reprise à expiration, sauf annulation
    const duplicate = (error as NodeJS.ErrnoException)?.code === "23505";
    const reason =
      error instanceof MediaError
        ? error.message
        : duplicate
          ? "Cet export existe déjà. Vérifie les versions précédentes."
          : "Transfert ou traitement interrompu. Vérifie les fichiers et le stockage privé.";
    let state = "interrupted";
    await tx(async (db) => {
      const {
        rows: [row],
      } = await db.query(
        `update studio.paco_render_jobs set
     state=case when $4 and attempts<3 then 'queued' else 'failed' end,
     error=$3,lease_until=null,lease_token=null,updated_at=now()
     where id=$1 and lease_token=$2 and state='running' and lease_until>now() returning state`,
        [
          job.id,
          job.lease_token,
          reason,
          !(error instanceof MediaError || duplicate),
        ],
      );
      if (row) {
        state = row.state;
        await event(
          db,
          job.id,
          row.state === "queued" ? "job_retry" : "job_failed",
          reason,
        );
      }
    });
    return state;
  } finally {
    clearInterval(heartbeat);
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}

// Seuls les transferts non rattachés sont supprimés. Les originaux et les
// versions validées restent intacts. Une tentative terminée ne peut plus
// finaliser un ancien transfert (bail perdu).
export async function sweepUncommitted() {
  const orphans = await tx(
    async (db) =>
      (
        await db.query<{ job_id: string; version_id: string; detail: string }>(`
  select e.job_id,j.version_id,e.detail from studio.paco_events e
  join studio.paco_render_jobs j on e.job_id=j.id
  where e.kind='upload_started' and j.state in ('failed','cancelled','done')
  and e.created_at<now()-interval '10 minutes'
  and not exists(select 1 from studio.paco_assets a where a.id::text=e.detail)
  and not exists(select 1 from studio.paco_events r where r.kind='upload_cleaned' and r.job_id=e.job_id and r.detail=e.detail)
  limit 10`)
      ).rows,
  );
  for (const row of orphans) {
    const prefix = row.version_id + "/" + row.detail;
    await discardOutput(prefix + ".mp4");
    await discardOutput(prefix + ".jpg");
    await tx((db) => event(db, row.job_id, "upload_cleaned", row.detail));
  }
}
