"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "./database.types";

// Public reads only. Keep the student's session in the server's HttpOnly cookies.
export function publicClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  return createBrowserClient<Database>(url, key, {
    cookieOptions: { name: "monmono-public" },
    auth: { autoRefreshToken: false, detectSessionInUrl: false },
  });
}
