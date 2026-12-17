import { z } from "zod";
import type { PoolClient } from "pg";
import { StudioError, transaction } from "../studio/db";
import { signExport, signPoster } from "../studio/storage";
import { parisWindow } from "../studio/make-http";
import { authentic, filesPresent, libraryFingerprint } from "./release";
import { createDraft } from "../studio/operations";
import { socialDraft } from "./enrichment";
import { startLibrary, librarySnapshot } from "./collection";
import type { LibraryVersion } from "./types";

const versionId = z.uuid();
export const libraryCommand = z.discriminatedUnion("action", [
  z.strictObject({ action: z.enum(["start", "resume", "suspend", "enable"]) }),
  z.strictObject({
    action: z.literal("preview"),
    versionId,
    segment: z.enum(["question", "correction", "master"]).default("master"),
  }),
  z.strictObject({
    action: z.literal("review"),
    versionId,
    sources: z.literal(true),
    scene: z.literal(true),
    rights: z.literal(true),
  }),
  z.strictObject({
    action: z.enum(["correct", "reject"]),
    versionId,
    instruction: z.string().trim().min(2).max(2000),
  }),
  z.strictObject({
    action: z.enum(["restore", "unpublish", "fork"]),
    versionId,
  }),
  z.strictObject({
    action: z.literal("approve"),
    versionIds: z.array(versionId).min(1).max(30),
  }),
]);
export type LibraryCommand = z.infer<typeof libraryCommand>;
async function verifyAdmin(db: PoolClient, user: string) {
  if (
    !(
      await db.query(
        "select role from studio.studio_members where user_id=$1 and role='admin' for share",
        [user],
      )
    ).rowCount
  )
    throw new StudioError("Accès administrateur requis.", 403);
}
async function load(db: PoolClient, id: string) {
  const {
    rows: [v],
  } = await db.query<
    LibraryVersion & {
      current_id: string;
      published_id: string | null;
      state: string;
    }
  >(
    `
 select v.*,i.current_id,i.published_id,i.state from studio.paco_library_items i join studio.paco_library_versions v on i.id=v.episode_id
 where v.id=$1 for update of i`,
    [id],
  );
  if (!v || v.fingerprint !== libraryFingerprint(v.dossier, v.media, v.model))
    throw new StudioError("Version absente ou empreinte modifiée.", 409);
  return v;
}
async function verify(v: LibraryVersion) {
  if (
    !authentic(v, parisWindow(new Date()).day) ||
    !(await filesPresent(v.media))
  )
    throw new StudioError(
      "Vérifiez la voix officielle, les preuves, la version et les fichiers. Les essais sont exclus.",
      409,
    );
}
async function decide(
  user: string,
  c:
    | Exclude<LibraryCommand, { action: "approve" }>
    | { action: "approve"; versionId: string },
) {
  return transaction(async (db) => {
    await verifyAdmin(db, user);
    if (!("versionId" in c)) {
      if (c.action === "start" || c.action === "resume")
        await startLibrary(db, c.action === "resume");
      else
        await db.query("update studio.paco_library set enabled=$1", [
          c.action === "enable",
        ]);
      return {};
    }
    const v = await load(db, c.versionId);
    if (
      (c.action === "unpublish" && v.id !== v.published_id) ||
      (c.action !== "restore" &&
        c.action !== "unpublish" &&
        v.id !== v.current_id)
    )
      throw new StudioError(
        "Version remplacée. Actualisez la vidéothèque.",
        409,
      );
    if (c.action === "fork") {
      if (
        v.state !== "approved" ||
        v.test_only ||
        !authentic(v, parisWindow(new Date()).day)
      )
        throw new StudioError(
          "Choisissez une version approuvée avec des justificatifs à jour.",
        );
      const old = await db.query(
        "select episode_id from studio.paco_library_forks where version_id=$1",
        [v.id],
      );
      if (old.rowCount) return { episodeId: old.rows[0].episode_id };
      const draft = socialDraft(
        v.dossier,
        v.dossier.format === "examen" ? "examen" : "defi",
        v.id,
      );
      const { episodeId } = await createDraft(
        db,
        { userId: user, role: "admin" },
        draft.rubric,
        draft.content,
      );
      await db.query(
        "insert into studio.paco_library_forks(version_id,episode_id,created_by) values ($1,$2,$3)",
        [v.id, episodeId, user],
      );
      return { episodeId };
    }
    if (c.action === "preview") {
      const clip = v.media[c.segment];
      if (!clip) throw new StudioError("Segment indisponible.");
      const url = await signExport(clip.path, 900);
      if (c.segment === "master")
        await db.query(
          `insert into studio.paco_library_previews(user_id,version_id)
 values($1,$2) on conflict(user_id,version_id) do update set opened_at=clock_timestamp()`,
          [user, v.id],
        );
      return {
        url,
        vtt: clip.vtt,
        poster: await signPoster(v.media.poster, 900),
      };
    }
    if (c.action === "reject" || c.action === "correct") {
      if (!["approved", "ready", "demo"].includes(v.state))
        throw new StudioError("Traitement déjà demandé.", 409);
      await db.query(
        `update studio.paco_library_items set instruction=$2,revision=revision+1,attempts=0,state='queued',next_try=now(),
 reason='',model=null,pending=null,lease_token=null,lease_until=null,updated_at=now(),
 published_id=case when $3 then null else published_id end,published_at=case when $3 then null else published_at end
 where id=$1`,
        [
          v.episode_id,
          c.action === "reject"
            ? "Remplacer la proposition sur le même objectif. Motif du refus · " +
              c.instruction
            : c.instruction,
          c.action === "reject",
        ],
      );
      await db.query(
        "insert into studio.paco_library_decisions(user_id,version_id,decision,instruction) values ($1,$2,$3,$4)",
        [user, v.id, c.action, c.instruction],
      );
      return {};
    }
    if (c.action === "unpublish") {
      await db.query(
        "update studio.paco_library_items set published_id=null,published_at=null where id=$1",
        [v.episode_id],
      );
    } else {
      if (c.action !== "restore" && !["ready", "approved"].includes(v.state))
        throw new StudioError("Cette version ne peut plus être validée.", 409);
      await verify(v);
      if (c.action === "review") {
        const seen = await db.query(
          `delete from studio.paco_library_previews where version_id=$1 and user_id=$2 and opened_at>clock_timestamp()-interval '30 minutes'
 and clock_timestamp()>=opened_at+$3::int*interval '1 millisecond'`,
          [v.id, user, v.media.master.durationMs],
        );
        if (!seen.rowCount)
          throw new StudioError(
            "Visionnez le master en entier avant de signer.",
            409,
          );
        await db.query(
          `insert into studio.paco_library_reviews(user_id,version_id,fingerprint,sources,scene,rights) values($1,$2,$3,$4,$5,$6)
 on conflict(user_id,version_id) do nothing`,
          [user, v.id, v.fingerprint, c.sources, c.scene, c.rights],
        );
        return {};
      }
      if (c.action === "approve") {
        const {
          rows: [r],
        } = await db.query(
          "select id from studio.paco_library_reviews where version_id=$1 and user_id=$2 and fingerprint=$3",
          [v.id, user, v.fingerprint],
        );
        if (!r)
          throw new StudioError(
            "Votre relecture personnelle manque pour cette version.",
          );
        if (v.state === "approved") {
          if (v.published_id === v.id) return {};
          throw new StudioError(
            "Utilisez la restauration de cette version approuvée.",
          );
        }
        await db.query(
          "insert into studio.paco_library_decisions(user_id,version_id,decision,review_id) values ($1,$2,'approve',$3)",
          [user, v.id, r.id],
        );
      } else if (
        !(
          await db.query(
            "select from studio.paco_library_decisions where version_id=$1 and decision='approve'",
            [v.id],
          )
        ).rowCount
      )
        throw new StudioError(
          "Restauration impossible sans approbation préalable.",
        );
      await db.query(
        `update studio.paco_library_items set published_id=$1,published_at=now(),state=case when $3 then 'approved' else state end
 where id=$2`,
        [v.id, v.episode_id, c.action === "approve"],
      );
    }
    if (c.action !== "approve")
      await db.query(
        "insert into studio.paco_library_decisions(user_id,version_id,decision) values ($1,$2,$3)",
        [user, v.id, c.action],
      );
    return {};
  });
}
export async function administer(user: string, command?: LibraryCommand) {
  const output: {
    episodeId?: string;
    url?: string;
    poster?: string;
    vtt?: string;
    results?: { versionId: string; ok: boolean; error?: string }[];
  } = {};
  if (command?.action === "approve") {
    output.results = [];
    const ids = [...new Set(command.versionIds)];
    // Limiter la concurrence des téléchargements en conservant un résultat par version.
    for (let i = 0; i < ids.length; i += 3) {
      const results = await Promise.all(
        ids.slice(i, i + 3).map(async (id) => {
          try {
            await decide(user, { action: "approve", versionId: id });
            return { versionId: id, ok: true };
          } catch (e) {
            return {
              versionId: id,
              ok: false,
              error:
                e instanceof StudioError
                  ? e.message
                  : "Contrôle impossible, réessayez.",
            };
          }
        }),
      );
      output.results.push(...results);
    }
  } else if (command) Object.assign(output, await decide(user, command));
  const snapshot = await transaction(async (db) => {
    await verifyAdmin(db, user);
    return librarySnapshot(db, user);
  });
  return { ...output, snapshot };
}
