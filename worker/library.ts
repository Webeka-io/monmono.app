import { randomUUID } from "node:crypto";
import { mkdtemp, readFile, realpath, rm, statfs } from "node:fs/promises";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import type { PoolClient } from "pg";
import { StudioError, transaction } from "../lib/studio/db";
import {
  discardOutput,
  localStorageEnabled,
  storageReady,
  storeOutput,
} from "../lib/studio/storage";
import {
  briefSchema,
  dossierSchema,
  dossierErrors,
  type Brief,
  type Dossier,
} from "../lib/library/catalogue";
import { filesPresent, libraryFingerprint } from "../lib/library/release";
import type { Clip, Media } from "../lib/library/types";
import { parisWindow } from "../lib/studio/make-http";
import { AstraTopicError, astraModel } from "./astra-client";
import { renderLibrary, verifyPacoV2 } from "./engine/library";
import { checkVoiceCredits, verifyKit, voiceId } from "./engine";
import { budgetCheck } from "./health";
import { billing, reserveCost } from "./budget";
import { MediaError } from "./video";
import { demoDossier } from "./library-demo";

type Job = {
  id: string;
  lease_token: string;
  revision: number;
  attempts: number;
  brief: Brief;
  pending: Dossier | null;
  model: string | null;
  seed?: Dossier;
  instruction: string;
};
type Render = Awaited<ReturnType<typeof renderLibrary>>;
const worker = <T>(fn: (db: PoolClient) => Promise<T>) =>
  transaction(fn, "worker");

export async function takeLibraryJob(
  only?: string,
  mode?: "demo" | "production",
) {
  return worker(async (db) => {
    await db.query("select pg_advisory_xact_lock(9240027,43)");
    const active = await db.query(
      "select 1 from studio.paco_library where active and ($1::text is null or mode=$1)",
      [mode],
    );
    if (!active.rowCount) return;
    await db.query(`update studio.paco_library_items i set state=case when attempts>=3 or exists(
 select from studio.paco_costs c where c.label='library/'||i.id and (c.settled_at is null or (i.pending is null and c.created_at>=i.updated_at)))
 then 'blocked' else 'queued' end,lease_token=null,lease_until=null,
 reason='Interruption du service. Vérifiez le dernier reçu et la prise en cache.'
 where state in ('writing','rendering') and lease_until<=now()`);
    const {
      rows: [job],
    } = await db.query<Job>(
      `with claimed as (
 update studio.paco_library_items set state=case when pending is null then 'writing' else 'rendering' end,
 attempts=attempts+1,lease_token=gen_random_uuid(),lease_until=now()+interval '3 minutes',updated_at=now()
 where id=(select id from studio.paco_library_items where state='queued' and attempts<3 and next_try<=now()
 and ($1::text is null or id=$1) and (priority<10 or not exists(select from studio.paco_library_items
 where priority<10 and state in ('queued','writing','rendering')))
 order by priority limit 1 for update skip locked) returning *)
 select c.*,v.dossier as seed from claimed c left join studio.paco_library_versions v on c.current_id=v.id`,
      [only],
    );
    return job;
  });
}

async function lease(db: PoolClient, w: Job) {
  const { rowCount } = await db.query(
    `update studio.paco_library_items set lease_until=now()+interval '3 minutes'
 where id=$1 and revision=$2 and lease_token=$3 and lease_until>now() and state in ('writing','rendering')`,
    [w.id, w.revision, w.lease_token],
  );
  if (!rowCount) throw new StudioError("Bail de production expiré.");
}
export async function productionChecks(library = true) {
  if (process.env.PACO_RENDER_OFFLINE !== "false")
    throw new StudioError(
      "Choisissez explicitement la production avec la voix officielle dans le service vidéo.",
    );
  if (!budgetCheck().ok)
    throw new StudioError(
      "Coûts ou plafonds non renseignés. Consultez Réglages.",
    );
  if (
    !process.env.ELEVENLABS_API_KEY ||
    process.env.ELEVENLABS_VOICE_ID !== voiceId ||
    !process.env.PACO_CACHE_DIR
  )
    throw new StudioError("Voix officielle ou cache privé absent.");
  try {
    astraModel();
  } catch {
    throw new StudioError(
      "Configurez OpenAI direct, GPT-6.3 Astra et l’organisation bénéficiaire.",
    );
  }
  const root = await verifyKit().catch(() => {
    throw new StudioError("Kit initial incomplet. Vérifiez le manifeste.");
  });
  if (library)
    await verifyPacoV2(root).catch(() => {
      throw new StudioError(
        "Paco-v2/empreintes.json ou poses actualisées absentes ou invalides.",
      );
    });
  // Écarter un compte sans crédit voix avant la première dépense de rédaction.
  await checkVoiceCredits(
    process.env.ELEVENLABS_API_KEY,
    1,
    AbortSignal.timeout(20000),
  ).catch(() => {
    throw new StudioError(
      "Voix ou crédits inclus ElevenLabs non confirmés. Consultez Réglages.",
    );
  });
  const space = await statfs(tmpdir());
  if (space.bavail * space.bsize < 1_000_000_000 || !(await storageReady()))
    throw new StudioError(
      "Vérifiez l’espace temporaire et les deux buckets privés.",
    );
}

