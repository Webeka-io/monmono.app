import "server-only";
import catalogue from "./published.json";
export const { episodes, series } = catalogue;
const steps = new Map(episodes.flatMap((e) => e.steps).map((s) => [s.id, s]));
export function publicClip(id: string, phase: string) {
  const step = steps.get(id);
  if (!step || (phase !== "correction" && phase !== "question")) return null;
  const clip = step[phase];
  return {
    ...clip,
    src:
      "https://rnlcflixvukjyrkcpqof.supabase.co/storage/v1/object/public/paco-lecons-v5/" +
      clip.hash +
      ".mp4",
  };
}
