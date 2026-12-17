import { randomUUID } from "node:crypto";
import { z } from "zod";
import { admin } from "@/lib/server";
import { billingScope, quotaFor, selectPlan } from "@/lib/billing/policy";
import { canTryPremium, trialUntil } from "@/lib/billing/trial";
import { today, dataSchema } from "@/lib/model";
import type { Json } from "../database.types";
import {
  chooseReminder,
  resolveReminder,
  type RuleInput,
  type Candidate,
} from "./rules";
import {
  pushTransport,
  publish,
  allowed,
  type PushConfig,
  type Dispatch,
} from "./provider";
import { topics, type Topic } from "./types";

type Facts = RuleInput & { profileRevision: number; revision: number };
type Clock = () => Date;
type Receipt = { lease: string; id: string };
type Occurrence = Omit<Candidate, "category" | "body"> & {
  category: Topic | "test";
  device?: string;
  revision?: number;
  lastActivity?: string;
  profileRevision?: number;
};
const entitlement = z
  .object({
    pilot: z.boolean(),
    status: z.string().nullable(),
    current_period_end: z.string().nullable(),
    stripe_mode: z.enum(["test", "live"]).nullish(),
    paid_from: z.string().nullish(),
    paid_until: z.string().nullish(),
  })
  .nullable();

export async function readFacts(
  user: string,
  now: Date,
): Promise<Facts | null> {
  const { data: raw, error } = await admin().rpc("push_facts", {
    p_user: user,
    p_now: now.toISOString(),
  });
  if (error) throw new Error("PUSH_FACTS");
  if (!raw) return null;
  const facts = raw as unknown as Facts & {
    entitlement: unknown;
    exerciseCount: number;
    minuteCount: number;
  };
  const data = dataSchema.parse(facts.data);
  const grant = entitlement.parse(facts.entitlement);
  let plan = selectPlan(
    grant,
    {
      pilot: process.env.PILOT_ENABLED === "true",
      billing: true,
      scope: billingScope(),
    },
    now.getTime(),
  );
  // Scheduled reminders have no browser session. Only use the account ID
  // selected by the authenticated dispatcher, never a profile timestamp.
  if (canTryPremium(plan, grant, process.env, now.getTime())) {
    const result = await admin().auth.admin.getUserById(user);
    if (result.error || result.data.user?.id !== user)
      throw Error("PUSH_FACTS");
    if (trialUntil(result.data.user, process.env, now.getTime()))
      plan = "premium";
  }
  const limits = quotaFor(plan, "exercise");
  const exerciseAvailable =
    facts.exerciseCount < (limits.daily ?? 0) &&
    facts.minuteCount < limits.perMinute;
  let videos: RuleInput["videos"] = [];
  if (
    facts.settings.topics.includes("video") &&
    plan !== "free" &&
    process.env.PACO_APP_ENABLED === "true"
  ) {
    try {
      const { eligibleVideos } = await import("../video-access");
      videos = await eligibleVideos(user, plan, data.profile, today(now));
    } catch {
      // No eligible video can be established. Other reminders still have
      // independent evidence (exam date, lesson or recorded activity).
      videos = [];
    }
  }
  return { ...facts, data, plan, videos, exerciseAvailable };
}

async function step<T>(
  user: string,
  action: string,
  input: Json,
  at: Date,
): Promise<T | null> {
  const { data, error } = await admin().rpc("push_delivery", {
    p_user: user,
    p_action: action,
    p_input: input,
    p_now: at.toISOString(),
  });
  if (error) throw new Error("PUSH_DELIVERY");
  return data as T | null;
}

async function candidate(user: string, now: Date) {
  const facts = await readFacts(user, now);
  if (!facts) return null;
  const choice = chooseReminder(facts, now);
  if (!choice) return null;
  const { body, ...details } = choice;
  return {
    body,
    occurrence: {
      ...details,
      lastActivity: facts.lastActivity,
      revision: facts.revision,
      profileRevision: facts.profileRevision,
    },
  };
}

