import { replyBalance, replyConfigured } from "@/lib/voice-offer";
import { authorizedReply, mockReply } from "@/lib/vocal/reply-access";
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
    const includeReplies = req.headers.get("x-paco-replies") === "1";
    const [summary, budget, replies] = await Promise.all([
      quotaSummary(account),
      availability(),
      includeReplies
        ? Promise.all([
            replyBalance(userId),
            replyConfigured(userId).catch(() => false),
          ])
            .then(([balance, configured]) => ({ ...balance, configured }))
            .catch(() => null)
        : undefined,
    ]);
    summary.chat.configured = budget.text && !!gatewaySettings("chat");
    summary.analysis.configured = budget.text && !!gatewaySettings("analysis");
    summary.transcribe.configured = budget.audio && !!audioConfig();
    // Let the thread explain text-only service without reading private
    // balances, reserving a voice credit or issuing a second status query.
    const replyAudio =
      mockReply() || (budget.reply === true && authorizedReply(userId));
    return json({ ...summary, replyAudio, replies });
  });
}
