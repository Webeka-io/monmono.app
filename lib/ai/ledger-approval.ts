import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { z } from "zod";
import { authConfig } from "@/app/auth/config";
import { billingScope } from "@/lib/billing/policy";
import { StudioError } from "@/lib/studio/db";
import { gatewayScope } from "./gateway";

type Purpose = "cursor" | "reconcile" | "price";
const lifetime = (purpose: Purpose) =>
  purpose === "cursor" ? 3_600_000 : 300_000;
export const opaque = z.string().regex(/^[A-Za-z0-9_-]{40,12000}$/);

// Domain-separated, like the encrypted Premium intent. The browser never
// receives a usable row/generation ID or a means of choosing a USD amount.
function derive(user: string, purpose: Purpose) {
  const cfg = authConfig(),
    scope = gatewayScope(),
    mode = billingScope();
  if (!cfg || !mode || !scope)
    throw new StudioError("Identité Gateway non vérifiée.", 503);
  return createHmac("sha256", cfg.SUPABASE_SECRET_KEY)
    .update(
      JSON.stringify([
        "monmono.ledger.v1",
        cfg.NEXT_PUBLIC_SUPABASE_URL,
        mode,
        scope,
        user,
        purpose,
      ]),
    )
    .digest();
}
export function protect(user: string, purpose: Purpose, value: unknown) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", derive(user, purpose), iv);
  const payload = JSON.stringify({
    value,
    expires: Date.now() + lifetime(purpose),
  });
  return opaque.parse(
    Buffer.concat([
      iv,
      cipher.update(payload),
      cipher.final(),
      cipher.getAuthTag(),
    ]).toString("base64url"),
  );
}
export function reveal(user: string, purpose: Purpose, token: string): unknown {
  try {
    const raw = Buffer.from(opaque.parse(token), "base64url");
    if (raw.toString("base64url") !== token) throw Error();
    const cipher = createDecipheriv(
      "aes-256-gcm",
      derive(user, purpose),
      raw.subarray(0, 12),
    );
    cipher.setAuthTag(raw.subarray(-16));
    const { value, expires } = JSON.parse(
      Buffer.concat([
        cipher.update(raw.subarray(12, -16)),
        cipher.final(),
      ]).toString(),
    );
    const now = Date.now();
    if (expires > now && expires <= now + lifetime(purpose)) return value;
  } catch {
    // All invalid, stale and cross-account tokens fail identically.
  }
  throw new StudioError(
    "Aperçu expiré ou modifié. Recommence la vérification.",
    409,
  );
}
