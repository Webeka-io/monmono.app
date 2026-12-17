import { randomUUID } from "node:crypto";
import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { emptyData } from "../lib/model";
import type { Database } from "../lib/database.types";

export const localOrigin =
  "http://127.0.0.1:" +
  (process.env.MM_LOCAL_PORT === "3011" ? "3011" : "3000");
const localAPI = "http://127.0.0.1:54321";
const mailpit = "http://127.0.0.1:54324/api/v1";

export function admin() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (
    process.env.SUPABASE_ENV !== "local" ||
    process.env.NEXT_PUBLIC_SUPABASE_URL !== localAPI ||
    !key
  ) {
    throw new Error("Les tests navigateur nécessitent Supabase local.");
  }
  return createClient<Database>(localAPI, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// Check learning permissions and reply quotas independently.
// The old trial used Premium permissions and free voice credits at once.
export async function expectStudentPlan(
  page: Page,
  origin: string,
  userId: string,
  plan: "free" | "premium",
) {
  const headers = { origin, "x-student": userId };
  const premium = plan === "premium";
  const status = await page.request.post(origin + "/api/billing/status", {
    headers,
    data: { local: true },
  });
  expect(status.status()).toBe(200);
  const access = await status.json();
  expect(access).toMatchObject({
    plan,
    billing: { active: premium, pilot: false },
    rights: { fullHistory: premium, personalized: premium, exam: premium },
  });
  expect(access.billing).not.toHaveProperty("trialUntil");
  const quotas = await page.request.get(origin + "/api/quotas", {
    headers: { ...headers, "x-paco-replies": "1" },
  });
  expect(quotas.status()).toBe(200);
  expect(await quotas.json()).toMatchObject({
    plan,
    replies: {
      tier: plan,
      count: 0,
      characters: 0,
      countLimit: premium ? 200 : 5,
      characterLimit: premium ? 30000 : 1000,
      start: premium ? expect.any(String) : null,
      end: premium ? expect.any(String) : null,
    },
  });
}

export async function mailLink(email: string, type: "signup" | "recovery") {
  let link: URL | undefined;
  await expect
    .poll(
      async () => {
        const response = await fetch(
          mailpit + "/search?query=" + encodeURIComponent("to:" + email),
        );
        const { messages } = (await response.json()) as {
          messages: { ID: string }[];
        };
        for (const { ID } of messages) {
          const message = await fetch(mailpit + "/message/" + ID);
          const { HTML } = (await message.json()) as { HTML: string };
          for (const match of HTML.matchAll(/href="([^"]+)"/g)) {
            const url = new URL(match[1].replaceAll("&amp;", "&"));
            if (
              url.origin === localAPI &&
              url.searchParams.get("type") === type
            ) {
              link = url;
              return true;
            }
          }
        }
        return false;
      },
      { timeout: 15_000, message: "Lien de confirmation Mailpit absent" },
    )
    .toBe(true);
  if (!link) throw new Error("Pas de lien");
  return link.href;
}

export async function signup(
  page: Page,
  pilot = true,
  entry: "direct" | "paco" = "direct",
) {
  const db = admin();
  const email = "test-" + randomUUID() + "@example.test";
  const password = "Local-" + randomUUID();
  if (entry === "direct")
    await page.goto("/inscription", { waitUntil: "networkidle" });
  else await expect(page).toHaveURL(/\/inscription\?next=%2Fapp%2Fpaco$/);
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByText("Vérifie tes e-mails")).toBeVisible();

  let userId: string | undefined;
  for (let index = 1; !userId; index++) {
    const { data, error } = await db.auth.admin.listUsers({
      page: index,
      perPage: 100,
    });
    if (error) throw new Error("Accès admin local indisponible.");
    userId = data.users.find((user) => user.email === email)?.id;
    if (!data.nextPage) break;
  }
  if (!userId) throw new Error("Compte de test introuvable.");
  try {
    if (pilot) {
      const { error } = await db
        .from("entitlements")
        .upsert({ user_id: userId, pilot: true });
      if (error) throw new Error("Échec du mode pilote local.");
    }
    await page.goto(await mailLink(email, "signup"));
    await expect(page).toHaveURL(
      entry === "paco" ? /\/bienvenue\?next=%2Fapp%2Fpaco$/ : /\/bienvenue$/,
    );
    await expect(
      page.getByRole("button", { name: "Accéder à mon espace" }),
    ).toBeEnabled();
    return { email, password, userId };
  } catch (error) {
    await db.auth.admin.deleteUser(userId);
    throw error;
  }
}

export async function withStudent(
  page: Page,
  run: (
    userId: string,
    login: { email: string; password: string },
  ) => Promise<void>,
  pilot = true,
) {
  const origin = localOrigin;
  const db = admin();
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  const account = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (account.error) throw account.error;
  const user_id = account.data.user.id;
  try {
    const data = emptyData();
    Object.assign(data.profile, {
      name: "Camille",
      stage: "learning",
      ready: true,
      ai: true,
      gearbox: "manual",
    });
    expect(
      (await db.from("profiles").insert({ user_id, data })).error,
    ).toBeNull();
    expect(
      (await db.from("entitlements").upsert({ user_id, pilot })).error,
    ).toBeNull();
    const res = await page.request.post("/auth/session", {
      headers: { origin },
      data: { mode: "login", email, password, next: "/app" },
    });
    expect(res.ok()).toBe(true);
    await run(user_id, { email, password });
  } finally {
    await db.auth.admin.deleteUser(user_id);
  }
}
