import {
  createHash,
  createECDH,
  randomBytes,
  createCipheriv,
  createDecipheriv,
  hkdfSync,
} from "node:crypto";
import { request as postEncrypted } from "node:https";
import { z } from "zod";
import { generateRequestDetails } from "web-push";
import { authConfig } from "@/app/auth/config";
import type { Topic } from "./types";

export const hash = (value: string) =>
  createHash("sha256").update(value).digest("hex");
const keyBytes = (size: number) =>
  z
    .base64url()
    .max(100)
    .refine((v) => {
      const buf = Buffer.from(v, "base64url");
      if (buf.length !== size || buf.toString("base64url") !== v) return false;
      if (size !== 65) return true;
      try {
        const curve = createECDH("prime256v1");
        curve.generateKeys();
        curve.computeSecret(buf);
        return buf[0] === 4;
      } catch {
        return false;
      }
    });

// Narrow allowlist including path syntax. No redirects, ports, credentials,
// query strings, percent escapes, IP literals or general-purpose URL relay.
const endpoint = z
  .string()
  .max(2048)
  .regex(
    /^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm\/send|wp)\/|updates\.push\.services\.mozilla\.com\/wpush\/v[12]\/|web\.push\.apple\.com\/)[a-zA-Z0-9_:=+-]{16,1900}$/,
  );
export const subscription = z.strictObject({
  endpoint,
  expirationTime: z
    .int()
    .positive()
    .max(8640000000000000)
    .nullable()
    .optional(),
  keys: z.strictObject({ auth: keyBytes(16), p256dh: keyBytes(65) }),
});
type Subscription = z.output<typeof subscription>;
type Keys = { subject: string; privateKey: string; publicKey: string };
export type PushConfig = {
  mode: "off" | "dry-run" | "test" | "live";
  keys: Keys | null;
  keyId: string | null;
  allow: string[] | null;
};
const off: PushConfig = { mode: "off", keys: null, keyId: null, allow: null };
export function pushConfig(): PushConfig {
  const cfg = authConfig();
  if (!cfg) return off;
  const mode = process.env.PACO_PUSH_MODE;
  if (mode === "dry-run") return { ...off, mode };
  if (mode !== "test" && mode !== "live") return off;
  const production = cfg.SUPABASE_ENV === "production";
  if (
    mode === "live" &&
    (!production ||
      process.env.NODE_ENV !== "production" ||
      process.env.VERCEL_ENV !== "production" ||
      cfg.APP_URL !== "https://www.monmono.app" ||
      !/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(
        cfg.NEXT_PUBLIC_SUPABASE_URL,
      ))
  )
    return off;
  const allow =
    mode === "test"
      ? (process.env.PACO_PUSH_TEST_USER_IDS ?? "")
          .split(",")
          .map((x) => x.trim())
          .filter((x) => z.uuid().safeParse(x).success)
      : null;
  if (mode === "test" && (production || !allow?.length)) return off;
  const keys = z
    .object({
      subject: z
        .string()
        .regex(
          /^(?:mailto:[^\s@]+@[^\s@]+\.[a-z]+|https:\/\/[a-z0-9.-]+\.[a-z]+\/?)$/i,
        ),
      privateKey: keyBytes(32),
      publicKey: keyBytes(65),
    })
    .safeParse({
      subject: process.env.VAPID_SUBJECT,
      privateKey: process.env.VAPID_PRIVATE_KEY,
      publicKey: process.env.VAPID_PUBLIC_KEY,
    });
  if (!keys.success) return off;
  try {
    const curve = createECDH("prime256v1");
    curve.setPrivateKey(Buffer.from(keys.data.privateKey, "base64url"));
    if (curve.getPublicKey().toString("base64url") !== keys.data.publicKey)
      return off;
  } catch {
    return off;
  }
  return { mode, allow, keys: keys.data, keyId: hash(keys.data.publicKey) };
}
export function allowed(config: PushConfig, user: string) {
  return (
    (config.mode === "live" ||
      (config.mode === "test" && config.allow?.includes(user))) &&
    !!config.keys
  );
}

// Per-installation, domain-separated key derivation. A VAPID rotation
// requires fresh enrollment. Never return the sealed subscription to a page.
function deviceKey(keys: Keys, user: string, device: string) {
  return Buffer.from(
    hkdfSync(
      "sha256",
      Buffer.from(keys.privateKey, "base64url"),
      device,
      "monmono.push.v1:" + user,
      32,
    ),
  );
}
export function seal(
  sub: Subscription,
  keys: Keys,
  user: string,
  device: string,
) {
  const iv = randomBytes(12);
  const cipher = createCipheriv(
    "aes-256-gcm",
    deviceKey(keys, user, device),
    iv,
  );
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(subscription.parse(sub))),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString(
    "base64url",
  );
}
function decrypt(value: string, keys: Keys, user: string, device: string) {
  const data = Buffer.from(value, "base64url");
  const cipher = createDecipheriv(
    "aes-256-gcm",
    deviceKey(keys, user, device),
    data.subarray(0, 12),
  );
  cipher.setAuthTag(data.subarray(12, 28));
  return subscription.parse(
    JSON.parse(
      Buffer.concat([
        cipher.update(data.subarray(28)),
        cipher.final(),
      ]).toString("utf8"),
    ),
  );
}

