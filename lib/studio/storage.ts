// Ce module dépend du système de fichiers Node. Ne jamais l’importer dans le client.
import { createClient } from "@supabase/supabase-js";
import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { createReadStream } from "node:fs";
import {
  access,
  constants,
  link,
  lstat,
  mkdir,
  open,
  readFile,
  realpath,
  rm,
  stat,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { Readable } from "node:stream";
import { z } from "zod";
import { authConfig } from "@/app/auth/config";

const imports = "paco-imports";
const exportsBucket = "paco-exports";
const limit = 95_000_000;
type Bucket = typeof imports | typeof exportsBucket;
const mp4 = z.templateLiteral([z.uuid(), "/", z.uuid(), ".mp4"]);
const poster = z.templateLiteral([z.uuid(), "/", z.uuid(), ".jpg"]);
const objectKey = z.union([mp4, poster]);
const duration = z.int().min(1).max(7200);

function unavailable(): never {
  throw new Error("STUDIO_STORAGE_UNAVAILABLE");
}

export function localStorageEnabled() {
  return (
    process.env.SUPABASE_ENV === "local" &&
    !process.env.VERCEL &&
    !process.env.VERCEL_ENV &&
    authConfig()?.SUPABASE_ENV === "local" &&
    process.env.PACO_STORAGE !== "supabase"
  );
}

async function localDir() {
  if (!localStorageEnabled()) unavailable();
  const base =
    process.env.PACO_LOCAL_STORAGE_DIR ||
    join(tmpdir(), "monmono-private-" + process.getuid?.());
  if (!isAbsolute(base)) unavailable();
  await mkdir(base, { recursive: true, mode: 0o700 });
  const dir = await realpath(base);
  const metadata = await lstat(dir);
  if (
    dir !== resolve(base) ||
    !relative(process.cwd(), dir).startsWith("..") ||
    (metadata.mode & 0o077) !== 0 ||
    metadata.uid !== process.getuid?.()
  )
    unavailable();
  return dir;
}

async function localFile(bucket: Bucket, key: string) {
  const dir = await localDir();
  const file = join(dir, bucket, objectKey.parse(key));
  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  if ((await realpath(dirname(file))) !== dirname(file)) unavailable();
  return file;
}

function remote(timeout = 6_000) {
  const settings = authConfig();
  if (!settings || localStorageEnabled()) unavailable();
  const origin = settings.NEXT_PUBLIC_SUPABASE_URL;
  if (
    settings.SUPABASE_ENV !== "local" &&
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(origin)
  )
    unavailable();
  const client = createClient(origin, settings.SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    global: {
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          redirect: "error",
          signal: AbortSignal.timeout(timeout),
        }),
    },
  });
  return { storage: client.storage, origin };
}

export async function storageReady() {
  try {
    if (localStorageEnabled()) {
      await access(await localDir(), constants.W_OK | constants.R_OK);
      return true;
    }
    const { storage } = remote();
    const buckets = await Promise.all(
      [imports, exportsBucket].map((b) => storage.getBucket(b)),
    );
    return buckets.every(
      ({ data, error }, i) =>
        !error &&
        data?.public === false &&
        data.file_size_limit === limit &&
        data.allowed_mime_types?.includes("video/mp4") &&
        (i === 0 || data.allowed_mime_types.includes("image/jpeg")),
    );
  } catch {
    return false;
  }
}

function signature(method: "GET" | "PUT", path: string, expires: number) {
  if (!localStorageEnabled()) unavailable();
  const key =
    process.env.PACO_LOCAL_STORAGE_KEY || authConfig()?.SUPABASE_SECRET_KEY;
  if (!key || Buffer.byteLength(key) < 32) unavailable();
  return createHmac("sha256", key)
    .update(["paco-local-v1", method, path, expires].join("|"))
    .digest("base64url");
}

function localUrl(method: "GET" | "PUT", path: string, seconds: number) {
  const expires = Date.now() + duration.parse(seconds) * 1000;
  const params = new URLSearchParams({
    path,
    expires: String(expires),
    signature: signature(method, path, expires),
  });
  return "/api/studio-paco/local-media?" + params;
}

function checkSignedUrl(
  value: string,
  origin: string,
  prefix: string,
  key: string,
) {
  const url = new URL(value);
  if (
    url.origin !== origin ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname !== "/storage/v1/object/" + prefix + "/" + key ||
    !url.searchParams.get("token") ||
    url.searchParams.size !== 1
  )
    unavailable();
  return value;
}

export async function createUpload(
  path: string,
): Promise<{ url: string; token?: string }> {
  mp4.parse(path);
  if (localStorageEnabled()) return { url: localUrl("PUT", path, 900) };
  const { storage, origin } = remote();
  const { data, error } = await storage
    .from(imports)
    .createSignedUploadUrl(path, { upsert: false });
  if (error || !data) unavailable();
  return {
    url: checkSignedUrl(data.signedUrl, origin, "upload/sign/" + imports, path),
  };
}

async function sign(path: string, seconds: number) {
  duration.parse(seconds);
  if (localStorageEnabled()) return localUrl("GET", path, seconds);
  const { storage, origin } = remote();
  const { data, error } = await storage
    .from(exportsBucket)
    .createSignedUrl(path, seconds);
  if (error || !data) unavailable();
  return checkSignedUrl(data.signedUrl, origin, "sign/" + exportsBucket, path);
}

export async function signExport(path: string, seconds: number) {
  return sign(mp4.parse(path), seconds);
}
export async function signPoster(path: string, seconds: number) {
  return sign(poster.parse(path), seconds);
}

