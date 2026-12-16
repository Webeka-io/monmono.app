import { audioConfig } from "@/lib/ai/audio";
import { gatewaySettings } from "@/lib/ai/config";
import { authorized, consent, json } from "@/lib/ai/server";
import { getPlan, permissions } from "@/lib/access";

// Technical availability only. A visit must not trigger a paid inference.
export async function GET(req: Request) {
  return authorized(req, async (account) => {
    const rights = permissions(await getPlan(account.userId));
    const analysis = !!gatewaySettings("analysis");
    const status = (configured: boolean, allowed: boolean, daily: number) => ({
      configured,
      allowed,
      enabled: daily > 0 && rights.perMinute > 0,
    });
    return json({
      consent: !!(await consent(account)),
      chat: status(!!gatewaySettings("chat"), true, rights.chatLimit),
      analysis: status(analysis, true, rights.analysisLimit),
      oral: status(analysis, rights.exam, rights.analysisLimit),
      transcribe: status(!!audioConfig(), rights.voice, rights.transcribeLimit),
    });
  });
}
