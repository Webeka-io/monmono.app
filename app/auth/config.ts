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
  const parsed = serverConfig.safeParse(env);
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
      (!config.SUPABASE_PREVIEW_PROJECT_REF ||
        api.host !== config.SUPABASE_PREVIEW_PROJECT_REF + ".supabase.co")
    )
      return null;
  }
  return config;
}

export function authConfig() {
  return parseConfig(process.env);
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
  if (next === "/admin/studio-paco") return next;
  if (
    typeof next === "string" &&
    (/^\/app\/paco\?intent=(?:preparer|raconter|commencer|revoir&date=\d{4}-\d{2}-\d{2})$/.test(
      next,
    ) ||
      /^\/app\/progression\?date=\d{4}-\d{2}-\d{2}$/.test(next) ||
      /^\/app\/rappel\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(
        next,
      ) ||
      /^\/app\/videos(?:\?id=[A-Za-z0-9_-]{1,80})?$/.test(next) ||
      /^\/app\/entrainement\/programme\/C[1-4]\.\d$/.test(next) ||
      next === "/app/progression/route" ||
      next === "/app/parametres#mon-abonnement" ||
      next === "/app/paco#preparation")
  )
    return next;
  return typeof next === "string" &&
    /^\/(?:bienvenue|app(?:\/(?:debrief|paco|preparation|progression|suivi|parametres|entrainement(?:\/[a-zA-Z0-9_-]+)?))?)$/.test(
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