export function offlineLibrary() {
  return (
    localStorageEnabled() &&
    process.env.PACO_RENDER_OFFLINE === "true" &&
    process.env.PACO_PUBLISH_ENABLED !== "true" &&
    process.env.PACO_TIKTOK_ENABLED !== "true" &&
    process.env.NODE_ENV !== "production"
  );
}

async function existing(root: string, script: Dossier) {
  // Import local uniquement. Les chemins déclarés par le JSON ne sont jamais ouverts.
  const folder = await realpath(join(root, script.id));
  if (folder !== join(resolve(root), script.id)) throw Error();
  const local = async (file: string) => {
    const path = join(folder, file);
    if ((await realpath(path)) !== path) throw Error();
    return path;
  };
  const r: Render = JSON.parse(
    await readFile(await local("result.json"), "utf8"),
  );
  if (
    !r.testOnly ||
    r.technical.marked !== true ||
    r.technical.scene !== script.id ||
    !r.master.transcript
      .replace(/\s+/g, " ")
      .startsWith(script.transcript.replace(/\s+/g, " "))
  )
    throw new StudioError("Le dossier et la démonstration diffèrent.");
  r.master.mp4 = await local("episode.mp4");
  r.poster = await local("poster.jpg");
  if (r.question) r.question.mp4 = await local("question.mp4");
  if (r.correction) r.correction.mp4 = await local("correction.mp4");
  return r;
}

