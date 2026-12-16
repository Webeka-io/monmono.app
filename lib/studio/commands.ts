import { z } from "zod";
import { contentSchema } from "./content";
import type { Command } from "./types";
const id = z.uuid();
const versionId = id,
  assetId = id,
  approvalId = id,
  deliveryId = id;
const paused = z.boolean();
export const commandSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("create"),
    topic: z.string().trim().min(1).max(300),
    rubric: z.enum(["defi", "examen", "chiffre"]),
  }),
  z.strictObject({
    action: z.literal("plan"),
    count: z.union([z.literal(7), z.literal(30)]),
  }),
  z.strictObject({
    action: z.literal("save"),
    versionId,
    content: contentSchema,
  }),
  z.strictObject({ action: z.enum(["restore", "render"]), versionId }),
  z.strictObject({
    action: z.literal("generate"),
    versionId,
    part: z.enum(["scene", "phrase", "all"]),
  }),
  z.strictObject({
    action: z.literal("upload"),
    versionId,
    size: z.int().min(1).max(95_000_000),
  }),
  z.strictObject({ action: z.literal("import"), assetId }),
  z.strictObject({ action: z.literal("cancel"), jobId: id }),
  z.strictObject({ action: z.enum(["review", "preview"]), versionId, assetId }),
  z.strictObject({
    action: z.literal("approve"),
    reviewIds: z
      .array(id)
      .min(1)
      .max(30)
      .refine((ids) => new Set(ids).size === ids.length),
  }),
  z.strictObject({ action: z.literal("revoke"), approvalId }),
  z.strictObject({
    action: z.literal("schedule"),
    approvalId,
    day: z.iso.date(),
  }),
  z.strictObject({ action: z.literal("pauseSlot"), slotId: id, paused }),
  z.strictObject({
    action: z.literal("settings"),
    paused,
    enabled: z.boolean(),
  }),
  z.strictObject({
    action: z.literal("verify"),
    deliveryId,
    result: z.enum(["published", "absent", "unknown"]),
    externalId: z.string().trim().max(128),
    link: z.string().trim().max(512),
  }),
  z.strictObject({ action: z.literal("rearm"), deliveryId }),
  z.strictObject({ action: z.literal("metrics"), csv: z.string().max(256000) }),
  z.strictObject({
    action: z.literal("member"),
    userId: id,
    role: z.enum(["admin", "editor", "remove"]),
  }),
]) satisfies z.ZodType<Command>;
