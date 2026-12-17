import { withUsageBudget } from "@/lib/ai/coach-budget";
import { context } from "@/lib/ai/context";
import { suggestions } from "@/lib/ai/catalogue";
import { proofHeaders } from "@/lib/ai/issues";
import { resolveGateway } from "@/lib/ai/config";
import { analyze } from "@/lib/ai/provider";
import { readJson, InvalidInput } from "@/lib/ai/request";
import { guard } from "@/lib/ai/safety";
import { analysisInput } from "@/lib/ai/schema";
import { authorized, consent, failure, json, reserve } from "@/lib/ai/server";

export const maxDuration = 60;

export async function POST(req: Request) {
  return authorized(req, async (account) => {
    const input = analysisInput.safeParse(await readJson(req, 24_000));
    if (!input.success) throw new InvalidInput();
    const { userId, text, clarification } = input.data;
    const snapshot = await consent(account);
    if (!snapshot || account.userId !== userId)
      return failure("Vérifie ton compte et tes préférences IA.", 403);
    const caution = guard(text + " " + (clarification || ""));
    if (caution?.stop || caution?.rejected) return failure(caution.text, 422);
    const config = resolveGateway("analysis");
    const usage = await reserve(
      userId,
      "analysis",
      input.data.requestId,
      JSON.stringify([input.data.lessonId, text, clarification ?? ""]),
    );
    try {
      const ctx = context(
        snapshot.data,
        snapshot.revision,
        [],
        usage.plan !== "free",
      );
      const catalogue = await suggestions(
        account,
        usage.plan,
        snapshot.data,
        text + " " + (clarification || ""),
      );
      if ((await consent(account))?.revision !== snapshot.revision)
        throw new InvalidInput();
      const { analysis, tokens } = await withUsageBudget(usage, () =>
        analyze(ctx, text, clarification, req.signal, catalogue),
      );
      req.signal.throwIfAborted();
      if ((await consent(account))?.revision !== snapshot.revision)
        throw new InvalidInput();
      await usage.commit(tokens);
      return json(analysis, 200, proofHeaders("analysis", config.model));
    } catch (error) {
      await usage.release();
      throw error;
    }
  });
}
