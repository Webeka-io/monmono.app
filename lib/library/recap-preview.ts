import { createHash } from "node:crypto";
import { constants } from "node:fs";
import { open, realpath } from "node:fs/promises";
import { isAbsolute, join, relative } from "node:path";
import { z } from "zod";
import { exercises } from "../catalog";
import { audit } from "../v2/catalogue";
import { privateHeaders } from "../../app/auth/config";

// Only local administrators may see the offline rough cuts. This endpoint
// never returns a storage URL and is not part of the student's video API.
export function previewDirectory(
  env: Record<string, string | undefined> = process.env,
) {
  const dir = env.PACO_RECAP_LOCAL_DIR;
  if (
    !dir ||
    !isAbsolute(dir) ||
    env.VERCEL ||
    env.VERCEL_ENV ||
    env.SUPABASE_ENV !== "local" ||
    env.NEXT_PUBLIC_SUPABASE_URL !== "http://127.0.0.1:54321" ||
    !/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/.test(env.APP_URL ?? "")
  )
    return null;
  return dir;
}
const file = z
  .string()
  .regex(
    /^(?:exercise|situation|serie|vehicule|secours|manoeuvre|repere)--[a-z0-9-]{1,60}\.mp4$/,
  );
const hash = z.string().regex(/^[a-f0-9]{64}$/);
const manifest = z.object({
  version: z.literal(1),
  testOnly: z.literal(true),
  publishable: z.literal(false),
  audio: z.literal(false),
  items: z
    .array(
      z.object({
        file,
        title: z.string().min(1).max(1000),
        theme: z.string().min(1).max(180),
        durationMs: z.int().positive(),
        sha256: hash,
        digest: hash,
        bytes: z.int().positive().max(8000000),
        captions: z
          .array(
            z.object({
              label: z.string().max(100),
              text: z.string().max(4000),
            }),
          )
          .min(1)
          .max(50),
      }),
    )
    .max(500),
});
const digest = (bytes: Buffer | string) =>
  createHash("sha256").update(bytes).digest("hex");
async function read(dir: string, name: string, max: number) {
  const handle = await open(
    join(dir, name),
    constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK,
  );
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > max) throw Error("Invalid preview");
    return await handle.readFile();
  } finally {
    await handle.close();
  }
}
export async function recapIndex() {
  const requested = previewDirectory();
  if (!requested) return [];
  const dir = await realpath(requested);
  if (!relative(process.cwd(), dir).startsWith("../")) return [];
  const data = manifest.parse(
    JSON.parse((await read(dir, "index.json", 4_000_000)).toString()),
  );
  const current = new Map(
    audit()
      .filter((x) => x.status === "published")
      .map((x) => [x.kind + "--" + x.id + ".mp4", x.digest]),
  );
  for (const x of exercises)
    if (x.status === "published")
      current.set("exercise--" + x.id + ".mp4", digest(JSON.stringify(x)));
  if (new Set(data.items.map((x) => x.file)).size !== data.items.length)
    return [];
  // Oral series depend on multiple cards. Suppress stale series if one of
  // their dependencies has expired or changed.
  const valid = data.items.filter((x) => current.get(x.file) === x.digest);
  const oralCurrent = data.items
    .filter((x) => /^(vehicule|secours)--/.test(x.file))
    .every((x) => current.get(x.file) === x.digest);
  return valid.filter((x) => oralCurrent || !x.file.startsWith("serie--"));
}
export async function readPreview(req: Request) {
  const missing = () =>
    new Response(null, { status: 404, headers: privateHeaders });
  const dir = previewDirectory();
  const params = new URL(req.url).searchParams;
  if (
    !dir ||
    params.size !== 1 ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return missing();
  const id = file.safeParse(params.get("file"));
  if (!id.success) return missing();
  const record = (await recapIndex()).find((x) => x.file === id.data);
  if (!record) return missing();
  const buf = await read(dir, record.file, record.bytes);
  if (buf.length !== record.bytes || digest(buf) !== record.sha256)
    return missing();
  const range = req.headers.get("range");
  const parts = range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = Number(parts?.[1] ?? 0),
    end = Math.min(buf.length - 1, Number(parts?.[2] || buf.length - 1));
  if (range && (!parts || start > end || start >= buf.length))
    return new Response(null, {
      status: 416,
      headers: { ...privateHeaders, "Content-Range": "bytes */" + buf.length },
    });
  return new Response(new Uint8Array(buf.subarray(start, end + 1)), {
    status: range ? 206 : 200,
    headers: {
      ...privateHeaders,
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
      "Content-Length": String(end - start + 1),
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
      ...(range && {
        "Content-Range": "bytes " + start + "-" + end + "/" + buf.length,
      }),
    },
  });
}
