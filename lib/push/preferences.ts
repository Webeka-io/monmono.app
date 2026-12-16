import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { admin } from "@/lib/server";
import type { Json } from "../database.types";
import type { PushStatus } from "./types";

export async function installation() {
  const jar = await cookies();
  const secure = process.env.SUPABASE_ENV !== "local";
  const name = secure ? "__Host-mm-push" : "mm-push";
  const known = jar.get(name)?.value;
  const value =
    known && /^[a-zA-Z0-9_-]{43}$/.test(known)
      ? known
      : randomBytes(32).toString("base64url");
  const options = {
    secure,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
  };
  return {
    id: createHash("sha256").update(value).digest("hex"),
    known: value === known,
    keep: () => jar.set(name, value, { ...options, maxAge: 365 * 86400 }),
    clear: () => jar.set(name, "", { ...options, maxAge: 0 }),
  };
}

export async function preferences(
  user: string,
  action: string,
  input: Json = {},
) {
  const { data, error } = await admin()
    .rpc("push_preferences", { p_user: user, p_action: action, p_input: input })
    .abortSignal(AbortSignal.timeout(2500));
  if (error) throw new Error("PUSH_PREFERENCES");
  return data;
}

export async function activity(user: string, lesson?: string) {
  // Failure must never roll back an already validated lesson or exercise.
  await preferences(user, "activity", { lesson }).catch(() => {});
}

export async function offerReminders(user: string, correct: boolean) {
  if (!correct) return false;
  return (await preferences(user, "offer").catch(() => false)) === true;
}

// A transient database failure must neither block authentication nor destroy
// the only server-side handle that lets us retry a withdrawal.
export async function reconcileInstallation(user?: string) {
  const device = await installation();
  if (!device.known) return;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const db = admin();
      const request = user
        ? db.rpc("push_account", { p_device: device.id, p_user: user })
        : db.rpc("push_detach", { p_device: device.id });
      const { data, error } = await request.abortSignal(
        AbortSignal.timeout(1200),
      );
      if (error) continue;
      if (data !== true) device.clear();
      return;
    } catch {
      // The next successful login, logout or browser reconciliation can retry.
    }
  }
}

export function detachInstallation() {
  return reconcileInstallation();
}

export async function exportPreferences(user: string) {
  const status = (await preferences(user, "export")) as unknown as PushStatus;
  return {
    settings: status.settings,
    enabled: !!status.primary,
    chosenAt: status.chosenAt,
    deferUntil: status.deferUntil,
    denied: status.denied,
  };
}
