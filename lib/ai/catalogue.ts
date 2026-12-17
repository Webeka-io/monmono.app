import "server-only";
import { admin } from "../server";
import { type Plan } from "../access";
import type { Data } from "../model";
import { activities } from "../v2/programme";
import { candidatesFor } from "./revision";
import type { Account } from "./server";

export async function suggestions(
  { db, userId }: Account,
  plan: Plan,
  data: Data,
  text: string,
) {
  // Free analysis is preserved. Personalised practice requires full rights.
  if (plan === "free") return [];
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const [v1, v2] = await Promise.all([
    db
      .from("exercise_attempts")
      .select("exercise_id")
      .eq("user_id", userId)
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(150),
    admin()
      .from("practice_attempts")
      .select("item_id")
      .eq("user_id", userId)
      .eq("kind", "programme")
      .gte("created_at", since)
      .order("created_at", { ascending: false })
      .limit(150),
  ]);
  if (v1.error) return [];
  const ids = v1.data.map((a) => a.exercise_id);
  if (v2.data) ids.push(...v2.data.map((a) => a.item_id));
  return candidatesFor(
    data,
    text,
    ids,
    v2.error ? [] : activities(data.profile.gearbox),
  );
}
