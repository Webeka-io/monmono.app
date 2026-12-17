import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  authConfig,
  privateHeaders,
  reviewerIds,
  internalPath,
} from "./app/auth/config";
import type { Database } from "./lib/database.types";
import { localPerf, perfHeader, timedFetch } from "./lib/perf-server";

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/studio-paco/make/")) {
    const response = NextResponse.next();
    for (const [k, v] of Object.entries(privateHeaders))
      response.headers.set(k, v);
    return response;
  }
  const trace = localPerf() ? crypto.randomUUID() : null;
  if (trace) request.headers.set(perfHeader, trace);
  let subject: string | undefined;
  request.headers.delete("x-student-return");
  if (request.nextUrl.pathname.startsWith("/app/")) {
    // Replace any inbound value. This hint can only name a whitelisted student path.
    const { pathname, search } = request.nextUrl;
    const target = internalPath(pathname + search);
    request.headers.set(
      "x-student-return",
      target === "/app" ? internalPath(pathname) : target,
    );
  }
  let response = NextResponse.next({ request });
  const settings = authConfig();
  if (
    settings &&
    request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))
  ) {
    const db = createServerClient<Database>(
      settings.NEXT_PUBLIC_SUPABASE_URL,
      settings.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      {
        ...(trace && { global: { fetch: timedFetch(trace, fetch, true) } }),
        cookieOptions: {
          httpOnly: true,
          sameSite: "lax",
          secure: settings.SUPABASE_ENV !== "local",
          path: "/",
        },
        cookies: {
          getAll: () => request.cookies.getAll(),
          setAll(changes, headers) {
            for (const { name, value } of changes)
              request.cookies.set(name, value);
            response = NextResponse.next({ request });
            for (const { name, value, options } of changes)
              response.cookies.set(name, value, options);
            for (const [key, value] of Object.entries(headers))
              response.headers.set(key, value);
          },
        },
      },
    );
    // Refresh only. Protected data access still verifies the account via getUser.
    const { data } = await db.auth.getClaims();
    subject = data?.claims.sub;
  }
  if (
    request.nextUrl.pathname === "/relecture" &&
    (!subject || !reviewerIds(settings).includes(subject))
  ) {
    return new NextResponse(null, { status: 404, headers: privateHeaders });
  }
  if (request.nextUrl.pathname === "/app/parametres" && !subject) {
    const login = new URL("/connexion", request.url);
    login.searchParams.set("next", "/app/parametres#mon-abonnement");
    return NextResponse.redirect(login, {
      status: 303,
      headers: privateHeaders,
    });
  }
  for (const [key, value] of Object.entries(privateHeaders)) {
    if (
      !(
        request.nextUrl.pathname === "/" ||
        (request.nextUrl.pathname === "/premium" &&
          !request.nextUrl.searchParams.has("billing"))
      ) ||
      key !== "X-Robots-Tag"
    )
      response.headers.set(key, value);
  }
  // A no-referrer document sends an opaque Origin on native form POSTs.
  // Student forms need an explicit same-site origin for CSRF checks.
  if (
    !request.nextUrl.pathname.startsWith("/api/") &&
    request.nextUrl.pathname !== "/auth/callback"
  ) {
    response.headers.set("Referrer-Policy", "same-origin");
  }
  if (trace) response.headers.set(perfHeader, trace);
  return response;
}

export const config = {
  matcher: [
    "/",
    "/auth/:path*",
    "/premium",
    "/connexion",
    "/inscription",
    "/app/:path*",
    "/admin/:path*",
    "/bienvenue",
    "/relecture",
    "/api/:path*",
  ],
};
