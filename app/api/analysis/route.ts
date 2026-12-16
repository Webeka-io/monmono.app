import { context } from "@/lib/ai/context";
import { analyze, gatewaySettings } from "@/lib/ai/provider";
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
    if (!gatewaySettings("analysis"))
      return failure(
        "Analyse IA indisponible. Relis et complète ton bilan manuellement.",
      );
    const usage = await reserve(userId, "analysis");
    try {
      const ctx = context(snapshot.data, snapshot.revision, []);
      const { analysis, tokens } = await analyze(
        ctx,
        text,
        clarification,
        req.signal,
      );
      await usage.commit(tokens);
      return json(analysis);
    } catch (error) {
      await usage.release();
      throw error;
    }
  });
}
