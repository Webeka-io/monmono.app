import { voiceId } from "../worker/engine";

export const voicePlan = {
  status: "active",
  character_count: 12,
  character_limit: 100,
  can_extend_character_limit: true,
  allowed_to_extend_character_limit: false,
  max_credit_limit_extension: 0,
  max_character_limit_extension: 0,
  current_overage: { amount: "0.00", currency: "usd" },
};
export const voiceInfo = { voice_id: voiceId, is_owner: true, sharing: null };
export const voiceRates = {
  model_id: "eleven_multilingual_v2",
  can_do_text_to_speech: true,
  model_rates: { character_cost_multiplier: 1 },
};
export const subscriptionUrl = "https://api.elevenlabs.io/v1/user/subscription";
export const voiceUrl = "https://api.elevenlabs.io/v1/voices/" + voiceId;
export const modelsUrl = "https://api.elevenlabs.io/v1/models";
export function readVoice(url: string | URL | Request) {
  switch (String(url)) {
    case subscriptionUrl:
      return Response.json(voicePlan);
    case voiceUrl:
      return Response.json(voiceInfo);
    case modelsUrl:
      return Response.json([voiceRates]);
    default:
      throw Error("Requête inattendue");
  }
}