export type Outcome = {
  state: "accepted" | "failed" | "retry" | "unknown";
  error?: string;
  retryAt?: string;
};
export type Dispatch = {
  device: string;
  id: string;
  encrypted: string;
  expiresAt: string;
  attempts: number;
};
export function classify(
  status: number,
  after: string | null,
  now: Date,
): Outcome {
  if (status >= 200 && status < 300) return { state: "accepted" };
  if (status === 404 || status === 410)
    return { state: "failed", error: "gone" };
  if (status === 401 || status === 403)
    return { state: "failed", error: "auth" };
  if (status === 429 || [500, 502, 503, 504].includes(status)) {
    const delay =
      after && /^\d+$/.test(after)
        ? Number(after) * 1000
        : after
          ? Date.parse(after) - now.getTime()
          : 0;
    if (!Number.isFinite(delay) || delay >= 30 * 60_000)
      return { state: "failed", error: "retry_expired" };
    return {
      state: "retry",
      error: status === 429 ? "throttled" : "transient",
      retryAt: new Date(now.getTime() + Math.max(60_000, delay)).toISOString(),
    };
  }
  return { state: "failed", error: "rejected" };
}

// Ne pas envoyer un endpoint confidentiel via le fetch instrumenté de Next.
// Aucun suivi de redirection et aucune conservation du corps de réponse.
export const pushTransport: typeof fetch = async (input, init) => {
  if (
    typeof input !== "string" ||
    !endpoint.safeParse(input).success ||
    init?.method !== "POST" ||
    !(init.body instanceof Uint8Array) ||
    init.body.length > 4096
  )
    throw Error("PUSH_TRANSPORT");
  const bytes = init.body;
  return new Promise<Response>((resolve, reject) => {
    const req = postEncrypted(
      input,
      {
        method: "POST",
        headers: Object.fromEntries(new Headers(init.headers)),
        signal: AbortSignal.any([
          AbortSignal.timeout(6000),
          ...(init.signal ? [init.signal] : []),
        ]),
        maxHeaderSize: 16384,
      },
      (res) => {
        const retry = res.headers["retry-after"];
        const status = res.statusCode ?? 0;
        res.destroy();
        if (status < 200 || status > 599) {
          reject(Error("PUSH_TRANSPORT"));
          return;
        }
        resolve(
          new Response(null, {
            status,
            headers: retry ? { "retry-after": retry } : {},
          }),
        );
      },
    );
    req.on("error", () => reject(Error("PUSH_TRANSPORT")));
    req.end(bytes);
  });
};

export async function publish(
  config: PushConfig,
  user: string,
  dispatch: Dispatch,
  category: Topic | "test",
  body: string,
  clock: () => Date,
  transport: typeof fetch = pushTransport,
): Promise<Outcome> {
  if (!config.keys || !allowed(config, user))
    return { state: "failed", error: "disabled" };
  let details;
  try {
    const sub = decrypt(dispatch.encrypted, config.keys, user, dispatch.device);
    const expires = Math.min(
      Date.parse(dispatch.expiresAt),
      sub.expirationTime ?? Infinity,
    );
    const ttl = Math.min(300, Math.floor((expires - clock().getTime()) / 1000));
    if (!(ttl > 0)) return { state: "failed", error: "expired" };
    const payload = {
      version: 1,
      category,
      title: "Paco · Mon Mono",
      body,
      target: { type: "reminder", id: dispatch.id },
      tag: "paco-" + dispatch.id,
    };
    details = generateRequestDetails(sub, JSON.stringify(payload), {
      vapidDetails: config.keys,
      TTL: ttl,
      urgency: "normal",
    });
    if (details.endpoint !== sub.endpoint || !details.body) throw new Error();
  } catch {
    return { state: "failed", error: "rotation" };
  }
  try {
    const response = await transport(details.endpoint, {
      method: "POST",
      headers: details.headers,
      body: new Uint8Array(details.body),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(6000),
    });
    void response.body?.cancel().catch(() => {});
    return classify(
      response.status,
      response.headers.get("retry-after"),
      clock(),
    );
  } catch {
    return { state: "unknown", error: "transport" };
  }
}
