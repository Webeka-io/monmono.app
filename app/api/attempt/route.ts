import { guestLifetime } from "@/lib/guest";
import { offerReminders } from "@/lib/push/preferences";
import { z } from "zod";
import { post, record, reply } from "@/lib/student-server";
import { admin, readData } from "@/lib/server";
import { attemptSchema, today } from "@/lib/model";
import { priority } from "@/lib/coach";
import { exercises } from "@/lib/catalog";
import { available } from "@/lib/practice";
import { getPlan, reserveUsage, AccessError, permissions } from "@/lib/access";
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
  const plan = await getPlan(userId);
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
