"use client";
import { createContext, useContext, type ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Play } from "lucide-react";
import { activitySuggestion } from "@/app/app/videos/activity";
import { useCatalogue } from "@/app/app/videos/useCatalogue";
import { Recap } from "@/components/Recap";
import {
  coverageExercise,
  coverageTargets,
  type CoverageKind,
} from "@/lib/library/coverage";
import type { VideoCard } from "@/lib/videos";
import styles from "./activity-video.module.css";

type Activity = { kind: CoverageKind; id: string };
const SharedCatalogue = createContext<VideoCard[] | null>(null);

// A group of cards (exam notes, oral review) makes one scoped catalogue
// request. No global cache survives navigation or a change of student.
export function ActivityVideos({ children }: { children: ReactNode }) {
  const catalogue = useCatalogue();
  return (
    <SharedCatalogue.Provider value={catalogue?.videos ?? []}>
      {children}
    </SharedCatalogue.Provider>
  );
}

function RelatedVideo({ kind, id }: Activity) {
  const shared = useContext(SharedCatalogue);
  const own = useCatalogue(
    shared === null && coverageTargets(kind, id).length > 0,
  );
  const video = activitySuggestion(kind, id, shared ?? own?.videos ?? []);
  if (!video) return null;
  // Let the regular player recheck publication, access and the question /
  // correction split. Never request media or record a view on a suggestion.
  return (
    <Link href={video.href} prefetch={false} className={styles.card}>
      <span className={styles.icon}>
        <Play size={18} fill="currentColor" aria-hidden />
      </span>
      <span>
        <small>
          {video.label} avec Paco · {video.duration}
        </small>
        <strong>{video.title}</strong>
        {video.progress && (
          <progress
            aria-label="Progression dans la vidéo"
            {...video.progress}
          />
        )}
      </span>
      <ChevronRight size={20} aria-hidden />
    </Link>
  );
}

// This public film already accompanies the cyclist challenge on the home
// page. Here it stays opt-in and appears only after the learner's response.
function CyclistCorrection() {
  return (
    <details className={styles.film}>
      <summary>Voir la correction en vidéo avec Paco · 26 s</summary>
      <video
        controls
        playsInline
        preload="none"
        poster="/monmono/poster.jpg"
        src="/monmono/reel.mp4"
        aria-label="Tourner à droite en présence d’un cycliste"
      >
        <track
          kind="captions"
          src="/monmono/reel.vtt"
          srcLang="fr"
          label="Français"
        />
      </video>
      <small>
        Les{" "}
        <a
          href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000041765693"
          target="_blank"
          rel="noreferrer"
        >
          135 €
        </a>{" "}
        correspondent à l’amende forfaitaire dans{" "}
        <a
          href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000039278135"
          target="_blank"
          rel="noreferrer"
        >
          ce cas précis
        </a>
        .
      </small>
    </details>
  );
}

export function ActivityVideo({ kind, id }: Activity) {
  return (
    <>
      <Recap kind={kind} id={id} />
      {coverageExercise(kind, id) === "cycliste" ? (
        <CyclistCorrection />
      ) : (
        <RelatedVideo kind={kind} id={id} />
      )}
    </>
  );
}
