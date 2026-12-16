"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { DebriefReview } from "@/components/DebriefReview";
import { useStudent } from "@/components/Student";
import type { Draft, Lesson } from "@/lib/coach";
import {
  voiceSummary,
  voiceConfirmation,
  voiceOptions,
  suggest,
} from "@/lib/vocal/summary";

type Props = { lines: string[]; draft?: Draft; onClose: () => void };

export default function VoiceReview({ lines, draft, onClose }: Props) {
  const { data, attempts, revision, plan, save, busy } = useStudent();
  const router = useRouter();
  // Freeze the source revision and ID. A retry of the same validation reuses
  // the same lesson, even if the response to the first write was lost.
  const [initial] = useState(() => {
    const options = voiceOptions(data, attempts, plan, draft);
    return {
      options,
      revision,
      ...voiceSummary(lines, options, crypto.randomUUID()),
    };
  });
  const [lesson, set] = useState(initial.lesson);
  const [message, warn] = useState("");
  const [replace, accept] = useState(false);
  const [pending, wait] = useState(false);
  const lock = useRef(false);
  const { options, unassigned } = initial;
  const prior = options.draft;
  const long = [
    lesson.work,
    lesson.success,
    lesson.difficulty,
    lesson.feedback,
    lesson.feeling,
  ].some((value) => value.length > 2000);
  function edit(next: Lesson) {
    // The shared editor invalidates the old activity when its premise changes.
    // Refresh only that suggestion, never a manually cleared or edited goal.
    set(
      lesson.difficulty !== next.difficulty && !next.skill
        ? suggest(next, options)
        : next,
    );
    warn("");
  }
  async function confirm() {
    if (lock.current || busy) return;
    if (initial.revision !== revision) {
      warn(
        "Le suivi a changé pendant la relecture. Copie tes modifications puis actualise la page.",
      );
      return;
    }
    const result = voiceConfirmation(data, lesson, options, replace);
    if ("error" in result) {
      warn(result.error);
      return;
    }
    lock.current = true;
    wait(true);
    const saved = await save(result.data, "debrief", result.draft.lesson.id);
    if (saved) {
      onClose();
      router.replace("/app");
      return;
    }
    lock.current = false;
    wait(false);
    warn(
      "Bilan non enregistré. Garde cette page ouverte et vérifie ta connexion. Si ton suivi a changé sur un autre appareil, copie tes modifications puis actualise la page.",
    );
  }
  return (
    <div className="stack">
      <p>
        Relis tes mots et corrige les passages mal compris. Seuls les champs que
        tu valides seront ajoutés à ton suivi.
      </p>
      {initial.requestedGoal && lesson.goal === initial.requestedGoal && (
        <p className="quote">
          Tu as proposé cet objectif · {initial.requestedGoal}
        </p>
      )}
      {prior?.story && (
        <details className="panel">
          <summary>Revoir mon récit écrit</summary>
          <p className="tw:whitespace-pre-wrap">{prior.story}</p>
        </details>
      )}
      {unassigned.length > 0 && (
        <details className="panel">
          <summary>À replacer ou à reformuler · {unassigned.length}</summary>
          <p>
            Ces passages ne seront pas enregistrés. Tu peux reprendre les
            éléments utiles dans les champs du bilan.
          </p>
          {unassigned.map((line, i) => (
            <p key={i} className="quote">
              {line}
            </p>
          ))}
        </details>
      )}
      {long && (
        <p role="alert">
          Un champ dépasse 2 000 caractères. Raccourcis-le avant de valider. Le
          texte complet est encore visible.
        </p>
      )}
      {!lesson.date && (
        <div className="quote stack">
          <p>Quelle était la date de ta leçon ?</p>
          <button
            type="button"
            className="link"
            onClick={() => edit({ ...lesson, date: options.day })}
          >
            Aujourd’hui
          </button>
        </div>
      )}
      <fieldset
        className="stack tw:min-w-0 tw:border-0 tw:m-0 tw:p-0"
        disabled={pending}
        aria-busy={pending}
      >
        <DebriefReview lesson={lesson} onChange={edit} />
        {plan === "free" && lesson.skill && (
          <label>
            Question à poser à mon moniteur
            <textarea
              maxLength={2000}
              value={lesson.question}
              rows={2}
              onChange={(event) =>
                edit({ ...lesson, question: event.target.value })
              }
            />
          </label>
        )}
        {prior && (
          <label>
            <input
              type="checkbox"
              checked={replace}
              onChange={(event) => accept(event.target.checked)}
            />
            Je remplace mon brouillon par ce bilan à la validation. En
            abandonnant, je garde mon brouillon.
          </label>
        )}
        {message && (
          <p role="alert" className="panel">
            {message}
          </p>
        )}
        <button
          type="button"
          className="primary"
          disabled={pending || busy || long}
          onClick={confirm}
        >
          <Check size={18} aria-hidden />
          {pending ? "Enregistrement…" : "Valider mon bilan"}
        </button>
        <button type="button" className="link" onClick={onClose}>
          Abandonner
        </button>
      </fieldset>
    </div>
  );
}
