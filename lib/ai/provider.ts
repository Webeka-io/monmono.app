import "server-only";
import { generateText, Output, streamText } from "ai";
import { z } from "zod";
import {
  analysisOutput,
  validateAnalysis,
  oralOutput,
  validateOral,
  type OralInput,
} from "./schema";
import { guard, redact } from "./safety";
import type { context } from "./context";
import { attempt, metered } from "./metered";
import { asIssue, ProviderIssue } from "./issues";
import type { Candidate } from "./revision";
import { instructions } from "./prompts";

export { gatewaySettings } from "./config";
type Context = ReturnType<typeof context>;

function options(
  request: ReturnType<typeof attempt>,
  abortSignal: AbortSignal,
) {
  return {
    model: request.gateway.languageModel(request.route.model),
    abortSignal,
    maxRetries: 0,
    onWarning: () => {},
    telemetry: { isEnabled: false, recordInputs: false, recordOutputs: false },
    providerOptions: request.providerOptions,
    onStepEnd: request.capture,
  };
}

export async function chat(
  ctx: Context,
  text: string,
  signal: AbortSignal,
  catalogue: Candidate[] = [],
) {
  const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
  const request = attempt("chat", { signal: abortSignal, maxOutput: 450 });
  const result = streamText({
    ...options(request, abortSignal),
    streamRetries: 0,
    maxOutputTokens: 450,
    system: instructions("chat"),
    prompt: JSON.stringify({
      contexte: ctx,
      question: redact(text),
      activités: catalogue.map((c) => c.titre),
    }),
    onError: ({ error }) => request.errorEvidence(error),
  });
  async function* textStream() {
    let completed = false;
    try {
      for await (const part of result.fullStream) {
        if (part.type === "error") {
          await request.errorEvidence(part.error);
          throw asIssue(part.error);
        }
        if (part.type === "abort") throw new ProviderIssue("timeout");
        if (part.type === "finish-step") await request.capture(part);
        else if (
          part.type === "start-step" ||
          ("providerMetadata" in part && part.providerMetadata)
        )
          await request.capture(part, true);
        if (part.type === "text-delta") yield part.text;
      }
      abortSignal.throwIfAborted();
      if ((await result.finishReason) !== "stop")
        throw new ProviderIssue("invalid_output");
      completed = true;
    } catch (error) {
      throw asIssue(error);
    } finally {
      if (!completed) await request.finish(false);
    }
  }
  return { result, source: textStream(), finish: request.finish };
}

function validate<T>(read: () => T) {
  try {
    return read();
  } catch {
    throw new ProviderIssue("invalid_output");
  }
}

export async function analyze(
  ctx: Context,
  text: string,
  clarification: string | undefined,
  signal: AbortSignal,
  catalogue: Candidate[],
) {
  const story = text + "\n" + (clarification || "");
  try {
    const ids = catalogue.map((c) => c.id);
    // Keep revision in the same billed generation as debrief. The model
    // receives only eligible identifiers and titles, never a correction.
    const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
    return await metered(
      "analysis",
      { signal: abortSignal, maxOutput: 1400 },
      async (request) => {
        const result = await generateText({
          ...options(request, abortSignal),
          maxOutputTokens: 1400,
          system: instructions("analysis", "revision"),
          prompt: JSON.stringify({
            contexte: ctx,
            récit: redact(text),
            précision: redact(clarification || ""),
            catalogue,
          }),
          output: Output.object({
            schema: analysisOutput.extend({
              exerciseId: ids.length
                ? z.enum(ids as [string, ...string[]]).nullable()
                : z.null(),
            }),
          }),
        });
        await request.capture(result);
        if (result.finishReason !== "stop")
          throw new ProviderIssue("invalid_output");
        return {
          analysis: validate(() =>
            validateAnalysis(result.output, story, ctx.gearbox, catalogue),
          ),
          tokens: result.totalUsage.totalTokens,
        };
      },
    );
  } catch (error) {
    throw asIssue(error);
  }
}

export async function gradeOral(input: OralInput, signal: AbortSignal) {
  const caution = guard(input.answer);
  if (caution?.stop || caution?.rejected)
    throw new ProviderIssue("invalid_output");
  try {
    const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
    return await metered(
      "analysis",
      { signal: abortSignal, maxOutput: 700 },
      async (request) => {
        const result = await generateText({
          ...options(request, abortSignal),
          maxOutputTokens: 700,
          system: instructions("oral"),
          prompt: JSON.stringify({ ...input, answer: redact(input.answer) }),
          output: Output.object({ schema: oralOutput }),
        });
        await request.capture(result);
        if (result.finishReason !== "stop")
          throw new ProviderIssue("invalid_output");
        return {
          grade: validate(() => validateOral(result.output, input)),
          tokens: result.totalUsage.totalTokens,
        };
      },
    );
  } catch (error) {
    throw asIssue(error);
  }
}
