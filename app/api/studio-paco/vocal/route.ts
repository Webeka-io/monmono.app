import { coachCounters, voiceBudgetAvailable } from "@/lib/ai/coach-budget";
import { privateHeaders } from "@/app/auth/config";
import { authorize, fail } from "@/lib/studio/admin";
import { voiceAdmin, voiceBudget, voiceLimits } from "@/lib/vocal/ledger";
import { offer, realVoiceReady, voiceMode } from "@/lib/vocal/policy";
import { privateCounters, voiceAction, type VoiceSummary } from "./data";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const { userId } = await authorize(req, true);
    const action = await voiceAction(req, userId);
    const budget = voiceBudget();
    // Even when configuration is invalid, an admin must be able to stop
    // access and inspect historical commitments. SQL rechecks their role.
    const dashboard = privateCounters(await voiceAdmin(userId, budget, action));
    const { monthly, daily } = voiceLimits();
    const result: VoiceSummary = {
      dashboard,
      monthly,
      daily,
      premiumReserve: budget
        ? budget.base + budget.perSecond * offer.premium
        : null,
      mode: voiceMode(),
      ready: realVoiceReady() && (await voiceBudgetAvailable()),
      direct:
        process.env.PACO_COACH_MAX_USD_CENTS ||
        process.env.PACO_VOICE_MAX_CREDITS
          ? await coachCounters().catch(() => null)
          : undefined,
      checkedAt: new Date().toISOString(),
    };
    return Response.json(result, { headers: privateHeaders });
  } catch (error) {
    return fail(error);
  }
}
