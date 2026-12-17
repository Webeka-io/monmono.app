import { headers } from "next/headers";
import { identity, renderProfile } from "@/lib/server";
import {
  pending,
  preferences,
  readDays,
  visibleGoals,
} from "@/lib/journal/server";
import { bootstrap } from "@/lib/student-server";
import { StudentProvider } from "@/components/Student";

// The proxy sets this return hint on every /app/* path, never on /app.
// It controls a read optimization only. The session, profile and RLS still
// authorize the query. A pending job must run in /api/journal, never here.
async function homeJournal() {
  const me = await identity();
  if (!me) return;
  const { data } = await renderProfile(me.userId, me.db);
  if (!data.profile.ready) return;
  const [job, prefs] = await Promise.all([pending(me), preferences(me)]);
  if (job) return;
  const { journal, written_only } = prefs;
  const [days, goals] = await Promise.all([
    journal ? readDays(me, { limit: 1 }) : [],
    visibleGoals(me, data, prefs),
  ]);
  return {
    days,
    goals: goals.filter((goal) => goal.active),
    preferences: { journal, written_only },
  };
}

export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Redirects, rights and identity still gate the whole layout. The optional
  // day can stream after the verified header without extending that gate.
  const student = bootstrap();
  const home = (await headers()).has("x-student-return")
    ? undefined
    : homeJournal().catch(() => undefined);
  const initial = await student;
  return (
    <StudentProvider
      key={initial.userId}
      initial={initial}
      initialHome={home}
      analyticsEnabled={
        process.env.VERCEL_ENV === "production" &&
        process.env.PILOT_ANALYTICS !== "false"
      }
    >
      {children}
    </StudentProvider>
  );
}
