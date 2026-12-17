import { availability } from "@/lib/ai/costs";
import { withUsageBudget } from "@/lib/ai/coach-budget";
import { z } from "zod";
import { proofHeaders, ProviderIssue } from "@/lib/ai/issues";
import { audioConfig, inspectAudio, transcribe } from "@/lib/ai/audio";
import { authorized, consent, failure, json, reserve } from "@/lib/ai/server";
import { boundedBody, InvalidInput } from "@/lib/ai/request";
import { AccessError, getPlan, permissions } from "@/lib/access";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  return authorized(req, async (account) => {
    const config = audioConfig();
    const rights = permissions(await getPlan(account.userId));
    if (
      !(await consent(account)) ||
      !rights.voice ||
      !rights.perMinute ||
      !config ||
      !(await availability()).audio
    ) {
      return failure("Transcription indisponible. Tu peux écrire ton récit.");
    }
    return json(config.limits);
  });
}

export async function POST(req: Request) {
  return authorized(req, async (account) => {
    const snapshot = await consent(account);
    if (
      req.headers.get("x-student") !== account.userId ||
      !snapshot?.data.profile.ready
    ) {
      return failure("Vérifie ton compte et tes préférences IA.", 403);
    }
    const rights = permissions(await getPlan(account.userId));
    if (!rights.voice || !rights.perMinute)
      return failure("Dictée indisponible.", 403);
    const config = audioConfig();
    if (!config) throw new ProviderIssue("configuration");
    if (!(await availability()).audio)
      return failure("Transcription indisponible. Tu peux écrire ton récit.");
    const requestId = z
      .uuid()
      .nullable()
      .safeParse(req.headers.get("x-paco-request"));
    if (!requestId.success) throw new InvalidInput();
    const body = await boundedBody(
      req,
      config.limits.bytes + 8192,
      "multipart/form-data",
    );
    const audio = await body
      .formData()
      .then((form) => {
        const file = form.get("audio");
        if (!(file instanceof File) || [...form].length !== 1)
          throw new InvalidInput();
        return inspectAudio(file, config.limits);
      })
      .catch(() => null);
    if (!audio) throw new InvalidInput();
    const usage = await reserve(
      account.userId,
      "transcribe",
      requestId.data ?? undefined,
      new Uint8Array(await audio.data.arrayBuffer()),
    );
    try {
      const verify = async () => {
        req.signal.throwIfAborted();
        const [current, plan] = await Promise.all([
          consent(account),
          getPlan(account.userId),
        ]);
        const rights = permissions(plan);
        if (
          !rights.voice ||
          !rights.perMinute ||
          !current ||
          current.revision !== snapshot.revision ||
          plan !== usage.plan
        )
          throw new AccessError(
            403,
            "Tes droits ou tes préférences ont changé. Vérifie ton compte.",
          );
        req.signal.throwIfAborted();
      };
      await verify();
      const text = await withUsageBudget(usage, () =>
        transcribe(audio, config, req.signal),
      );
      await verify();
      await usage.commit(Math.ceil(audio.duration));
      return json({ text }, 200, proofHeaders("transcribe", config.model));
    } catch (e) {
      await usage.release();
      throw e;
    }
  });
}
