import { quotasOffline } from "@/lib/billing/policy";
import { availability } from "@/lib/ai/costs";
import { quotaSummary } from "@/lib/access";
import { audioConfig } from "@/lib/ai/audio-config";
import { gatewaySettings } from "@/lib/ai/config";
import { authorized, json, failure } from "@/lib/ai/server";

export const runtime = "nodejs";
export function GET(req: Request) {
  return authorized(req, async (account) => {
    const { userId } = account;
    if (req.headers.get("x-student") !== userId || new URL(req.url).search)
      return failure("Vérifie ton compte.", 403);
    if (quotasOffline()) return json({ available: false });
    const [summary, budget] = await Promise.all([
      quotaSummary(account),
      availability(),
    ]);
    summary.chat.configured = budget.text && !!gatewaySettings("chat");
    summary.analysis.configured = budget.text && !!gatewaySettings("analysis");
    summary.transcribe.configured = budget.audio && !!audioConfig();
    return json(summary);
  });
}
