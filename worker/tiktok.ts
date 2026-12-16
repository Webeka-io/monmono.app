import type { PoolClient } from "pg";
import { transaction } from "../lib/studio/db";
import {
  assertWindow,
  lockTiktok,
  target,
  validConsent,
} from "../lib/studio/tiktok";
import {
  checkSelection,
  creator,
  lookupPost,
  sendPost,
  tiktokConfig,
  type Remote,
} from "../lib/studio/tiktok-zernio";
import { validateSignedExport } from "../lib/studio/make-http";

type Job = {
  attempt_id: string;
  delivery_id: string;
  consent_id: string;
  account_id: string;
  slot_id: string;
  state: "queued" | "sending" | "submitted";
  zernio_id: string | null;
  username: string;
  expired: boolean;
  day: string;
};
type Adapter = {
  profile: string;
  inspect: typeof creator;
  send: typeof sendPost;
  lookup: typeof lookupPost;
  sign: (path: string, sha256: string) => Promise<string>;
  now: () => Date;
};
const unknown: Remote = { state: "unknown", link: null, id: null };

// Reserve once, commit before any external write. A crashed send is never
// attempted a second time, even if its database receipt was lost.
async function reserve(db: PoolClient) {
  const {
    rows: [job],
  } =
    await db.query<Job>(`select j.attempt_id,j.consent_id,j.zernio_id,j.state,j.created_at<now()-interval '24 hours' expired,
 d.id delivery_id,d.account_id,d.slot_id,c.username,c.day::text as day
 from studio.tiktok_jobs j join studio.paco_attempts a on a.id=j.attempt_id and a.consent_id=j.consent_id
 join studio.paco_deliveries d on d.id=a.delivery_id and d.platform='tiktok'
 join studio.tiktok_consents c on c.id=j.consent_id and c.account_id=d.account_id
 where (j.state='queued' or (j.state in ('sending','submitted') and j.checked_at<now()-interval '2 minutes'))
 order by j.state='queued' desc,j.checked_at limit 1 for update of j skip locked`);
  if (!job) return null;
  await db.query(
    "update studio.tiktok_jobs set state=case when state='queued' then 'sending' else state end,checked_at=now() where attempt_id=$1",
    [job.attempt_id],
  );
  return job;
}

async function finish(db: PoolClient, j: Job, result: Remote, before = false) {
  const state = before
    ? "failed_before_send"
    : result.state === "rejected"
      ? "unknown"
      : result.state;
  const error = before
    ? "Envoi TikTok interrompu avant transmission. Vérifier l’accord et les droits."
    : result.state === "rejected"
      ? "Refus Zernio. Vérifier sur TikTok avant toute décision."
      : result.state === "unknown"
        ? "Résultat TikTok incertain. Vérifier sur Zernio."
        : null;
  await db.query(
    "update studio.tiktok_jobs set state=$2,zernio_id=coalesce($3,zernio_id),checked_at=now() where attempt_id=$1",
    [j.attempt_id, before ? "rejected" : result.state, result.id],
  );
  await db.query(
    `update studio.paco_deliveries set state=$2,external_id=coalesce($3,external_id),link=$4,error=$5,updated_at=now()
 where id=$1 and state in ('claimed','submitted')`,
    [j.delivery_id, state, result.id, result.link, error],
  );
  if (j.state !== "submitted" || state !== "submitted")
    await db.query(
      "insert into studio.paco_events(kind,delivery_id,detail) values($1,$2,$3)",
      ["tiktok_" + state, j.delivery_id, error ?? result.id ?? ""],
    );
}

// Do the (potentially slow) storage and creator checks before taking the
// consent lock. A withdrawal during these checks must still prevent the POST.
async function prepare(job: Job, adapter: Adapter) {
  const t = await transaction(
    async (db) =>
      validConsent(await target(db, { slotId: job.slot_id }, adapter.profile)),
    "worker",
  );
  if (
    !t?.started ||
    t.account_id !== job.account_id ||
    t.consent_id !== job.consent_id
  )
    return null;
  assertWindow(t.day, adapter.now());
  const url = await adapter.sign(t.path, t.sha256);
  checkSelection(t.settings, await adapter.inspect(t), t.duration_ms);
  return { url, proof: t.proof, consent: t.consent_id };
}

export async function processTiktok(adapter: Adapter) {
  const job = await transaction(reserve, "worker");
  if (!job) return false;
  const prepared =
    job.state === "queued"
      ? await prepare(job, adapter).catch(() => null)
      : null;
  await transaction(async (db) => {
    await lockTiktok(db);
    const {
      rows: [d],
    } = await db.query(
      `select d.state from studio.paco_deliveries d
       join studio.paco_attempts a on a.delivery_id=d.id and a.id=$2
       where d.id=$1 and a.outcome='queued' and a.received_at is not null
         and (d.rearmed_at is null or a.created_at>=d.rearmed_at)
       for update of d`,
      [job.delivery_id, job.attempt_id],
    );
    if (!d) {
      // A stale task cannot modify a rearmed delivery.
      await db.query(
        "update studio.tiktok_jobs set state='unknown', checked_at=now() where attempt_id=$1",
        [job.attempt_id],
      );
      return;
    }
    if (job.state === "submitted") {
      if (!job.zernio_id || d?.state !== "submitted" || job.expired)
        return finish(db, job, unknown);
      const account = {
        account_id: job.account_id,
        username: job.username,
        profile_id: adapter.profile,
      };
      const result = await adapter
        .lookup(account, job.zernio_id)
        .catch(() => unknown);
      return finish(db, job, result);
    }
    if (job.state !== "queued" || d?.state !== "claimed")
      return finish(db, job, unknown);
    if (!prepared) return finish(db, job, unknown, true);
    const fresh = validConsent(
      await target(db, { slotId: job.slot_id }, adapter.profile),
    );
    if (
      !fresh ||
      fresh.proof !== prepared.proof ||
      fresh.consent_id !== prepared.consent
    )
      return finish(db, job, unknown, true);
    try {
      assertWindow(fresh.day, adapter.now());
    } catch {
      return finish(db, job, unknown, true);
    }
    const result = await adapter
      .send(fresh, prepared.url, fresh.settings)
      .catch(() => unknown);
    await finish(db, job, result);
  }, "worker");
  return true;
}

export async function runTiktok() {
  const config = tiktokConfig();
  if (!config?.active) return false;
  return processTiktok({
    profile: config.profile,
    now: () => new Date(),
    inspect: creator,
    send: sendPost,
    lookup: lookupPost,
    sign: async (path, sha256) => {
      const { exportExists, signExport } =
        await import("../lib/studio/storage");
      if (!(await exportExists(path, sha256))) throw new Error("Export absent");
      return validateSignedExport(await signExport(path, 7200), path);
    },
  });
}
