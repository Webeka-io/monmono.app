import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { StudioError } from "./db";

export const lowerUuid = z.uuid().regex(/^[0-9a-f-]{36}$/);
export const runId = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/);
const paris = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hourCycle: "h23",
  hour: "2-digit",
  minute: "2-digit",
});

export function parisWindow(date: Date) {
  const [day, hm] = paris.format(date).split(" ");
  return { day, open: hm >= "18:00" && hm < "18:30", closed: hm >= "18:30" };
}

export function validExternalId(platform: string, value: string) {
  if (platform === "instagram" || platform === "facebook")
    return /^[1-9][0-9]{0,29}$/.test(value);
  return platform === "youtube" && /^[A-Za-z0-9_-]{11}$/.test(value);
}

export function tokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export function verifyToken(token: string, hash: string) {
  return (
    /^[a-f0-9]{64}$/.test(hash) &&
    timingSafeEqual(
      Buffer.from(tokenHash(token), "hex"),
      Buffer.from(hash, "hex"),
    )
  );
}

// A key is used only for claim. A receipt can acknowledge one attempt.
export function authorizeClaim(req: Request, key: string | undefined) {
  if (!key || !/^[!-~]{32,256}$/.test(key) || key.includes(","))
    throw new StudioError("key_unavailable", 503);
  const sent = req.headers.get("x-paco-key");
  if (!sent || sent.length > 256 || !verifyToken(sent, tokenHash(key)))
    throw new StudioError("invalid_key", 401);
}

export function receipt(req: Request) {
  const match = req.headers
    .get("authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]{43,128})$/);
  if (!match) throw new StudioError("invalid_token", 401);
  return match[1];
}

// Do not use URLSearchParams alone: it silently replaces invalid UTF-8,
// decodes malformed percent escapes and accepts duplicate parameters.
export async function readForm<T extends z.ZodType>(
  req: Request,
  schema: T,
): Promise<z.output<T>> {
  if (req.method !== "POST" || new URL(req.url).search || !req.body)
    throw new StudioError("bad_request");
  if (
    !/^application\/x-www-form-urlencoded(?:\s*;\s*charset=(?:"utf-8"|utf-8))?$/i.test(
      req.headers.get("content-type") ?? "",
    ) ||
    (req.headers.get("content-encoding") ?? "identity") !== "identity"
  )
    throw new StudioError("invalid_encoding", 415);
  const maxBytes = 4096;
  if (Number(req.headers.get("content-length")) > maxBytes)
    throw new StudioError("too_large", 413);
  const bytes = new Uint8Array(maxBytes);
  const reader = req.body.getReader();
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (length + value.length > maxBytes) {
      await reader.cancel();
      throw new StudioError("too_large", 413);
    }
    bytes.set(value, length);
    length += value.length;
  }
  const fields: Record<string, string> = Object.create(null);
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(
      bytes.subarray(0, length),
    );
    for (const entry of text.split("&")) {
      const sep = entry.indexOf("=");
      const name = decodeURIComponent(entry.slice(0, sep));
      if (sep <= 0 || !/^[a-z_]+$/.test(name) || Object.hasOwn(fields, name))
        throw new Error();
      fields[name] = decodeURIComponent(
        entry.slice(sep + 1).replaceAll("+", " "),
      );
    }
  } catch {
    throw new StudioError("invalid_form");
  }
  const parsed = schema.safeParse(fields);
  if (!parsed.success) throw new StudioError("invalid_form");
  return parsed.data;
}

export function validateSignedExport(
  link: string,
  path: string,
  baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL,
): string {
  const invalid = new StudioError("invalid_export", 503);
  if (!baseUrl || !/^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(baseUrl))
    throw invalid;
  const [directory, file, ...extra] = path.split("/");
  if (
    extra.length ||
    !lowerUuid.safeParse(directory).success ||
    !file?.endsWith(".mp4") ||
    !lowerUuid.safeParse(file.slice(0, -4)).success
  )
    throw invalid;
  const expected =
    new URL(baseUrl).origin +
    "/storage/v1/object/sign/paco-exports/" +
    path +
    "?token=";
  if (
    !link.startsWith(expected) ||
    !/^[0-9A-Za-z_.-]{1,4096}$/.test(link.slice(expected.length))
  )
    throw invalid;
  return link;
}

export function json(body: object, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}

export function makeError(error: unknown) {
  // Do not echo SQL, request data, tokens, signed URLs or storage errors.
  const status = error instanceof StudioError ? error.status : 503;
  const codes: Record<number, string> = {
    400: "invalid_request",
    401: "unauthorized",
    403: "forbidden",
    404: "not_found",
    409: "conflict",
    410: "expired",
    413: "too_large",
    415: "unsupported_encoding",
    422: "invalid_result",
    429: "rate_limited",
  };
  return json({ error: codes[status] ?? "unavailable" }, status);
}

// Les appels du scénario historique et l'adresse canonique directe utilisent
// le même contrat, les mêmes verrous et les mêmes reçus. Aucun alias de preview.
export function makeOrigin(request: Request) {
  const origin = new URL(request.url).origin;
  return (
    origin === "https://www.monmono.app" || origin === "https://monmono.app"
  );
}
