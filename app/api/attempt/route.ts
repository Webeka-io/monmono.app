import { guestLifetime } from "@/lib/guest";
import { offerReminders } from "@/lib/push/preferences";
import { z } from "zod";
import { post, record, reply } from "@/lib/student-server";
import { admin, identity, readData } from "@/lib/server";
import { attemptSchema, today } from "@/lib/model";
import { priority } from "@/lib/coach";
import { exercises } from "@/lib/catalog";
import { available } from "@/lib/practice";
import { getPlan, reserveUsage, AccessError, permissions } from "@/lib/access";

const cursor = z.union([
  z.strictObject({ before: z.iso.datetime({ offset: true }), id: z.uuid() }),
  z.strictObject({}),
]);

// The shared layout only supplies the most recent attempt. Older answers
// require fresh rights on every page, even when a subscription just expired.
export async function GET(req: Request) {
  try {
    const me = await identity();
    if (!me || req.headers.get("x-student") !== me.userId)
      return reply({}, 403);
    const parsed = cursor.safeParse(
      Object.fromEntries(new URL(req.url).searchParams),
    );
    if (!parsed.success) return reply({}, 400);
    if (!permissions(await getPlan(me)).fullHistory) return reply({}, 403);
    const query = me.db
      .from("exercise_attempts")
      .select("id,exercise_id,version,choice,correct,created_at", {
        count: "exact",
      })
      .eq("user_id", me.userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1000);
    if ("before" in parsed.data) {
      // Only a validated ISO date and UUID are interpolated into PostgREST.
      const { before, id } = parsed.data;
      query.or(
        `created_at.lt.${before},and(created_at.eq.${before},id.lt.${id})`,
      );
    }
    const { data, error, count } = await query;
    if (error || count === null) return reply({}, 503);
    return reply({ rows: data, more: count > data.length });
  } catch {
    return reply({}, 503);
  }
}

export async function POST(req: Request) {
  const me = await post(
    req,
    attemptSchema.extend({ expires: z.int().optional() }),
  );
  if (!me) return reply({}, 400);
  const { userId, db, body } = me;
  if (
    body.expires !== undefined &&
    (body.expires < Date.now() ||
      body.expires > Date.now() + guestLifetime + 60000)
  )
    return reply({}, 410);
  const { data } = await readData(userId, db);
  const plan = await getPlan(me);
  const x = exercises.find(
    (x) => x.id === body.exercise_id && x.version === body.version,
  );
  if (
    !x ||
    !available(x, plan, data.profile) ||
    body.choice >= x.choices.length
  )
    return reply({}, 403);
  const previous = await db
    .from("exercise_attempts")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(1);
  const recommended =
    data.profile.ready &&
    !previous.error &&
    permissions(plan).personalized &&
    priority(data, previous.data || [], today()).exercise?.id === x.id;
  const prior = await db
    .from("exercise_attempts")
    .select("*")
    .eq("id", body.id)
    .eq("user_id", userId)
    .maybeSingle();
  if (prior.data)
    return prior.data.exercise_id === x.id &&
      prior.data.version === body.version &&
      prior.data.choice === body.choice
      ? reply(prior.data)
      : reply({}, 409);
  try {
    const quota = await reserveUsage(userId, plan, "exercise");
    const insert = await admin()
      .from("exercise_attempts")
      .insert({
        id: body.id,
        exercise_id: x.id,
        version: x.version,
        choice: body.choice,
        user_id: userId,
        correct: body.choice === x.answer,
      })
      .select()
      .single();
    if (insert.error) {
      await quota.release();
      return reply({}, 409);
    }
    await quota.commit();
    if (recommended) await record(userId, data, "recommended", body.id);
    const offer = await offerReminders(userId, insert.data.correct);
    return reply(
      offer ? { ...insert.data, offerReminders: true } : insert.data,
    );
  } catch (e) {
    return reply({}, e instanceof AccessError ? e.status : 503);
  }
}
