import type { PoolClient } from "pg";
import { exercises } from "./catalog";
import { AccessError, type Plan } from "./billing/policy";
import { available } from "./practice";
import { today, type Profile } from "./model";
import { released, filesPresent } from "./library/release";
import type { LibraryVersion } from "./library/types";
import { transaction } from "./studio/db";
import type {
  Feeling,
  Player,
  StudentVideos,
  VideoCard,
  VideoCommand,
} from "./videos";

type Student = { userId: string; plan: Plan; profile: Profile };
type Progress = {
  episode_id: string;
  version_id: string;
  position_ms: number;
  choice: number | null;
  correct: boolean | null;
  feeling: Feeling | null;
  watched_at: Date | null;
  answered_at: Date | null;
  started_at: Date;
  goal_saved_at: Date | null;
  updated_at: Date;
};
type Edition = LibraryVersion & { published_at: string };
type Target = Exclude<VideoCommand, { action: "catalogue" }>;
type Reserve = () => Promise<{
  commit: () => Promise<void>;
  release: () => Promise<void>;
}>;
const denied = () =>
  new AccessError(403, "Cette vidéo n’est plus disponible pour ce compte.");

async function owner(db: PoolClient, userId: string) {
  await db.query("select set_config('studio.video_user',$1,true)", [userId]);
}
async function progress(db: PoolClient, userId: string) {
  return (
    await db.query<Progress>(
      `select episode_id,version_id,position_ms,choice,correct,feeling,
     watched_at,answered_at,started_at,goal_saved_at,updated_at from studio.paco_video_progress
     where user_id=$1 order by updated_at desc`,
      [userId],
    )
  ).rows;
}

export async function readVideoProgress(userId: string) {
  if (!process.env.PACO_DATABASE_URL && process.env.PACO_APP_ENABLED !== "true")
    return [];
  return transaction(async (db) => {
    await owner(db, userId);
    return progress(db, userId);
  });
}

export function permitted(
  v: LibraryVersion,
  plan: Plan,
  profile: Profile,
  date: string,
) {
  return (
    profile.ready &&
    !v.test_only &&
    v.episode_id === v.dossier.id &&
    available(
      { id: v.episode_id, status: "published", gearbox: v.dossier.gearbox },
      plan,
      profile,
      date,
    )
  );
}

function card(v: Edition, p?: Progress): VideoCard {
  const { id, title, skill, group, format, gearbox } = v.dossier;
  return {
    id,
    title,
    skill,
    group,
    format,
    gearbox,
    version: v.id,
    duration: v.media.master.durationMs,
    position: p?.position_ms ?? 0,
    seen: !!p?.watched_at,
    answered: !!p?.answered_at,
    saved: !!p?.goal_saved_at,
    goal:
      p?.goal_saved_at && (format !== "defi" || p.answered_at)
        ? v.dossier.lessonGoal
        : undefined,
    feeling: p?.feeling ?? null,
    updatedAt: p?.updated_at.toISOString() ?? null,
  };
}

// The catalogue, player, media redirects and voice context use this same
// selection. Restrict free access to an approved challenge for both gearboxes
// so changing a profile or requesting a specific version cannot rotate it.
async function visible(
  db: PoolClient,
  { plan, profile }: Student,
  date: string,
  version?: string,
) {
  const rows = await released(db, date, plan === "free" ? undefined : version);
  if (plan !== "free")
    return rows.filter((v) => permitted(v, plan, profile, date));
  const all = rows.filter(
    (v) =>
      v.dossier.format === "defi" &&
      v.dossier.gearbox === "all" &&
      permitted(v, "premium", profile, date),
  );
  // New publications join the rotation at Paris midnight. If the library
  // has just opened, keep its first release for the rest of the day.
  const pool = all.filter((v) => today(new Date(v.published_at)) < date);
  if (!pool.length)
    return all
      .sort((a, b) => Date.parse(a.published_at) - Date.parse(b.published_at))
      .slice(0, 1);
  return [pool[Math.floor(Date.parse(date) / 86400000) % pool.length]];
}

