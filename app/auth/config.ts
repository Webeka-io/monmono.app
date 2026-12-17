import { z } from "zod";

const httpOrigin = z
  .url({ protocol: /^https?$/ })
  .refine((value) => {
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return value === url.origin || value === url.origin + "/";
  })
  .transform((value) => new URL(value).origin);

const serverConfig = z.object({
  APP_URL: httpOrigin,
  NEXT_PUBLIC_SUPABASE_URL: httpOrigin,
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().trim().min(1),
  SUPABASE_SECRET_KEY: z.string().trim().min(1),
  SUPABASE_ENV: z.enum(["local", "preview", "production"]),
  SUPABASE_PREVIEW_PROJECT_REF: z
    .string()
    .regex(/^[a-z0-9]+$/)
    .optional()
    .or(z.literal("")),
  VERCEL_ENV: z.enum(["development", "preview", "production"]).optional(),
});

function localUrl(url: URL) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
}

// A deployment can only run with explicitly scoped credentials. Previews also
// need the project reference of the designated, isolated Supabase project.
export function parseConfig(env: Record<string, string | undefined>) {
  const generated =
    env.VERCEL_ENV === "preview" &&
    env.SUPABASE_ENV === "preview" &&
    env.VERCEL === "1" &&
    /^monmono(?:app)?-[a-z0-9]{9}-webeka\.vercel\.app$/.test(
      env.VERCEL_URL ?? "",
    );
  const parsed = serverConfig.safeParse(
    !env.APP_URL && generated
      ? { ...env, APP_URL: "https://" + env.VERCEL_URL }
      : env,
  );
  if (!parsed.success) return null;
  const config = parsed.data;
  const target = config.SUPABASE_ENV;
  const app = new URL(config.APP_URL);
  const api = new URL(config.NEXT_PUBLIC_SUPABASE_URL);

  if (
    config.VERCEL_ENV &&
    config.VERCEL_ENV !== "development" &&
    config.VERCEL_ENV !== target
  )
    return null;
  if (target === "local") {
    if (!localUrl(app) || !localUrl(api)) return null;
  } else {
    if (
      app.protocol !== "https:" ||
      api.protocol !== "https:" ||
      localUrl(app) ||
      localUrl(api)
    )
      return null;
    if (
      target === "preview" &&
      (["monmono.app", "www.monmono.app", "monmonoapp.vercel.app"].includes(
        app.hostname,
      ) ||
        !config.SUPABASE_PREVIEW_PROJECT_REF ||
        api.host !== config.SUPABASE_PREVIEW_PROJECT_REF + ".supabase.co")
    )
      return null;
  }
  return config;
}

export function authConfig() {
  return parseConfig(process.env);
}

// Read-only editorial access is separate from billing and Studio roles.
export function reviewerIds(config = authConfig()) {
  if (!(
    (config?.SUPABASE_ENV === "local" && !process.env.VERCEL) ||
    (config?.SUPABASE_ENV === "preview" && process.env.VERCEL_ENV === "preview")
  ))
    return [];
  return (process.env.PACO_REVIEWER_IDS ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter((x) => z.uuid().safeParse(x).success);
}

export function trustedOrigin(candidate: string | null, env = authConfig()) {
  if (!env || !candidate) return false;
  if (candidate === env.APP_URL) return true;
  if (env.SUPABASE_ENV !== "local") return false;
  const app = new URL(env.APP_URL);
  return ["localhost", "127.0.0.1"].some((host) => {
    app.hostname = host;
    return app.origin === candidate;
  });
}

export function sameOrigin(request: Request) {
  const candidate = request.headers.get("origin");
  return (
    trustedOrigin(candidate) &&
    request.headers.get("sec-fetch-site") !== "cross-site"
  );
}

export function internalPath(next: unknown) {
  if (
    next === "/app/progression/route" ||
    next === "/app/progression?vue=conduite" ||
    next === "/app/progression?vue=defis"
  )
    return "/app/progression?tab=progression";
  if (typeof next !== "string") return "/app";
  const dated = next.match(
    /^\/app\/progression\?vue=(?:conduite|defis)&date=(\d{4}-\d{2}-\d{2})$/,
  );
  if (dated && z.iso.date().safeParse(dated[1]).success)
    return "/app/progression?date=" + dated[1];
  const target = next.match(
    /^\/app\/paco\?intent=(?:preparer|bilan)&goalId=(.+)$/,
  );
  if (target && z.uuid().safeParse(target[1]).success) return next;
  if (
    /^\/app\/rappel\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      next,
    )
  )
    return next;
  if (
    /^\/admin\/studio-paco(?:\?(?:semaine=\d{4}-\d{2}-\d{2}|videotheque=eleves|vocal=budget|make=connexion))?$/.test(
      next,
    ) ||
    /^\/app\/paco\?intent=(?:preparer|raconter|commencer|revoir&date=\d{4}-\d{2}-\d{2})$/.test(
      next,
    ) ||
    /^\/app\/progression\?tab=(?:objectifs|progression)$/.test(next) ||
    /^\/app\/progression\?(?:tab=progression&)?date=\d{4}-\d{2}-\d{2}$/.test(
      next,
    ) ||
    /^\/app\/videos(?:\?id=[A-Za-z0-9_-]{1,80})?$/.test(next) ||
    (next.startsWith("/app/videos?video=") &&
      z.uuid().safeParse(next.slice("/app/videos?video=".length)).success) ||
    next === "/app/paco#preparation" ||
    next === "/app/preparation?fiche=1" ||
    next === "/premium" ||
    next === "/premium?billing=returned" ||
    next === "/app/parametres#mon-abonnement"
  )
    return next;
  return /^\/(?:bienvenue|app(?:\/(?:debrief|paco|preparation|progression|suivi|parametres|entrainement(?:\/(?:[a-zA-Z0-9_-]+|programme\/C[1-4]\.[1-9]))?))?)$/.test(
    next,
  )
    ? next
    : "/app";
}

export const privateHeaders = {
  "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};
