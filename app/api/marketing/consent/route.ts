import { z } from "zod";
import { privateHeaders, sameOrigin } from "@/app/auth/config";
import { identity } from "@/lib/server";
import { readJson } from "@/lib/ai/request";
import {
  canonical,
  capiConfig,
  pixelEnabled,
  production,
} from "@/lib/marketing/config";
import { consent } from "@/lib/marketing/proof";
import { revision } from "@/lib/marketing/policy";

const body = z.strictObject({
  choice: z.enum(["accepted", "refused"]),
  version: z.literal(revision),
});
const off = (status = 200) =>
  Response.json(
    {
      enabled: false,
      available: false,
      choice: "unknown",
      version: revision,
      at: 0,
    },
    { status, headers: privateHeaders },
  );
async function read(req: Request, choice?: "accepted" | "refused") {
  if (
    !production() ||
    new URL(req.url).origin !== canonical ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return off();
  const enabled = pixelEnabled(),
    available = enabled || !!capiConfig();
  if (!available && choice === "accepted") return off(409);
  try {
    const me = await identity();
    const result = await consent(me?.userId, choice);
    return Response.json(
      { ...result, enabled, available },
      { headers: privateHeaders },
    );
  } catch {
    return off(503);
  }
}
export async function GET(req: Request) {
  return read(req);
}
export async function POST(req: Request) {
  if (!sameOrigin(req)) return off(403);
  const parsed = body.safeParse(await readJson(req, 128).catch(() => null));
  if (!parsed.success) return off(400);
  return read(req, parsed.data.choice);
}
