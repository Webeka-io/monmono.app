import { coveredVideo, type CoverageKind } from "@/lib/library/coverage";
import type { VideoCard } from "@/lib/videos";
import { catalogueUrl } from "./selection";

// Project only navigation data. In particular a recommendation does not
// serialize private goals, responses, playback URLs or version internals.
export function activitySuggestion(
  kind: CoverageKind,
  id: string,
  videos: readonly VideoCard[],
) {
  const video = coveredVideo(kind, id, videos);
  if (!video) return null;
  const seconds = Math.round(video.duration / 1000);
  return {
    href: catalogueUrl({ theme: video.skill }, video.id),
    title: video.title,
    label: video.seen
      ? "Revoir"
      : video.answered
        ? "Voir la correction"
        : video.position > 0
          ? "Reprendre"
          : "Regarder",
    duration:
      seconds < 60
        ? seconds + " s"
        : Math.floor(seconds / 60) +
          " min " +
          String(seconds % 60).padStart(2, "0") +
          " s",
    progress:
      !video.seen && video.position > 0
        ? { value: video.position, max: video.duration }
        : null,
  };
}
