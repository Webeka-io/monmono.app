import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies, headers } from "next/headers";
import { localPerf, perfHeader, timedFetch } from "./perf-server";
import { authConfig } from "@/app/auth/config";
import { dataSchema, emptyData, type Data } from "@/lib/model";
import type { Database } from "@/lib/database.types";

export { sameOrigin } from "@/app/auth/config";

export function configured() {
  return !!authConfig();
}

function requiredConfig() {
  const config = authConfig();
  if (!config) throw new Error("AUTH_CONFIG");
  return config;
}

export function origin(): string {
  return requiredConfig().APP_URL;
}

const noCache: typeof fetch = async (input, init) => {
  const options = { ...init, cache: "no-store" as const };
  // Only for already dynamic no-store requests. CLI jobs have no HTTP context.
  if (localPerf()) {
    const id = await headers()
      .then((h) => h.get(perfHeader))
      .catch(() => null);
    if (id && /^[a-f0-9-]{36}$/.test(id))
      return timedFetch(id, fetch)(input, options);
  }
  return fetch(input, options);
};
const isolated = {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
    detectSessionInUrl: false,
  },
  global: { fetch: noCache },
};

// Explicitly privileged client. Never use session cookies or data from the
// request as the target account without first verifying it via identity().
export function admin(): SupabaseClient<Database> {
  const config = requiredConfig();
  return createClient<Database>(
    config.NEXT_PUBLIC_SUPABASE_URL,
    config.SUPABASE_SECRET_KEY,
    isolated,
  );
}

export async function sessionClient(writable = false) {
  const config = requiredConfig();
  const jar = await cookies();
  return createServerClient<Database>(
    config.NEXT_PUBLIC_SUPABASE_URL,
    config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      global: { fetch: noCache },
      cookieOptions: {
        secure: config.SUPABASE_ENV !== "local",
        httpOnly: true,
        sameSite: "lax",
        path: "/",
      },
      cookies: {
        getAll: () => jar.getAll(),
        setAll(changes) {
          // The proxy refreshes sessions before a read-only Server Component runs.
          if (writable)
            for (const { name, value, options } of changes)
              jar.set(name, value, options);
        },
      },
    },
  );
}

// React only memoizes within a Server Component render. The page and its
// layout share a verified session. Handlers still verify on every request.
export const identity = cache(async function identity(reportOutage = false) {
  if (!configured()) return null;
  const db = await sessionClient();
  const {
    data: { user },
    error,
  } = await db.auth.getUser();
  // A background status check must not mistake an Auth outage for logout.
  if (
    reportOutage &&
    error &&
    (!error.status || error.status >= 500 || error.status === 429)
  )
    throw Error("AUTH_UNAVAILABLE");
  if (error || !user?.email || !user.email_confirmed_at) return null;
  return {
    userId: user.id,
    db,
    email: user.email,
    trialUser: {
      email: user.email,
      email_confirmed_at: user.email_confirmed_at,
      created_at: user.created_at,
      is_anonymous: user.is_anonymous,
    },
  };
});

export type VerifiedAccount = NonNullable<Awaited<ReturnType<typeof identity>>>;

export async function readData(
  userId: string,
  db: SupabaseClient<Database>,
): Promise<{ data: Data; revision: number }> {
  const { data, error } = await db
    .from("profiles")
    .select("data,revision")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw new Error("PROFILE_READ");
  if (!data) return { data: emptyData(), revision: 0 };
  const result = dataSchema.safeParse(data.data);
  if (!result.success) throw new Error("PROFILE_FORMAT");
  return { data: result.data, revision: data.revision };
}

// Only readers in the same RSC tree use this. Consent and revision checks
// around writes/streaming intentionally keep calling readData directly.
export const renderProfile = cache(readData);

// Never mutate the browser session while checking the password before deletion.
export async function reauthenticate(
  email: string,
  password: string,
  userId?: string,
): Promise<boolean> {
  const config = requiredConfig();
  const db = createClient<Database>(
    config.NEXT_PUBLIC_SUPABASE_URL,
    config.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    isolated,
  );
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error || !data.session) return false;
  const matched =
    data.user.email === email && (!userId || data.user.id === userId);
  await db.auth.signOut({ scope: "local" });
  return matched;
}
