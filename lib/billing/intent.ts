import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { cookies } from "next/headers";
import { authConfig } from "@/app/auth/config";
import { z } from "zod";
import { contexts, type PremiumContext } from "./offer";
import { codes } from "./catalogue";

const cookie = "mm-premium";
const age = 3600;
const intent = z.strictObject({
  context: z.enum(
    Object.keys(contexts) as [PremiumContext, ...PremiumContext[]],
  ),
  video: z.uuid().optional(),
  offer: z.enum(codes).optional(),
});
export type Intent = z.infer<typeof intent>;
const saved = intent.extend({ expires: z.int().positive() });
function derive(secret: string, user: string) {
  return createHmac("sha256", secret)
    .update("premium.intent.v1:" + user)
    .digest();
}
// Opaque cookie scoped to this project + account. No email, profile, text,
// arbitrary destination or payment reference is accepted.
export function seal(
  value: Intent,
  user: string,
  key: string,
  now = Date.now(),
) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derive(key, user), iv);
  const payload = JSON.stringify({
    ...intent.parse(value),
    expires: now + age * 1000,
  });
  return Buffer.concat([
    iv,
    cipher.update(payload),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString("base64url");
}
export function unseal(
  blob: string,
  user: string,
  key: string,
  now = Date.now(),
): Intent | null {
  try {
    if (!/^[a-zA-Z0-9_-]{40,480}$/.test(blob)) return null;
    const raw = Buffer.from(blob, "base64url");
    const cipher = createDecipheriv(
      "aes-256-gcm",
      derive(key, user),
      raw.subarray(0, 12),
    );
    cipher.setAuthTag(raw.subarray(-16));
    const payload = JSON.parse(
      Buffer.concat([
        cipher.update(raw.subarray(12, -16)),
        cipher.final(),
      ]).toString(),
    );
    const { expires, ...value } = saved.parse(payload);
    return expires > now && expires <= now + age * 1000 ? value : null;
  } catch {
    return null;
  }
}
export async function saveIntent(value: Intent, user: string | null) {
  const cfg = authConfig();
  if (!cfg) throw Error("AUTH_CONFIG");
  (await cookies()).set(
    cookie,
    seal(value, user ?? "guest", cfg.SUPABASE_SECRET_KEY),
    {
      maxAge: age,
      httpOnly: true,
      secure: cfg.SUPABASE_ENV !== "local",
      sameSite: "lax",
      path: "/",
    },
  );
}
export async function bindGuestIntent(user: string, next: string) {
  if (next !== "/premium") return;
  const cfg = authConfig(),
    value = (await cookies()).get(cookie)?.value;
  if (!cfg || !value) return;
  const guest = unseal(value, "guest", cfg.SUPABASE_SECRET_KEY);
  if (guest?.context === "home")
    await saveIntent({ context: "home", offer: guest.offer }, user);
}
export async function currentIntent(user: string | null): Promise<Intent> {
  const cfg = authConfig(),
    value = (await cookies()).get(cookie)?.value;
  const found =
    cfg && value && unseal(value, user ?? "guest", cfg.SUPABASE_SECRET_KEY);
  return found || { context: "home" };
}
export function activityFor({ context, video }: Intent, authorized: boolean) {
  const base = contexts[context].href;
  return context === "video" && authorized && z.uuid().safeParse(video).success
    ? base + "?video=" + video
    : base;
}
