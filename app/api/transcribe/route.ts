import { z } from "zod";
import { proofHeaders, ProviderIssue } from "@/lib/ai/issues";
import { audioConfig, inspectAudio, transcribe } from "@/lib/ai/audio";
import { authorized, consent, failure, json, reserve } from "@/lib/ai/server";
import { boundedBody, InvalidInput } from "@/lib/ai/request";
import { getPlan } from "@/lib/access";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(req: Request) {
  return authorized(req, async (account) => {
    const config = audioConfig();
    if (
      !(await consent(account)) ||
      (await getPlan(account.userId)) === "free" ||
      !config
    ) {
      return failure("Transcription indisponible. Tu peux écrire ton récit.");
    }
    return json(config.limits);
  });
}

export async function POST(req: Request) {
  return authorized(req, async (account) => {
    if (
      req.headers.get("x-student") !== account.userId ||
      !(await consent(account))
    ) {
      return failure("Vérifie ton compte et tes préférences IA.", 403);
    }
    const config = audioConfig();
    if (!config)
      throw new ProviderIssue(
        process.env.OPENAI_API_KEY ? "model" : "configuration",
      );
    const requestId = z
      .uuid()
      .nullable()
      .safeParse(req.headers.get("x-paco-request"));
    if (!requestId.success) throw new InvalidInput();
    const usage = await reserve(
      account.userId,
      "transcribe",
      requestId.data ?? undefined,
    );
    try {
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
      if (!(await consent(account))) throw new InvalidInput();
      const text = await transcribe(audio, config, req.signal);
      await usage.commit(Math.ceil(audio.duration));
      return json({ text }, 200, proofHeaders("transcribe", config.model));
    } catch (e) {
      await usage.release();
      throw e;
    }
  });
}
