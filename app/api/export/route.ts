import { voiceExport } from "@/lib/vocal/ledger";
import { identity } from "@/lib/server";
import { reply } from "@/lib/student-server";
import { privateHeaders } from "@/app/auth/config";
import type { Database } from "@/lib/database.types";
export async function GET() {
  const me = await identity();
  if (!me) return reply({}, 401);
  const { userId, email, db } = me;
  const tables = [
    "paco_preferences",
    "paco_days",
    "paco_reply_decisions",
    "profiles",
    "conversations",
    "messages",
    "exercise_attempts",
    "entitlements",
    "quotas",
    "product_events",
    "stripe_events",
  ] as const;
  const out: Partial<Record<keyof Database["public"]["Tables"], unknown[]>> =
    {};
  for (const table of tables) {
    const entries: unknown[] = [];
    for (let n = 0; ; n += 500) {
      const first =
        table === "paco_preferences"
          ? "user_id"
          : table === "paco_days"
            ? "date"
            : table === "paco_reply_decisions"
              ? "practice_day"
              : table === "product_events"
                ? "event"
                : table === "entitlements" || table === "profiles"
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
      if (table === "product_events") query.order("ref");
      const { data, error } = await query.range(n, n + 499);
      if (error) return reply({}, 503);
      entries.push(...data);
      if (data.length < 500) break;
    }
    out[table] = entries;
  }
  const voice = await voiceExport(userId).catch(() => null);
  if (!voice) return reply({}, 503);
  return Response.json(
    { userId, email, ...out, voice },
    {
      headers: {
        ...privateHeaders,
        "Content-Disposition": 'attachment; filename="mon-mono.json"',
      },
    },
  );
}
