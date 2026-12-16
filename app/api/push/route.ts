import { z } from "zod";
import type { Json } from "@/lib/database.types";
import { post, reply } from "@/lib/student-server";
import { installation, preferences } from "@/lib/push/preferences";
import { readFacts, testReminder } from "@/lib/push/delivery";
import {
  hash,
  seal,
  pushConfig,
  subscription,
  allowed,
} from "@/lib/push/provider";
import { reminderVideo } from "@/lib/push/rules";
import { topics, type PushStatus } from "@/lib/push/types";

export const runtime = "nodejs";
const settings = z.strictObject({
  topics: z
    .array(z.enum(topics))
    .min(1)
    .max(6)
    .refine((values) => new Set(values).size === values.length),
  time: z
    .string()
    .regex(/^(?:0[89]|1\d|20):(?:00|15|30|45)$/)
    .refine((v) => v <= "20:30"),
  timezone: z
    .string()
    .max(80)
    .regex(/^(?:UTC|[A-Za-z_]+\/[A-Za-z0-9_+/-]+)$/)
    .refine((v) => {
      try {
        new Intl.DateTimeFormat("fr", { timeZone: v });
        return true;
      } catch {
        return false;
      }
    }),
  detailed: z.boolean(),
});
const command = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.enum([
      "read",
      "disable",
      "disable-all",
      "test",
      "defer",
      "denied",
    ]),
  }),
  z.strictObject({ action: z.literal("enable"), settings, subscription }),
  z.strictObject({ action: z.literal("save"), settings }),
  z.strictObject({
    action: z.literal("reconcile"),
    subscription: subscription.nullable(),
    permission: z.enum(["granted", "denied", "default"]),
  }),
]);
export async function POST(request: Request) {
  try {
    if (new URL(request.url).search) return reply({}, 400);
    const me = await post(request, command, 8192);
    if (!me) return reply({}, 403);
    const { userId, body } = me;
    const device = await installation();
    const config = pushConfig();
    const canSend = allowed(config, userId);
    const input: Record<string, Json> = {
      device: device.id,
      key: config.keyId,
    };
    if (body.action === "enable" || body.action === "save")
      input.settings = body.settings;
    if (body.action === "enable") {
      if (!canSend || !config.keys) return reply({ error: "disabled" }, 403);
      const sub = body.subscription;
      if (sub.expirationTime && sub.expirationTime <= Date.now())
        return reply({ error: "orphan" }, 409);
      input.endpoint = hash(sub.endpoint);
      input.encrypted = seal(sub, config.keys, userId, device.id);
      input.expires = sub.expirationTime
        ? new Date(sub.expirationTime).toISOString()
        : null;
    }
    if (body.action === "reconcile") {
      const sub = body.subscription;
      input.permission = body.permission;
      input.endpoint =
        body.permission === "granted" &&
        sub &&
        (!sub.expirationTime || sub.expirationTime > Date.now())
          ? hash(sub.endpoint)
          : null;
    }
    const status = (await preferences(
      userId,
      body.action,
      input,
    )) as unknown as PushStatus;
    if (status.error === "rate") return reply({ error: "rate" }, 429);
    if (status.error === "renew") {
      device.clear();
      return reply({ error: "orphan" }, 409);
    }
    if (status.error) return reply({ error: "settings" }, 400);
    if (body.action === "enable") {
      if (!status.active || status.primary !== "here")
        return reply({ error: "orphan" }, 409);
      device.keep();
    } else if (device.known && !status.active) device.clear();
    if (body.action === "test") {
      if (!canSend || !status.active) return reply({ error: "disabled" }, 403);
      if (!(await testReminder(config, userId, device.id)))
        return reply({ error: "not_accepted" }, 409);
      status.testAccepted = true;
    }
    const now = new Date();
    const facts =
      status.primary && status.settings.topics.includes("video")
        ? await readFacts(userId, now).catch(() => null)
        : null;
    return reply({
      ...status,
      mode: canSend
        ? config.mode
        : config.mode === "dry-run"
          ? "dry-run"
          : "off",
      publicKey: canSend ? (config.keys?.publicKey ?? null) : null,
      videoAvailable: !!facts && !!reminderVideo(facts, now),
    } satisfies PushStatus);
  } catch {
    return reply({ error: "unavailable" }, 503);
  }
}
