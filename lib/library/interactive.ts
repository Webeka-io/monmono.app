import "server-only";
import { readFile, realpath } from "node:fs/promises";
import { relative, join } from "node:path";
import { previewDirectory } from "./recap-preview";
import { z } from "zod";
import { createHash } from "node:crypto";
import { privateHeaders } from "@/app/auth/config";
const key = z.string().regex(/^[a-z0-9-]{1,60}$/);
const plan = z.object({
  testOnly: z.literal(true),
  episodes: z.array(
    z.object({
      id: key,
      title: z.string(),
      lot: z.int().min(1).max(19),
      url: z.string().regex(/^\/app\/entrainement\/[A-Za-z0-9/.?#=&-]+$/),
      steps: z.array(
        z.object({ id: key, question: z.string(), correction: z.string() }),
      ),
    }),
  ),
});
export async function drafts() {
  const path = previewDirectory({
    ...process.env,
    PACO_RECAP_LOCAL_DIR: process.env.PACO_APP_DIR,
  });
  if (!path) return null;
  const dir = await realpath(path);
  if (!relative(process.cwd(), dir).startsWith("../")) return null;
  const { episodes } = plan.parse(
    JSON.parse(await readFile(join(dir, "plan.json"), "utf8")),
  );
  return { dir, episodes };
}
export const missing = () =>
  new Response(null, { status: 404, headers: privateHeaders });
export async function streamDraft(
  req: Request,
  id: string,
  phase: string,
  ext: string,
) {
  const collection = await drafts();
  if (
    !collection ||
    !collection.episodes.some((e) => e.steps.some((s) => s.id === id)) ||
    !["question", "correction"].includes(phase) ||
    !["vtt", "mp4", "jpg"].includes(ext)
  )
    return missing();
  const stem = join(collection.dir, id + "-" + phase);
  const meta = JSON.parse(await readFile(stem + ".json", "utf8"));
  const buf = await readFile(stem + "." + ext);
  if (
    !meta.testOnly ||
    !buf.length ||
    buf.length > 8000000 ||
    createHash("sha256").update(buf).digest("hex") !== meta["." + ext]
  )
    return missing();
  const range = req.headers.get("range");
  const parts = range?.match(/^bytes=(\d+)-(\d*)$/);
  const start = Number(parts?.[1] ?? 0),
    end = Math.min(buf.length - 1, Number(parts?.[2] || buf.length - 1));
  if (range && (!parts || start > end))
    return new Response(null, {
      status: 416,
      headers: { ...privateHeaders, "Content-Range": "bytes */" + buf.length },
    });
  return new Response(new Uint8Array(buf.subarray(start, end + 1)), {
    status: range ? 206 : 200,
    headers: {
      ...privateHeaders,
      "Content-Type":
        ext === "mp4"
          ? "video/mp4"
          : ext === "jpg"
            ? "image/jpeg"
            : "text/vtt; charset=utf-8",
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      ...(range && {
        "Content-Range": "bytes " + start + "-" + end + "/" + buf.length,
      }),
    },
  });
}
