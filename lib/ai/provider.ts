import "server-only";
import { createGateway } from "@ai-sdk/gateway";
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
import { resolveGateway } from "./config";
import { directOptions } from "./direct";
import { asIssue, ProviderIssue } from "./issues";
import type { Candidate } from "./revision";
import { instructions } from "./prompts";

export { gatewaySettings } from "./config";
type Context = ReturnType<typeof context>;

function options(feature: "chat" | "analysis", signal: AbortSignal) {
  const config = resolveGateway(feature);
  const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
  if (config.provider === "openai") return directOptions(config, abortSignal);
  // Undefined apiKey lets the SDK resolve the deployment's own OIDC identity.
  // An inference response, not the public list of models, determines access.
  const gateway = createGateway({
    apiKey: config.apiKey,
    fetch: (input, init) =>
      fetch(input, {
        ...init,
        signal: abortSignal,
        cache: "no-store",
        redirect: "error",
      }),
  });
  return {
    model: gateway(config.model),
    abortSignal,
    maxRetries: 0,
    onWarning: () => {},
    telemetry: { isEnabled: false, recordInputs: false, recordOutputs: false },
    providerOptions: {
      gateway: {
        disallowPromptTraining: true,
        zeroDataRetention: true,
        ...(feature === "analysis" && { has: ["structured-output"] }),
      },
    },
  };
}

export async function chat(
  ctx: Context,
  text: string,
  signal: AbortSignal,
  catalogue: Candidate[] = [],
) {
  const request = options("chat", signal);
  const result = streamText({
    ...request,
    streamRetries: 0,
    maxOutputTokens: 450,
    system: instructions("chat"),
    prompt: JSON.stringify({
      contexte: ctx,
      question: redact(text),
      activités: catalogue.map((c) => c.titre),
    }),
    onError: () => {}, // The stream consumer handles errors without logging payloads.
  });
  async function* textStream() {
    try {
      for await (const part of result.fullStream) {
        if (part.type === "error") throw asIssue(part.error);
        if (part.type === "text-delta") yield part.text;
      }
      request.abortSignal.throwIfAborted();
    } catch (error) {
      throw asIssue(error);
    }
  }
  return { result, source: textStream() };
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
    const result = await generateText({
      ...options("analysis", signal),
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
    return {
      analysis: validate(() =>
        validateAnalysis(result.output, story, ctx.gearbox, catalogue),
      ),
      tokens: result.totalUsage.totalTokens,
    };
  } catch (error) {
    throw asIssue(error);
  }
}

export async function gradeOral(input: OralInput, signal: AbortSignal) {
  const caution = guard(input.answer);
  if (caution?.stop || caution?.rejected)
    throw new ProviderIssue("invalid_output");
  try {
    const result = await generateText({
      ...options("analysis", signal),
      maxOutputTokens: 700,
      system: instructions("oral"),
      prompt: JSON.stringify({ ...input, answer: redact(input.answer) }),
      output: Output.object({ schema: oralOutput }),
    });
    return {
      grade: validate(() => validateOral(result.output, input)),
      tokens: result.totalUsage.totalTokens,
    };
  } catch (error) {
    throw asIssue(error);
  }
}
