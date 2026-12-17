import { timingSafeEqual } from "node:crypto";
import { pushConfig } from "@/lib/push/provider";
import { dispatch } from "@/lib/push/delivery";
import { privateHeaders } from "@/app/auth/config";

export const runtime = "nodejs";
export const maxDuration = 60;
const reply = (data: unknown, status = 200) =>
  Response.json(data, { headers: privateHeaders, status });

export async function POST(request: Request) {
  const secret = process.env.PACO_PUSH_CRON_SECRET;
  const auth = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (
    !secret ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(secret) ||
    auth.length !== expected.length ||
    !timingSafeEqual(auth, expected)
  )
    return reply({}, 401);
  if (
    new URL(request.url).search ||
    request.headers.get("transfer-encoding") ||
    Number(request.headers.get("content-length") || 0) > 2
  )
    return reply({}, 400);
  if (request.body && (await request.text()) !== "{}") return reply({}, 400);
  const config = pushConfig();
  if (config.mode === "off") return reply({ mode: "off" });
  try {
    return reply({ mode: config.mode, counters: await dispatch(config) });
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
