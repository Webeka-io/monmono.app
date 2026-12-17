import { legacySchema } from "@/lib/billing/policy";
import { availability } from "@/lib/ai/costs";
import { audioConfig } from "@/lib/ai/audio-config";
import { gatewaySettings } from "@/lib/ai/config";
import { authorized, consent, json } from "@/lib/ai/server";
import { getPlan, permissions } from "@/lib/access";

// Technical availability only. A visit must not trigger a paid inference.
export async function GET(req: Request) {
  return authorized(req, async (account) => {
    const rights = permissions(await getPlan(account.userId));
    const budget = await availability();
    const analysis = budget.text && !!gatewaySettings("analysis");
    const status = (configured: boolean, allowed: boolean, limit: number) => ({
      configured,
      allowed,
      enabled: limit > 0 && rights.perMinute > 0,
    });
    return json({
      consent: !!(await consent(account)),
      chat: status(
        budget.text && !!gatewaySettings("chat"),
        true,
        rights.chatLimit,
      ),
      analysis: status(analysis, true, rights.analysisLimit),
      oral: status(
        analysis && !legacySchema(),
        rights.exam,
        rights.analysisLimit,
      ),
      transcribe: status(
        budget.audio && !!audioConfig(),
        rights.voice,
        rights.transcribeLimit,
      ),
    });
  });
}
