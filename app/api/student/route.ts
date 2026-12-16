import { z } from "zod";
import { admin, readData } from "@/lib/server";
import { post, record, reply } from "@/lib/student-server";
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
  const rights = permissions(await getPlan(userId));
  if (
    !rights.personalized &&
    ((data.theme && data.theme !== old.data.theme) ||
      event === "preparation" ||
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
  if (added[0]) await record(userId, data, "debrief", added[0].id);
  if (event === "preparation" && data.prepared === today())
    await record(userId, data, "preparation", ref || userId);
  return reply({ revision: row.revision });
}
