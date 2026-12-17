import { admin, identity } from "@/lib/server";
import { exportPreferences } from "@/lib/push/preferences";
import { readVideoProgress } from "@/lib/video-access";
import { reply } from "@/lib/student-server";
import { privateHeaders } from "@/app/auth/config";
import type { Database } from "@/lib/database.types";
import { voiceExport } from "@/lib/vocal/ledger";
import { pendingOrals } from "@/lib/v2/store";
export async function GET() {
  const me = await identity();
  if (!me) return reply({}, 401);
  const { userId, email, db } = me;
  const tables = [
    "paco_preferences",
    "paco_days",
    "paco_goal_events",
    "paco_reply_decisions",
    "profiles",
    "conversations",
    "messages",
    "exercise_attempts",
    "entitlements",
    "quotas",
    "product_events",
    "stripe_events",
    "practice_sessions",
    "practice_attempts",
    "practice_reminders",
    "practice_preferences",
    "practice_quality",
  ] as const;
  const out: Partial<Record<keyof Database["public"]["Tables"], unknown[]>> =
    {};
  for (const table of tables) {
    const entries: unknown[] = [];
    for (let n = 0; ; n += 500) {
      const first =
        table === "paco_days"
          ? "date"
          : table === "paco_reply_decisions"
            ? "practice_day"
            : table === "paco_preferences"
              ? "user_id"
              : table === "product_events"
                ? "event"
                : table === "practice_reminders"
                  ? "item_id"
                  : table === "entitlements" ||
                      table === "profiles" ||
                      table === "practice_preferences"
                    ? "user_id"
                    : "id";
      const query = db
        .from(table)
        .select(
          table === "paco_reply_decisions"
            ? "user_id,practice_day,turn_id,offered,listened_at,outcome"
            : "*",
        )
        .eq("user_id", userId)
        .order(first);
      if (table === "messages") query.order("role");
      if (table === "paco_reply_decisions") query.order("turn_id");
      if (table === "product_events") query.order("ref");
      const { data, error } = await query.range(n, n + 499);
      if (error) return reply({}, 503);
      entries.push(...data);
      if (data.length < 500) break;
    }
    out[table] = entries;
  }
  let reminders, videoProgress, voice;
  try {
    const requests = await admin()
      .from("billing_requests")
      .select(
        "kind,status,requested_at,expected_end,confirmed_at,effective_at,email_state",
      )
      .eq("user_id", userId)
      .order("requested_at", { ascending: false });
    if (requests.error) return reply({}, 503);
    out.billing_requests = requests.data;
    voice = await voiceExport(userId);
    reminders = await exportPreferences(userId);
    videoProgress = await readVideoProgress(userId);
    out.practice_sessions?.push(...(await pendingOrals(userId)));
  } catch {
    return reply({}, 503);
  }
  return Response.json(
    { userId, email, ...out, reminders, videoProgress, voice },
    {
      headers: {
        ...privateHeaders,
        "Content-Disposition": 'attachment; filename="mon-mono.json"',
      },
    },
  );
}
