import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { authConfig } from "./config";

const name = "mm-recovery";
const maxAge = 600;

function signature(id: string, expires: number, key: string) {
  return createHmac("sha256", key)
    .update(`reset:${id}:${expires}`)
    .digest("hex");
}

export async function beginRecovery(id: string) {
  const settings = authConfig();
  if (!settings) return;
  const expires = Date.now() + maxAge * 1000;
  const token = signature(id, expires, settings.SUPABASE_SECRET_KEY);
  (await cookies()).set(name, `${expires}.${token}`, {
    maxAge,
    httpOnly: true,
    secure: settings.SUPABASE_ENV !== "local",
    sameSite: "lax",
    path: "/",
  });
}

export async function mayRecover(id: string) {
  const settings = authConfig();
  const token = (await cookies()).get(name)?.value;
  if (!token || !settings || !/^\d{13}\.[a-f0-9]{64}$/.test(token))
    return false;
  const [stamp, digest] = token.split(".");
  const expires = Number(stamp);
  const expected = signature(id, expires, settings.SUPABASE_SECRET_KEY);
  return (
    expires > Date.now() &&
    timingSafeEqual(Buffer.from(digest), Buffer.from(expected))
  );
}

export async function endRecovery() {
  (await cookies()).delete(name);
}
