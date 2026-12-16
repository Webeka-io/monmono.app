import "server-only";
import { createGateway } from "@ai-sdk/gateway";
import { generateText, Output, streamText } from "ai";
import { z } from "zod";
import {
  analysisOutput,
  validateAnalysis,
  reflectionExercises,
} from "./schema";
import { chatInstructions, redact, systemPrompt } from "./safety";
import type { context } from "./context";

type Context = ReturnType<typeof context>;

export function gatewaySettings(feature: "chat" | "analysis") {
  const config = z
    .object({
      apiKey: z.string().trim().min(1),
      model: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
    })
    .safeParse({
      apiKey: process.env.AI_GATEWAY_API_KEY,
      model:
        feature === "chat"
          ? process.env.PACO_CHAT_MODEL
          : process.env.PACO_ANALYSIS_MODEL,
    });
  return config.success ? config.data : null;
}

async function options(feature: "chat" | "analysis", signal: AbortSignal) {
  const config = gatewaySettings(feature);
  if (!config) throw new Error("missing_config");
  const abortSignal = AbortSignal.any([signal, AbortSignal.timeout(35_000)]);
  const gateway = createGateway({
    apiKey: config.apiKey,
    fetch: (input, init) =>
      fetch(input, { ...init, signal: abortSignal, cache: "no-store" }),
  });
  const info = await gateway.getAvailableModels();
  if (
    !info.models.some(
      (m) =>
        m.id === config.model && (!m.modelType || m.modelType === "language"),
    )
  ) {
    throw new Error("missing_model");
  }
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

export async function chat(ctx: Context, text: string, signal: AbortSignal) {
  return streamText({
    ...(await options("chat", signal)),
    streamRetries: 0,
    maxOutputTokens: 450,
    system: chatInstructions,
    prompt: JSON.stringify({ contexte: ctx, question: redact(text) }),
    onError: () => {}, // Errors are handled upstream without logging payloads.
  });
}

export async function analyze(
  ctx: Context,
  text: string,
  clarification: string | undefined,
  signal: AbortSignal,
) {
  const story = redact(text) + "\n" + redact(clarification || "");
  const catalog = reflectionExercises
    .filter((e) => e.gearbox === "all" || e.gearbox === ctx.gearbox)
    .map((e) => ({ id: e.id, theme: e.skill, titre: e.title }));
  const result = await generateText({
    ...(await options("analysis", signal)),
    maxOutputTokens: 1100,
    system:
      systemPrompt +
      `
Extrais uniquement les observations explicites du récit actuel. Pour chaque observation, recopie une citation exacte du récit, avec sa provenance. Les réussites et difficultés exprimées par l'élève ont la source student. Les retours du moniteur ont la source reported et restent séparés. En cas de doute sur la compétence, mets null. Le contexte sert uniquement à adapter la proposition. Ne donne pas de règle ou de chiffre. Si une précision essentielle manque, propose une seule question. Utilise null ou une liste vide pour tout élément inconnu. Choisis au plus un exercice dans le catalogue fourni.`,
    prompt: JSON.stringify({ contexte: ctx, récit: story, catalogue: catalog }),
    output: Output.object({ schema: analysisOutput }),
  });
  return {
    analysis: validateAnalysis(result.output, story, ctx.gearbox),
    tokens: result.totalUsage.totalTokens,
  };
}