async function bytes(bucket: Bucket, path: string, timeout: number) {
  (bucket === exportsBucket ? objectKey : mp4).parse(path);
  if (localStorageEnabled()) {
    const file = await localFile(bucket, path);
    const metadata = await lstat(file);
    if (!metadata.isFile() || metadata.size > limit) unavailable();
    return createReadStream(file);
  }
  const { data, error } = await remote(timeout)
    .storage.from(bucket)
    .download(path)
    .asStream();
  if (error || !data) unavailable();
  return Readable.fromWeb(data as import("node:stream/web").ReadableStream);
}

async function streamToFile(stream: Readable, file: string, expected?: number) {
  const temp = file + "." + randomUUID() + ".tmp";
  const handle = await open(temp, "wx", 0o600);
  try {
    let size = 0;
    for await (const chunk of stream) {
      size += chunk.length;
      if (size > limit) unavailable();
      await handle.writeFile(chunk);
    }
    if (!size || (expected !== undefined && size !== expected)) unavailable();
    await link(temp, file);
  } finally {
    await handle.close();
    await rm(temp, { force: true });
  }
}

export async function downloadImport(path: string, destination: string) {
  await streamToFile(await bytes(imports, path, 120_000), destination);
}

export async function exportExists(
  path: string,
  expectedSha256?: string,
): Promise<boolean> {
  return mp4.safeParse(path).success && outputExists(path, expectedSha256);
}

export async function posterExists(path: string, expectedSha256: unknown) {
  return (
    poster.safeParse(path).success &&
    typeof expectedSha256 === "string" &&
    /^[a-f0-9]{64}$/.test(expectedSha256) &&
    outputExists(path, expectedSha256)
  );
}

async function outputExists(path: string, expectedSha256?: string) {
  try {
    if (!expectedSha256) {
      if (!localStorageEnabled())
        return (await remote().storage.from(exportsBucket).exists(path)).data;
      const metadata = await lstat(await localFile(exportsBucket, path));
      return metadata.isFile() && metadata.size > 0 && metadata.size <= limit;
    }
    // Contrôle octet par octet, sans faire confiance à une métadonnée de l'objet.
    const hash = createHash("sha256");
    let size = 0;
    for await (const chunk of await bytes(exportsBucket, path, 12_000)) {
      size += chunk.length;
      if (size > limit) return false;
      hash.update(chunk);
    }
    return size > 0 && hash.digest("hex") === expectedSha256;
  } catch {
    return false;
  }
}

export async function storeOutput(key: string, source: string) {
  objectKey.parse(key);
  const size = (await stat(source)).size;
  if (size <= 0 || size > limit) unavailable();
  if (localStorageEnabled())
    return streamToFile(
      createReadStream(source),
      await localFile(exportsBucket, key),
      size,
    );
  const { error } = await remote(120_000)
    .storage.from(exportsBucket)
    .upload(key, await readFile(source), {
      upsert: false,
      contentType: key.endsWith(".jpg") ? "image/jpeg" : "video/mp4",
      cacheControl: "0",
    });
  if (error) unavailable();
}

// Uniquement pour la compensation des objets créés par la tentative non validée.
export async function discardOutput(key: string) {
  objectKey.parse(key);
  if (localStorageEnabled())
    return rm(await localFile(exportsBucket, key), { force: true });
  const { error } = await remote().storage.from(exportsBucket).remove([key]);
  if (error) unavailable();
}

function localKey(req: Request) {
  const query = new URL(req.url).searchParams;
  const path = query.get("path");
  const expires = Number(query.get("expires"));
  const token = query.get("signature") ?? "";
  const method = req.method === "HEAD" ? "GET" : req.method;
  if (
    !path ||
    query.size !== 3 ||
    !Number.isSafeInteger(expires) ||
    expires <= Date.now() ||
    !/^[-_a-zA-Z0-9]{43}$/.test(token) ||
    (method !== "GET" && method !== "PUT")
  )
    unavailable();
  const actual = signature(method, path, expires);
  if (!timingSafeEqual(Buffer.from(token), Buffer.from(actual))) unavailable();
  return method === "PUT" ? mp4.parse(path) : objectKey.parse(path);
}

export async function localMedia(req: Request) {
  const headers = new Headers({
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
  });
  try {
    const path = localKey(req);
    if (req.method === "PUT") {
      const size = Number(req.headers.get("content-length"));
      if (!req.body || req.headers.get("content-type") !== "video/mp4")
        return new Response(null, { status: 415, headers });
      if (!Number.isSafeInteger(size) || size <= 0 || size > limit)
        return new Response(null, { status: 413, headers });
      await streamToFile(
        Readable.fromWeb(req.body as import("node:stream/web").ReadableStream),
        await localFile(imports, path),
        size,
      );
      return new Response(null, { status: 201, headers });
    }
    const file = await localFile(exportsBucket, path);
    const { size } = await lstat(file).then((meta) =>
      meta.isFile() ? meta : unavailable(),
    );
    headers.set(
      "Content-Type",
      path.endsWith(".jpg") ? "image/jpeg" : "video/mp4",
    );
    headers.set("Accept-Ranges", "bytes");
    const range = req.headers.get("range");
    const match = range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = Number(match?.[1] || 0);
    const end = Math.min(Number(match?.[2] || size - 1), size - 1);
    if (range && (!match || start > end)) {
      headers.set("Content-Range", "bytes */" + size);
      return new Response(null, { status: 416, headers });
    }
    headers.set("Content-Length", String(end - start + 1));
    if (range)
      headers.set("Content-Range", "bytes " + start + "-" + end + "/" + size);
    const body =
      req.method === "HEAD"
        ? null
        : (Readable.toWeb(
            createReadStream(file, { start, end }),
          ) as ReadableStream<Uint8Array>);
    return new Response(body, { status: range ? 206 : 200, headers });
  } catch {
    return new Response(null, { status: 404, headers });
  }
}