async function list(student: Student, date: string) {
  const { userId, profile } = student;
  if (process.env.PACO_APP_ENABLED !== "true" || !profile.ready) return [];
  return transaction(async (db) => {
    await owner(db, userId);
    const rows = await visible(db, student, date);
    const byId = new Map(
      (await progress(db, userId)).map((p) => [p.version_id, p]),
    );
    return rows.map((v) => ({
      video: card(v, byId.get(v.id)),
      publishedAt: v.published_at,
    }));
  });
}

export async function eligibleVideos(
  userId: string,
  plan: Plan,
  profile: Profile,
  date = today(),
) {
  return (await list({ userId, plan, profile }, date)).map(
    ({ video, publishedAt }) => ({
      id: video.id,
      version: video.version,
      title: video.title,
      skill: video.skill,
      gearbox: video.gearbox,
      // The push rule offers new releases only. A playback checkpoint or
      // answer excludes an episode even when its correction is still pending.
      seen: video.updatedAt !== null,
      publishedAt,
    }),
  );
}

export async function videoCatalogue(student: Student): Promise<StudentVideos> {
  const date = today();
  const activities = exercises
    .filter((x) => available(x, student.plan, student.profile, date))
    .map(({ id, title, skill }) => ({ id, title, skill }));
  const videos = (await list(student, date)).map((row) => row.video);
  return { videos, activities };
}

// Explicit projection: no master URL, transcript, chapters, goals, timing of
// the correction, distractor feedback or sources are sent with a question.
export function player(
  v: LibraryVersion,
  p?: Pick<Progress, "choice" | "position_ms" | "watched_at">,
): Player {
  const { dossier: d, media: m } = v;
  const choice = p?.choice;
  const part =
    d.format === "defi"
      ? choice == null
        ? "question"
        : "correction"
      : "master";
  const clip = m[part];
  if (
    !clip ||
    v.test_only ||
    (part !== "master" &&
      (!m.question ||
        !m.correction ||
        m.question.path === m.master.path ||
        m.correction.path === m.master.path ||
        m.question.path === m.correction.path))
  )
    throw denied();
  const view: Player = {
    part,
    transcript: clip.transcript,
    vtt: clip.vtt,
    chapters: part === "master" ? m.chapters : [],
    duration: clip.durationMs,
    position:
      p && !p.watched_at && p.position_ms < clip.durationMs ? p.position_ms : 0,
  };
  if (d.format === "defi") {
    if (choice == null)
      return {
        ...view,
        challenge: { question: d.question, choices: d.choices },
      };
    if (!d.choices[choice]) throw denied();
    view.result = {
      correct: d.answer === choice,
      feedback: d.feedback[choice],
      answer: d.choices[d.answer],
      choice: d.choices[choice],
    };
  }
  return {
    ...view,
    goal: d.lessonGoal,
    sources: d.sources.map(({ url, article }) => ({ url, article })),
  };
}

async function selected(
  db: PoolClient,
  student: Student,
  ref: Pick<Target, "id" | "version">,
) {
  const { userId, profile } = student;
  if (process.env.PACO_APP_ENABLED !== "true" || !profile.ready) throw denied();
  const date = today();
  await owner(db, userId);
  const v = (await visible(db, student, date, ref.version)).find(
    (v) => v.id === ref.version && v.episode_id === ref.id,
  );
  if (!v) throw denied();
  const p = (
    await db.query<Progress>(
      "select * from studio.paco_video_progress where user_id=$1 and version_id=$2",
      [userId, v.id],
    )
  ).rows[0];
  return { v, p };
}

