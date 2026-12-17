import { z } from "zod";
import { privateHeaders } from "@/app/auth/config";
import { identity, readData } from "@/lib/server";
import { post, reply } from "@/lib/student-server";
import { AccessError, getPlan, reserveUsage } from "@/lib/access";
import { rateLimit, StudioError } from "@/lib/studio/db";
import {
  exportExists,
  localMedia,
  localStorageEnabled,
  posterExists,
  signExport,
  signPoster,
} from "@/lib/studio/storage";
import { videoAction, videoCatalogue, videoMedia } from "@/lib/video-access";
import { videoCommand } from "@/lib/videos";

export const runtime = "nodejs";
function unavailable(e: unknown) {
  return reply(
    {},
    e instanceof AccessError || e instanceof StudioError ? e.status : 503,
  );
}
async function student(me: NonNullable<Awaited<ReturnType<typeof identity>>>) {
  const { userId, db } = me;
  const [{ data }, plan] = await Promise.all([
    readData(userId, db),
    getPlan(userId),
  ]);
  if (process.env.PACO_APP_ENABLED === "true")
    await rateLimit("student-video:" + userId, 180, "admin");
  return { userId, plan, profile: data.profile };
}

export async function POST(req: Request) {
  try {
    const me = await post(req, videoCommand, 1024);
    if (!me) return reply({}, 403);
    const user = await student(me);
    if (me.body.action === "catalogue")
      return reply(await videoCatalogue(user));
    const view = await videoAction(user, me.body, () =>
      reserveUsage(me.userId, user.plan, "exercise"),
    );
    return reply(
      me.body.action === "play" ||
        me.body.action === "answer" ||
        me.body.action === "retry"
        ? view
        : { ok: true },
    );
  } catch (e) {
    return unavailable(e);
  }
}

const mediaRequest = z.strictObject({
  id: z.string().regex(/^paco-app-[0-9]{2,4}$/),
  version: z.uuid(),
  part: z.enum(["poster", "question", "correction", "master"]),
});
export async function GET(req: Request) {
  try {
    const params = mediaRequest.safeParse(
      Object.fromEntries(new URL(req.url).searchParams),
    );
    if (!params.success || req.headers.get("sec-fetch-site") === "cross-site")
      return reply({}, 403);
    const me = await identity();
    if (!me) return reply({}, 401);
    const user = await student(me);
    const { part } = params.data;
    const { path, sha256 } = await videoMedia(user, params.data, part);
    const exists = part === "poster" ? posterExists : exportExists;
    if (!(await exists(path, sha256))) return reply({}, 404);
    const url =
      part === "poster"
        ? await signPoster(path, 90)
        : await signExport(path, 240);
    if (localStorageEnabled())
      return localMedia(
        new Request(new URL(url, req.url), {
          method: req.method,
          headers: req.headers,
        }),
      );
    return new Response(null, {
      status: 307,
      headers: { ...privateHeaders, Location: url },
    });
  } catch (e) {
    return unavailable(e);
  }
}
