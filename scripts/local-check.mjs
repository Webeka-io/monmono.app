import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { setTimeout } from "node:timers/promises";
import assert from "node:assert/strict";
import { createClient } from "@supabase/supabase-js";

const url = "http://127.0.0.1:54321";
const mail = "http://127.0.0.1:54324/api/v1/";
const callback = "http://127.0.0.1:3000/auth/callback";
if (
  process.env.VERCEL ||
  process.env.SUPABASE_ENV !== "local" ||
  process.env.NEXT_PUBLIC_SUPABASE_URL !== url
) {
  throw new Error("Ce contrôle nécessite une instance Supabase locale.");
}

const options = {
  auth: { autoRefreshToken: false, persistSession: false, flowType: "pkce" },
};
const client = createClient(
  url,
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  options,
);
const admin = createClient(url, process.env.SUPABASE_SECRET_KEY, options);
const email = "smoke-" + randomUUID() + "@example.com";
const password = randomUUID();
const target = callback + "?next=%2Fbienvenue";

function check(res, label) {
  if (res.error)
    throw new Error([label, res.error.code, res.error.status].join(" "));
  return res.data;
}

async function confirmation() {
  for (let i = 0; i < 30; i++) {
    await setTimeout(300);
    const { messages } = await fetch(
      mail + "search?query=to:" + encodeURIComponent(email),
    ).then((r) => r.json());
    if (!messages?.length) continue;
    const response = await fetch(mail + "message/" + messages[0].ID);
    const { HTML } = await response.json();
    const result = /href="([^"]+)"/.exec(HTML)?.[1]?.replaceAll("&amp;", "&");
    if (!result?.startsWith(url + "/auth/v1/verify"))
      throw new Error("Lien de vérification absent.");
    return result;
  }
  throw new Error("Message absent dans Mailpit.");
}

let userId;
try {
  assert.equal((await fetch(url + "/auth/v1/health")).status, 200);
  const signup = check(
    await client.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: target },
    }),
    "signup",
  );
  userId = signup.user.id;
  assert.ok(!signup.session);
  const link = await confirmation();
  const res = await fetch(link, { redirect: "manual" });
  const location = new URL(res.headers.get("location"));
  assert.ok(location.origin + location.pathname === callback);
  assert.equal(location.searchParams.get("next"), "/bienvenue");
  assert.ok(location.searchParams.has("code"));
  const session = check(
    await client.auth.exchangeCodeForSession(location.searchParams.get("code")),
    "exchangeCode",
  );
  assert.ok(session.user.id === userId);
  assert.ok(session.user.email_confirmed_at);
  console.info(
    "Inscription, réception dans Mailpit, confirmation et échange PKCE réussis.",
  );
  check(await client.auth.signOut(), "signOut");
  check(
    await client.auth.signInWithPassword({ email, password }),
    "password sign-in",
  );
  console.info("Reconnexion avec le mot de passe réussie.");
  for (const action of ["grant", "revoke"]) {
    execFileSync(
      process.execPath,
      ["scripts/local-pilot.mjs", action, userId],
      { stdio: "inherit" },
    );
    const row = check(
      await client.from("entitlements").select("pilot").single(),
      "fetch pilot",
    );
    assert.equal(row.pilot, action === "grant");
  }
} finally {
  if (userId) check(await admin.auth.admin.deleteUser(userId), "deleteUser");
}
