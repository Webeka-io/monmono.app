import type { VoiceInfo } from "../vocal/types";
export function exhausted(info: VoiceInfo | undefined) {
  return info?.plan === "free" && info.remaining === 0 && info.ai && info.offer;
}
