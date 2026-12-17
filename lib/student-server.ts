import { authorizedVoice } from "./vocal/policy";
import { readJson } from "./ai/request";
import { admin, identity, renderProfile, sameOrigin } from "./server";
import { studentAccess, permissions } from "./access";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { internalPath, privateHeaders } from "@/app/auth/config";
import { type Data } from "./model";
import { z } from "zod";
export const reply = (value: unknown, status = 200) =>
  Response.json(value, { status, headers: privateHeaders });
export async function post<T extends z.ZodType>(
  req: Request,
  schema: T,
  max = 16384,
  options?: { reportAuthOutage: boolean },
) {
  if (!sameOrigin(req)) return null;
  const me = await identity(options?.reportAuthOutage);
  if (!me || req.headers.get("x-student") !== me.userId) return null;
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > max
  )
    return null;
  const parsed = schema.safeParse(await readJson(req, max).catch(() => null));
  return parsed.success ? { ...me, body: parsed.data } : null;
}
export async function record(
  userId: string,
  data: Data,
  event: "onboarding" | "debrief" | "recommended" | "preparation",
  ref: string,
) {
  if (!data.profile.analytics || process.env.PILOT_ANALYTICS === "false")
    return;
  const { error } = await admin()
    .from("product_events")
    .upsert({ user_id: userId, event, ref }, { ignoreDuplicates: true });
  if (error) console.error("METRIC_WRITE", error.code);
}
// Le layout et les pages d’entraînement peuvent être rendus en parallèle.
// Les deux doivent conserver la même destination en cas de reconnexion.
export async function requireStudent() {
  const me = await identity();
  if (!me) {
    const target = internalPath((await headers()).get("x-student-return"));
    redirect(
      target.startsWith("/app/")
        ? "/connexion?next=" + encodeURIComponent(target)
        : "/connexion",
    );
  }
  return me;
}

export async function bootstrap(welcome = false) {
  const me = await requireStudent();
  const { userId, db, email } = me;
  // Observe both speculative reads immediately. A failure must neither
  // override the profile redirect nor leave an unhandled rejection.
  const profile = renderProfile(userId, db);
  const rest = Promise.allSettled([
    studentAccess(me),
    // Only exerciseFor needs the last attempt. History pages the rest.
    db
      .from("exercise_attempts")
      .select("id,exercise_id,version,choice,correct,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1),
  ]);
  const { data, revision } = await profile;
  if (data.profile.ready === welcome) {
    if (welcome) redirect("/app");
    const target = internalPath((await headers()).get("x-student-return"));
    redirect(
      target === "/app/paco" ? "/bienvenue?next=%2Fapp%2Fpaco" : "/bienvenue",
    );
  }
  const [access, history] = await rest;
  if (access.status === "rejected") throw access.reason;
  const { plan, billing } = access.value;
  const rights = permissions(plan);
  if (history.status === "rejected" || history.value.error)
    throw Error("ATTEMPTS_READ");
  const attempts = history.value.data;
  let interactive = process.env.SUPABASE_ENV === "production" && rights.exam;
  let previewFiles: string[] | undefined;
  if (
    (process.env.PACO_RECAP_LOCAL_DIR || process.env.PACO_APP_DIR) &&
    process.env.SUPABASE_ENV === "local" &&
    !process.env.VERCEL
  ) {
    const { authorize } = await import("./studio/admin");
    const reviewer = await authorize(undefined, true).catch(() => null);
    if (reviewer?.userId === userId) {
      interactive = !!process.env.PACO_APP_DIR;
      const { recapIndex } = await import("./library/recap-preview");
      previewFiles = (await recapIndex().catch(() => [])).map((x) => x.file);
    }
  }
  return {
    userId,
    email,
    data,
    revision,
    plan,
    voiceEnabled: authorizedVoice(userId),
    attempts,
    rights,
    billing,
    ...(interactive ? { interactive: true } : {}),
    ...(previewFiles?.length && { previewFiles }),
  };
}
