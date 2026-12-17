import "server-only";
import { generateText } from "ai";
import { validReply } from "../vocal/answer";
import { asIssue, ProviderIssue } from "./issues";
import { metered } from "./metered";
import { noSource } from "./safety";

class UnsafeAnswer extends ProviderIssue {
  constructor() {
    super("invalid_output");
  }
}

// "direct" describes one browser → server turn. The server uses the same
// Gateway identity and text policy as chat, charged to the voice operation.
export async function directReply(
  system: string,
  prompt: string,
  signal: AbortSignal,
  automatic = false,
) {
  // A UTF-8 byte per token is a conservative upper bound for text BPE.
  // Reserve extra room for framing, and reject oversize histories up front.
  const maxInput =
    Buffer.byteLength(JSON.stringify({ system, prompt }), "utf8") + 2048;
  if (maxInput > 24_000) throw new ProviderIssue("configuration");
  const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  try {
    return await metered(
      "chat",
      { signal: abortSignal, maxInput, maxOutput: 120 },
      async ({ gateway, route, providerOptions, capture }) => {
        const result = await generateText({
          model: gateway.languageModel(route.model),
          maxOutputTokens: 120,
          system,
          prompt,
          abortSignal,
          providerOptions,
          maxRetries: 0,
          onWarning: () => {},
          telemetry: {
            isEnabled: false,
            recordInputs: false,
            recordOutputs: false,
          },
        });
        await capture(result);
        abortSignal.throwIfAborted();
        const answer = result.text.trim().normalize("NFC");
        if (result.finishReason !== "stop" || !answer)
          throw new ProviderIssue("invalid_output");
        if (!validReply(answer, automatic)) throw new UnsafeAnswer();
        return answer;
      },
    );
  } catch (error) {
    // A rejected answer remains a billed attempt. Never synthesize its text.
    if (error instanceof UnsafeAnswer) return noSource;
    throw asIssue(error);
  }
}