async function save(
  w: Job,
  dossier: Dossier,
  model: string,
  r: Render,
  signal: AbortSignal,
) {
  const id = randomUUID(),
    uploaded: string[] = [];
  async function put(file: string, extension: string) {
    const key = id + "/" + randomUUID() + extension;
    await storeOutput(key, file);
    uploaded.push(key);
    return key;
  }
  const clip = async ({ mp4, ...c }: Render["master"]): Promise<Clip> => ({
    ...c,
    path: await put(mp4, ".mp4"),
  });
  if (
    r.technical.ok !== true ||
    r.technical.scene !== w.id ||
    r.technical.sha256 !== r.master.sha256 ||
    r.technical.outroFrames !== 138 ||
    (dossier.format === "defi" &&
      (!r.question ||
        !r.correction ||
        r.question.transcript.replace(/\s+/gu, " ") !== dossier.question)) ||
    (!r.testOnly &&
      (r.technical.marked !== false ||
        r.technical.voiceId !== voiceId ||
        model !== "gpt-6.3-astra"))
  )
    throw new StudioError("Contrôle du master ou des segments incomplet.");
  let committing = false;
  try {
    const media: Media = {
      master: await clip(r.master),
      poster: await put(r.poster, ".jpg"),
      chapters: r.chapters,
      technical: { ...r.technical, testOnly: r.testOnly },
    };
    if (r.question && r.correction) {
      media.question = await clip(r.question);
      media.correction = await clip(r.correction);
    }
    if (!(await filesPresent(media)))
      throw new StudioError("Empreinte invalide après transfert.");
    signal.throwIfAborted();
    await worker(async (db) => {
      await lease(db, w);
      await db.query(
        `insert into studio.paco_library_versions(id,episode_id,revision,dossier,model,media,test_only,fingerprint)
 values($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          id,
          w.id,
          w.revision,
          dossier,
          model,
          media,
          r.testOnly,
          libraryFingerprint(dossier, media, model),
        ],
      );
      await db.query(
        `update studio.paco_library_items set current_id=$2,state=$3,lease_token=null,lease_until=null,reason='',
 updated_at=now(),pending=null where id=$1`,
        [w.id, id, r.testOnly ? "demo" : "ready"],
      );
      await db.query("select pg_advisory_xact_lock(9240027,44)");
      await db.query(`update studio.paco_library set notice=(select count(*) from studio.paco_library_items where state='ready')||' vidéo(s) à vérifier · /admin/studio-paco?videotheque=eleves',notified_at=now()
 where notified_at is null and 30=(select count(*) from studio.paco_library_items i
 join studio.paco_library_versions v on i.current_id=v.id where i.state in ('ready','approved') and not v.test_only)`);
      committing = true;
    });
  } catch (e) {
    // Pas de suppression si le résultat de COMMIT est incertain.
    if (!committing) await Promise.allSettled(uploaded.map(discardOutput));
    throw e;
  }
}
export async function libraryTick(
  signal: AbortSignal,
  options: { from?: string; only?: string } = {},
) {
  const offline = offlineLibrary();
  if (options.from && !offline)
    throw new StudioError("Import des essais réservé à la pile locale isolée.");
  const job = await takeLibraryJob(
    options.only,
    offline ? "demo" : "production",
  );
  if (!job) return false;
  const ctl = new AbortController();
  const stop = AbortSignal.any([
    signal,
    ctl.signal,
    AbortSignal.timeout(45 * 60000),
  ]);
  const pulse = () => worker((db) => lease(db, job));
  const timer = setInterval(() => void pulse().catch(() => ctl.abort()), 30000);
  let dir: string | undefined;
  try {
    const { id, attempts, revision } = job;
    const now = new Date(),
      day = parisWindow(now).day;
    const brief = briefSchema.parse(job.brief);
    if (!offline) await productionChecks();
    const scope = "library/" + id;
    let dossier = job.pending,
      model = job.model;
    if (!dossier) {
      if (offline) {
        dossier = demoDossier(brief);
        model = "simulation-locale";
      } else {
        const { generateDossier } = await import("./library-script");
        const result = await generateDossier({
          brief,
          day,
          now,
          seed: job.seed,
          correction: job.instruction,
          signal: stop,
          ...billing(scope + "/" + revision + "/" + attempts),
        });
        dossier = result.dossier;
        model = result.model;
      }
      await worker(async (db) => {
        await lease(db, job);
        await db.query(
          "update studio.paco_library_items set pending=$2,model=$3,state='rendering' where id=$1",
          [id, dossier, model],
        );
      });
    }
    const script = dossierSchema.parse(dossier);
    if (
      script.id !== id ||
      !model ||
      offline !== (model === "simulation-locale")
    )
      throw new StudioError("Le mode du service ne correspond pas au dossier.");
    if (!offline && dossierErrors(script, day).length)
      throw new StudioError(
        "La preuve doit être réexaminée avant de générer la voix.",
      );
    dir = await mkdtemp(join(tmpdir(), "paco-library-"));
    const r = options.from
      ? await existing(options.from, script)
      : await renderLibrary({
          dir,
          signal: stop,
          script,
          offline,
          onProgress: pulse,
          charge: async (characters, key) => {
            await pulse();
            const price = Number(process.env.PACO_COST_PER_CHARACTER);
            const settle = await reserveCost(
              "voice",
              key,
              Math.ceil(characters * price * 1e6) / 1e6,
              new Date(),
              { label: scope, characters },
            );
            return (actual) =>
              settle(
                actual === undefined ? undefined : price * actual,
                undefined,
                actual,
              );
          },
        });
    if (r.testOnly !== offline)
      throw new StudioError("Mode de rendu incompatible.");
    await save(job, script, model, r, stop);
    return true;
  } catch (e) {
    if (!signal.aborted) {
      const retry = e instanceof AstraTopicError && job.attempts < 3;
      const message =
        e instanceof StudioError ||
        e instanceof MediaError ||
        e instanceof AstraTopicError
          ? e.message
          : "Production interrompue. Vérifiez le kit, les quotas, le stockage et le relevé fournisseur.";
      await worker((db) =>
        db.query(
          `update studio.paco_library_items set state=$3,reason=$4,lease_token=null,lease_until=null,
 next_try=now()+interval '1 minute' where id=$1 and lease_token=$2`,
          [
            job.id,
            job.lease_token,
            retry ? "queued" : "blocked",
            message.slice(0, 400),
          ],
        ),
      );
    }
    return true;
  } finally {
    clearInterval(timer);
    if (dir) await rm(dir, { recursive: true, force: true });
  }
}
