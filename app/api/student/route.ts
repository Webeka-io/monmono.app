import { z } from "zod";
import { activity } from "@/lib/push/preferences";
import { admin, readData } from "@/lib/server";
import { post, record, reply } from "@/lib/student-server";
import { exercises } from "@/lib/catalog";
import { activityObjective, matchesObjective } from "@/lib/v2/coaching";
import { cleanFollowUps } from "@/lib/coach";
import { dataSchema, today } from "@/lib/model";
import { getPlan, permissions } from "@/lib/access";
import { isDeepStrictEqual } from "node:util";
const schema = z.object({
  data: dataSchema,
  revision: z.int().nonnegative(),
  event: z.enum(["debrief", "preparation"]).optional(),
  ref: z.uuid().optional(),
});
export async function POST(req: Request) {
  const me = await post(req, schema, 2097152);
  if (!me) return reply({ error: "invalid" }, 400);
  const {
    body: { data, revision, event, ref },
    userId,
    db,
  } = me;
  const old = await readData(userId, db);
  if (revision !== old.revision)
    return isDeepStrictEqual(data, old.data)
      ? reply({ revision: old.revision })
      : reply({ error: "stale" }, 409);
  if (!isDeepStrictEqual(data, cleanFollowUps(data)))
    return reply({ error: "followup" }, 422);
  const rights = permissions(await getPlan(userId));
  if (
    !rights.personalized &&
    ((data.theme && data.theme !== old.data.theme) ||
      event === "preparation" ||
      (!!data.lessonReminder &&
        data.lessonReminder !== old.data.lessonReminder) ||
      data.lessons.some((lesson) => {
        if (!lesson.objectiveId && !lesson.observations?.length) return false;
        const previous = old.data.lessons.find((o) => o.id === lesson.id);
        return (
          !previous ||
          (lesson.objectiveId && previous.objectiveId !== lesson.objectiveId) ||
          lesson.observations?.some(
            (f) =>
              !previous.observations?.some((old) => isDeepStrictEqual(old, f)),
          )
        );
      }) ||
      data.notes.some(
        (n) =>
          n.origin === "exam" && !old.data.notes.some((o) => o.id === n.id),
      ))
  )
    return reply({ error: "plan" }, 403);
  const previous = new Set(old.data.lessons.map((l) => l.id));
  const added = data.lessons.filter((l) => !previous.has(l.id));
  const day = today();
  if (
    added.length > 1 ||
    added.some((l) => l.id !== ref || event !== "debrief") ||
    data.lessons.some((l) => l.date > day)
  )
    return reply({ error: "lesson" }, 422);
  if (data.themeDate && data.themeDate > day)
    return reply({ error: "date" }, 422);
  // Historical exercises stay readable. A new recommendation must still be
  // published, permitted for this account, and matched to its actual lesson.
  const stored = new Map(old.data.lessons.map((l) => [l.id, l]));
  for (const lesson of data.lessons) {
    const id = lesson.exerciseId;
    if (!id) continue;
    const before = stored.get(lesson.id);
    if (
      before?.exerciseId === id &&
      before.exerciseVersion === lesson.exerciseVersion &&
      before.skill === lesson.skill
    )
      continue;
    if (!rights.personalized) return reply({ error: "plan" }, 403);
    if (activityObjective(id)) {
      const { activities } = await import("@/lib/v2/programme");
      const { edition } = await import("@/lib/v2/catalogue");
      if (
        (lesson.exerciseVersion && lesson.exerciseVersion !== edition) ||
        !activities(data.profile.gearbox).some(
          (a) =>
            a.exerciceId === id &&
            a.id === lesson.objectiveId &&
            a.skillV1 === lesson.skill,
        )
      )
        return reply({ error: "exercise" }, 422);
    } else if (
      !exercises.some(
        (x) =>
          x.id === id &&
          x.status === "published" &&
          (!lesson.exerciseVersion || lesson.exerciseVersion === x.version) &&
          x.skill === lesson.skill &&
          matchesObjective(id, lesson.objectiveId) &&
          (x.gearbox === "all" || x.gearbox === data.profile.gearbox),
      )
    )
      return reply({ error: "exercise" }, 422);
  }
  const row = { data, revision: revision + 1 };
  const query = revision
    ? db
        .from("profiles")
        .update(row)
        .eq("user_id", userId)
        .eq("revision", revision)
    : db.from("profiles").insert({ ...row, user_id: userId });
  const result = await query.select("revision").maybeSingle();
  if (result.error || !result.data) {
    // Two simultaneous confirmations can race after the revision check above.
    if (!result.error || result.error.code === "23505") {
      const latest = await readData(userId, db);
      if (isDeepStrictEqual(data, latest.data))
        return reply({ revision: latest.revision });
      return reply({ error: "conflict" }, 409);
    }
    return reply({ error: "write" }, 503);
  }
  if (old.data.profile.analytics && !data.profile.analytics) {
    const { error } = await admin()
      .from("product_events")
      .delete()
      .eq("user_id", userId);
    if (error) console.error("METRIC_PURGE", error.code);
  }
  if (!old.data.profile.ready && data.profile.ready)
    await record(userId, data, "onboarding", userId);
  if (added[0]) {
    await record(userId, data, "debrief", added[0].id);
    await activity(
      userId,
      added[0].followUp?.result === "alone" ? added[0].id : undefined,
    );
  }
  if (event === "preparation" && data.prepared === today())
    await record(userId, data, "preparation", ref || userId);
  return reply({ revision: row.revision });
}
