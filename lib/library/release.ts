import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { bounds, dossierErrors, type Dossier } from "./catalogue";
import type { LibraryVersion, Media } from "./types";
import { manifestHash, v2Hash } from "../studio/kit";
import { captions } from "../studio/captions";
import { exportExists, posterExists } from "../studio/storage";

export function libraryFingerprint(
  dossier: Dossier,
  media: Media,
  model: string,
) {
  return createHash("sha256")
    .update(
      JSON.stringify({ dossier, media, model }, (_, x) =>
        x && typeof x === "object" && !Array.isArray(x)
          ? Object.fromEntries(
              Object.keys(x)
                .sort()
                .map((k) => [k, x[k]]),
            )
          : x,
      ),
    )
    .digest("hex");
}
export function authentic(v: LibraryVersion, day: string) {
  if (
    v.test_only ||
    v.model !== "gpt-6.3-astra" ||
    v.dossier.id !== v.episode_id ||
    dossierErrors(v.dossier, day).length
  )
    return false;
  const { master, question, correction, poster, technical: t } = v.media;
  if (
    !master ||
    !poster?.startsWith(v.id + "/") ||
    !t ||
    t.ok !== true ||
    t.testOnly !== false ||
    t.marked !== false ||
    t.voiceId !== "2obo5BDZJao0uNveDo1G" ||
    t.scene !== v.episode_id ||
    t.countdownFrames !== (v.dossier.format === "defi" ? 120 : 0) ||
    t.outroFrames !== 138 ||
    t.kit !== manifestHash ||
    t.appRig !== v2Hash ||
    typeof t.posterSha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(t.posterSha256) ||
    t.sha256 !== master.sha256 ||
    v.dossier.sources.some((s) => /simulation locale/i.test(s.context))
  )
    return false;
  const [min, max] = bounds[v.dossier.format];
  const parts = [master, question, correction].filter((c) => c != null);
  if (
    parts.some(
      (c) =>
        !c.path?.startsWith(v.id + "/") ||
        !c.transcript ||
        !c.vtt ||
        !Number.isInteger(c.durationMs) ||
        c.durationMs <= 0 ||
        !/^[a-f0-9]{64}$/.test(c.sha256) ||
        !captions(c.vtt, c.durationMs).vtt,
    )
  )
    return false;
  if (v.dossier.format === "defi") {
    if (
      !question ||
      !correction ||
      new Set(parts.map((c) => c.path)).size !== 3 ||
      new Set(parts.map((c) => c.sha256)).size !== 3 ||
      Math.abs(
        master.durationMs - question.durationMs - correction.durationMs - 4000,
      ) >= 150
    )
      return false;
    // Reconstruct just the spoken question from the timed track. Never pass
    // through a master track accidentally attached to the shorter segment.
    const spoken = question.vtt
      .trim()
      .split(/\r?\n\r?\n/)
      .slice(1)
      .map((block) => block.split(/\r?\n/).slice(1).join(" "))
      .join(" ");
    if (
      spoken !== v.dossier.question ||
      question.transcript.replaceAll("\n", " ") !== v.dossier.question
    )
      return false;
  }
  return (
    master.durationMs >= min * 1000 &&
    master.durationMs <= max * 1000 &&
    libraryFingerprint(v.dossier, v.media, v.model) === v.fingerprint
  );
}
export async function filesPresent(media: Media) {
  if (!(await posterExists(media.poster, media.technical.posterSha256)))
    return false;
  const clips = [media.master, media.question, media.correction].filter(
    (x) => x != null,
  );
  return (
    await Promise.all(
      clips.map(
        (c) =>
          !!c.sha256 &&
          !!c.vtt &&
          !!c.transcript &&
          exportExists(c.path, c.sha256),
      ),
    )
  ).every(Boolean);
}
export async function released(db: PoolClient, day: string, version?: string) {
  if (process.env.PACO_APP_ENABLED !== "true") return [];
  const { rows } = await db.query<LibraryVersion & { published_at: string }>(
    `select v.*,i.published_at::text from studio.paco_library c
 join studio.paco_library_items i on c.id=i.collection_id
 join studio.paco_library_versions v on v.episode_id=i.id and v.id=i.published_id
 join studio.paco_library_decisions d on d.version_id=v.id and d.decision='approve'
 join studio.paco_library_reviews r on r.id=d.review_id and r.fingerprint=v.fingerprint and r.user_id=d.user_id
 where c.enabled and i.published_at<=now() and not v.test_only and ($1::uuid is null or v.id=$1) order by i.id`,
    [version ?? null],
  );
  return rows.filter((v) => authentic(v, day));
}
