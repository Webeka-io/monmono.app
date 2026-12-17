import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { generateText } from "ai";
import { measure } from "./costs";
import { reserveOpenAI } from "./coach-budget";
import { resolveGateway } from "./config";
import { asIssue, ProviderIssue } from "./issues";

type DirectConfig = Extract<
  ReturnType<typeof resolveGateway>,
  { provider: "openai" }
>;

const baseURL = "https://api.openai.com/v1";

// Apply the ceiling to the SDK's final wire payload, including the complete
// structured-output schema. Counting UTF-8 bytes overstates BPE input tokens.
// Add room for message framing, then charge the entire possible completion.
// Standard gpt-4.1-mini input/output rates are $0.40 and $1.60 per million.
function ceiling(body: string, voice: boolean) {
  const request = JSON.parse(body);
  const output = request.max_tokens;
  const amount = Math.ceil(
    ((Buffer.byteLength(body, "utf8") + 1024) * 4 + output * 16) / 10,
  );
  if (
    request.model !== "gpt-4.1-mini" ||
    request.store !== false ||
    request.service_tier !== "default" ||
    request.tools ||
    request.max_completion_tokens !== undefined ||
    !Number.isSafeInteger(output) ||
    output < 1 ||
    output > (voice ? 120 : 1400) ||
    amount > (voice ? 10_000 : 50_000)
  )
    throw new ProviderIssue("configuration");
  return amount;
}

export function directOptions(
  config: DirectConfig,
  abortSignal: AbortSignal,
  voice = false,
) {
  const provider = createOpenAI({
    baseURL,
    apiKey: config.apiKey,
    organization: config.organization,
    fetch: async (url, init) => {
      if (
        String(url) !== baseURL + "/chat/completions" ||
        init?.method !== "POST" ||
        typeof init.body !== "string"
      )
        throw new ProviderIssue("configuration");
      abortSignal.throwIfAborted();
      const id = await reserveOpenAI("text", ceiling(init.body, voice));
      abortSignal.throwIfAborted();
      return measure(
        id,
        await fetch(url, {
          ...init,
          signal: abortSignal,
          cache: "no-store",
          redirect: "error",
        }),
      );
    },
  });
  return {
    model: provider.chat(config.model),
    abortSignal,
    maxRetries: 0,
    onWarning: () => {},
    telemetry: { isEnabled: false, recordInputs: false, recordOutputs: false },
    providerOptions: {
      openai: { store: false, strictJsonSchema: true, serviceTier: "default" },
    },
  };
}

export async function directReply(
  system: string,
  prompt: string,
  signal: AbortSignal,
) {
  const config = resolveGateway("chat");
  if (config.provider !== "openai") throw new ProviderIssue("configuration");
  try {
    const deadline = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
    const result = await generateText({
      ...directOptions(config, deadline, true),
      maxOutputTokens: 120,
      system,
      prompt,
    });
    deadline.throwIfAborted();
    if (result.finishReason !== "stop" || !result.text.trim())
      throw new ProviderIssue("invalid_output");
    return result.text.trim();
  } catch (error) {
    throw asIssue(error);
  }
}