export async function videoMedia(
  student: Student,
  ref: Pick<Target, "id" | "version">,
  part: Player["part"] | "poster",
) {
  return transaction(async (db) => {
    const { v, p } = await selected(db, student, ref);
    if (part === "poster") {
      const { posterSha256 } = v.media.technical;
      if (v.dossier.format === "defi" || typeof posterSha256 !== "string")
        throw denied();
      return { path: v.media.poster, sha256: posterSha256 };
    }
    const view = player(v, p);
    if (
      view.part !== part &&
      !(view.part === "correction" && part === "question")
    )
      throw denied();
    const clip = v.media[part]!;
    return { path: clip.path, sha256: clip.sha256 };
  });
}

export async function videoAction(
  student: Student,
  command: Target,
  reserve: Reserve,
) {
  const user = student.userId;
  let quota: Awaited<ReturnType<Reserve>> | undefined;
  const result = await transaction(async (db) => {
    // Concurrent tabs contend on this account/version before quota reservation.
    const key = user + "/" + command.version;
    await db.query("select pg_advisory_xact_lock(hashtextextended($1, 0))", [
      key,
    ]);
    const { v, p } = await selected(db, student, command);
    const { dossier: d } = v;
    const view = player(v, p);
    if (command.action === "play") return view;
    if (command.action === "retry") {
      // A retry never changes the original score, goals or exercise counters.
      if (d.format !== "defi" || p?.choice == null) throw denied();
      const { choice } = command;
      if (choice === undefined) return { ...player(v), replaying: true };
      if (!Number.isInteger(choice) || !d.choices[choice]) throw denied();
      return player(v, { choice, position_ms: 0, watched_at: null });
    }
    const args = [user, command.version];
    if (!p)
      await db.query(
        "insert into studio.paco_video_progress(user_id,version_id,episode_id) values ($1,$2,$3)",
        [...args, command.id],
      );
    if (command.action === "answer") {
      const choice = command.choice;
      if (
        d.format !== "defi" ||
        !Number.isInteger(choice) ||
        !d.choices[choice]
      )
        throw denied();
      if (p?.choice != null) {
        if (p.choice !== choice) throw denied();
        return view;
      }
      quota = await reserve();
      await db.query(
        `update studio.paco_video_progress set choice=$3,correct=$4,position_ms=0,answered_at=now(),updated_at=now()
       where user_id=$1 and version_id=$2 and choice is null`,
        [...args, choice, choice === d.answer],
      );
      return player(v, { choice, position_ms: 0, watched_at: null });
    }
    if (command.action === "watch") {
      if (command.part !== view.part || command.position > view.duration + 250)
        throw denied();
      const completed =
        view.part !== "question" &&
        command.ended &&
        command.position >= view.duration - 250;
      await db.query(
        `update studio.paco_video_progress set position_ms=$3,
       watched_at=case when $4 then coalesce(watched_at,now()) else watched_at end,updated_at=now()
       where user_id=$1 and version_id=$2`,
        [...args, Math.min(command.position, view.duration), completed],
      );
    } else {
      if (view.part === "question") throw denied();
      if (command.action === "goal")
        await db.query(
          "update studio.paco_video_progress set goal_saved_at=coalesce(goal_saved_at,now()),updated_at=now() where user_id=$1 and version_id=$2",
          args,
        );
      else
        await db.query(
          "update studio.paco_video_progress set feeling=$3,updated_at=now() where user_id=$1 and version_id=$2",
          [...args, command.feeling],
        );
    }
    return view;
  }).catch(async (error) => {
    await quota?.release();
    throw error;
  });
  await quota?.commit();
  return result;
}

// Same rights and separate challenge clips as the student player. Check the
// media is still available before authorizing a discussion about a passage.
export async function videoForVoice(
  student: Student,
  ref: Pick<Target, "id" | "version">,
) {
  const { v, p } = await transaction((db) => selected(db, student, ref));
  const { part, vtt, duration } = player(v, p);
  if (part === "question" || !(await filesPresent(v.media))) throw denied();
  return { topic: v.dossier.title, part, vtt, duration };
}
