import { z } from "zod";
import { readJson } from "@/lib/ai/request";
import { StudioError } from "@/lib/studio/db";
import type { VoiceDashboard } from "@/lib/vocal/ledger";

const command = z.union([
  z.strictObject({ action: z.literal("dashboard") }),
  z.strictObject({
    action: z.enum(["stop", "resume"]),
    confirmed: z.literal(true),
  }),
]);

export async function voiceAction(req: Request, userId: string) {
  if (new URL(req.url).search || req.headers.get("x-studio-user") !== userId)
    throw new StudioError("Session modifiée. Rechargez la page.", 403);
  return command.parse(await readJson(req, 256)).action;
}

// Expose only aggregate counters. No session identifiers, account information,
// conversation or provider diagnostics can pass through this boundary.
const units = z.int().nonnegative();
const counters = z.object({
  monthly: units,
  daily: units.nullable(),
  confirmed: units,
  reserved: units,
  estimated: units,
  available: units,
  seconds: z.object({ free: units, premium: units, pilot: units }),
  alerts: z.array(z.literal([80, 90, 100])),
  dayAlerts: z.array(z.literal([80, 90, 100])).optional(),
  stopped: z.boolean(),
  incident: z.boolean(),
  failures: units,
  pending: units,
  dayConfirmed: units,
  dayReserved: units,
});

export type VoiceSummary = {
  direct?: Awaited<
    ReturnType<typeof import("@/lib/ai/coach-budget").coachCounters>
  > | null;
  dashboard: VoiceDashboard;
  monthly: number | null;
  daily: number | null;
  premiumReserve: number | null;
  mode: "off" | "mock" | "test" | "live";
  ready: boolean;
  checkedAt: string;
};

export function privateCounters(input: VoiceDashboard): VoiceDashboard {
  const result = counters.safeParse(input);
  if (!result.success)
    throw new StudioError("Relevé vocal incomplet. Actualisez le budget.", 503);
  const data = result.data;
  const unique = (values: number[]) =>
    [...new Set(values)].sort((a, b) => a - b);
  return {
    ...data,
    alerts: unique(data.alerts),
    dayAlerts: unique(data.dayAlerts ?? []),
  };
}
