import { z } from "zod";
import { exercises } from "../../lib/catalog";
import { journalPath } from "../../lib/journal/paths";
import { objectives } from "../../lib/v2/objectives";
import { catalogueUrl, selection } from "../app/videos/selection";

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

const day = z.iso.date();

function progressionReturn(next: string) {
  const match =
    /^\/app\/(progression(?:\/route)?|suivi)(?:\?([a-z0-9=&-]+))?(#suivi)?$/.exec(
      next,
    );
  if (!match) return "/app";
  const [, page, query = "", anchor] = match;
  const params = new URLSearchParams(query);
  if (params.toString() !== query || params.getAll("date").length > 1)
    return "/app";
  const date = params.get("date") ?? undefined;
  if (date !== undefined && !day.safeParse(date).success) return "/app";
  params.delete("date");
  params.sort();
  const view = params.toString();
  if (page === "suivi" && !view && !anchor) return journalPath(date, true);
  if (page === "progression/route" && !view && !anchor)
    return journalPath(date);
  if (page !== "progression") return "/app";
  if (view === "section=suivi&tab=progression") return journalPath(date, true);
  if (anchor) return "/app";
  if (
    view === "vue=conduite" ||
    view === "vue=defis" ||
    view === "tab=progression"
  )
    return journalPath(date);
  if (!view || (view === "tab=objectifs" && !date)) return next;
  return "/app";
}

function videoReturn(next: string) {
  const query = next.slice("/app/videos?".length);
  const params = new URLSearchParams(query);
  if (!query || params.toString() !== query) return "/app";
  const version = params.get("video");
  if (version !== null)
    return params.size === 1 && z.uuid().safeParse(version).success
      ? next
      : "/app";
  const id = params.get("id");
  if (id !== null && !/^paco-app-\d{2,4}$/.test(id)) return "/app";
  const filters = selection(params);
  // selection ignores unknown, duplicated or invalid filters. Reject those returns.
  if (params.size !== Object.keys(filters).length + (id ? 1 : 0)) return "/app";
  return catalogueUrl(filters, id ?? undefined);
}

function trainingReturn(next: string) {
  const target = next.slice("/app/entrainement/".length);
  if (
    exercises.some((x) => x.id === target && x.status === "published") ||
    /^(?:erreurs|examen|programme)$/.test(target) ||
    /^manoeuvres(?:\?fiche=(?:freinage|recul-droit|recul-courbe|creneau|epi|bataille|demi-tour)(?:&scene=[123])?)?$/.test(
      target,
    ) ||
    /^oral(?:\?(?:mode=erreurs|notion=(?:ps|vi|ve)-\d{2}|serie=\d{2}))?$/.test(
      target,
    ) ||
    (target.startsWith("oral?id=") &&
      z.uuid().safeParse(target.slice("oral?id=".length)).success)
  )
    return next;
  const programme =
    /^programme\/(C[1-4]\.[1-9])(?:\?exercice=(mm-c[1-4]-[1-9]-s[12]))?$/.exec(
      target,
    );
  if (!programme) return "/app";
  const [, id, exercise] = programme;
  if (!objectives.some((item) => item.id === id)) return "/app";
  if (
    exercise &&
    !exercise.startsWith("mm-" + id.toLowerCase().replace(".", "-") + "-s")
  )
    return "/app";
  return next;
}

export function internalPath(next: unknown) {
  if (typeof next !== "string" || next.length > 256) return "/app";
  if (next.startsWith("/app/progression") || next.startsWith("/app/suivi"))
    return progressionReturn(next);
  if (next === "/app/preparation" || next === "/app/paco#preparation")
    return "/app/paco?intent=preparer";
  if (next.startsWith("/app/videos?")) return videoReturn(next);
  if (next.startsWith("/app/entrainement/")) return trainingReturn(next);
  if (next.startsWith("/app/debrief?objectif="))
    return objectives.some(
      (item) => next === "/app/debrief?objectif=" + item.id,
    )
      ? next
      : "/app";
  const target = next.match(
    /^\/app\/paco\?intent=(?:preparer|bilan)&goalId=(.+)$/,
  );
  if (target && z.uuid().safeParse(target[1]).success) return next;
  if (next.startsWith("/app/paco?intent=revoir&date="))
    return day.safeParse(next.slice("/app/paco?intent=revoir&date=".length))
      .success
      ? next
      : "/app";
  if (
    /^\/app\/rappel\/[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(
      next,
    ) ||
    /^\/admin\/studio-paco(?:\?(?:semaine=\d{4}-\d{2}-\d{2}|videotheque=eleves|vocal=budget|make=connexion))?$/.test(
      next,
    ) ||
    /^\/app\/paco\?intent=(?:preparer|raconter|commencer)$/.test(next) ||
    /^\/app\/(?:debrief|paco|parametres|entrainement|videos)$/.test(next) ||
    next === "/bienvenue" ||
    next === "/app/preparation?fiche=1" ||
    next === "/premium" ||
    next === "/premium?billing=returned" ||
    next === "/app/parametres#mon-abonnement"
  )
    return next;
  return "/app";
}

export const privateHeaders = {
  "Cache-Control": "private, no-cache, no-store, max-age=0, must-revalidate",
  Pragma: "no-cache",
  Expires: "0",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};