async function deliver(
  config: PushConfig,
  user: string,
  clock: Clock,
  transport: typeof fetch,
  testDevice?: string,
) {
  if (config.mode !== "dry-run" && !allowed(config, user)) return "disabled";
  const first = clock();
  const initial = testDevice
    ? {
        body: "Le test de tes rappels est arrivé. On vérifie tes réglages ?",
        occurrence: {
          device: testDevice,
          category: "test",
          event: "test:" + randomUUID(),
          day: today(first),
          expiresAt: new Date(first.getTime() + 120000).toISOString(),
        } satisfies Occurrence,
      }
    : await candidate(user, first);
  if (!initial) return "ineligible";
  const original = initial.occurrence;
  if (config.mode === "dry-run") return "would_send_" + original.category;
  const key = config.keyId;
  const receipt = await step<Receipt>(
    user,
    "reserve",
    { ...original, key },
    clock(),
  );
  if (!receipt) return "not_reserved";
  // Re-read dates, activity, permissions, availability and priority immediately
  // before the CAS that hands off this specific reservation to the provider.
  const current = testDevice ? initial : await candidate(user, clock());
  const args = { lease: receipt.lease };
  if (!current || current.occurrence.event !== original.event) {
    await step(user, "cancel", args, clock());
    return "changed";
  }
  const grant = await step<Dispatch>(
    user,
    "start",
    { ...current.occurrence, ...args, key },
    clock(),
  );
  if (!grant) return "cancelled";
  const outcome = await publish(
    config,
    user,
    grant,
    current.occurrence.category,
    current.body,
    clock,
    transport,
  );
  const final = await step<string>(
    user,
    "finish",
    { ...args, ...outcome },
    clock(),
  );
  return final === "accepted"
    ? "accepted"
    : (outcome.error ?? final ?? "unknown");
}

export async function testReminder(
  config: PushConfig,
  user: string,
  device: string,
  clock: Clock = () => new Date(),
  transport: typeof fetch = pushTransport,
) {
  if (!allowed(config, user)) return false;
  return (await deliver(config, user, clock, transport, device)) === "accepted";
}

export async function dispatch(
  config: PushConfig,
  clock: Clock = () => new Date(),
  transport: typeof fetch = pushTransport,
) {
  const counters: Record<string, number> = {};
  if (config.mode === "off") return { disabled: 1 };
  const db = admin();
  const { data, error } = await db.rpc("push_due", {
    p_now: clock().toISOString(),
    p_dry: config.mode === "dry-run",
    p_allow: config.allow ?? undefined,
  });
  if (error) throw new Error("PUSH_BATCH");
  const ids = z.array(z.uuid()).max(40).parse(data);
  await Promise.all(
    Array.from({ length: Math.min(8, ids.length) }, async () => {
      let user;
      while ((user = ids.pop())) {
        const code = await deliver(config, user, clock, transport).catch(
          () => "unavailable",
        );
        counters[code] = (counters[code] ?? 0) + 1;
      }
    }),
  );
  const diagnostic = await db.rpc("push_diagnostic", {
    p_mode: config.mode,
    p_counters: counters,
  });
  if (diagnostic.error) throw new Error("PUSH_HEALTH");
  return counters;
}

export async function openReminder(user: string, id: string, now = new Date()) {
  if (!z.uuid().safeParse(id).success) return "/app";
  const row = await step<{ category: Topic | "test"; event: string }>(
    user,
    "click",
    { id },
    now,
  );
  if (!row) return "/app";
  if (row.category === "test") return "/app/parametres";
  if (!topics.includes(row.category)) return "/app";
  const facts = await readFacts(user, now);
  if (!facts) return "/app";
  const path = resolveReminder(facts, now, row.category, row.event);
  if (
    !/^\/app(?:\/(?:debrief|entrainement(?:#examen)?|progression|videos\?id=paco-app-\d{2,}))?$/.test(
      path,
    )
  )
    return "/app";
  return path;
}
