"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Check, Save, Trash2 } from "lucide-react";
import { useStudent } from "@/components/Student";
import { Voice } from "@/components/Voice";
import {
  DebriefReview,
  followUpLabels,
  LessonDate,
  LessonObservations,
} from "@/components/DebriefReview";
import { today } from "@/lib/model";
import {
  activeGoal,
  clarify,
  decision,
  draftSchema,
  emptyLesson,
  giratoirePrompt,
  localReview,
  mergeLesson,
  perception,
  type Draft,
  type Lesson,
} from "@/lib/coach";
import { exercises, skillList } from "@/lib/catalog";
import { guard, parked } from "@/lib/ai/safety";
import { analysisOutput, type Analysis } from "@/lib/ai/schema";

const titles = {
  story: "Raconte ta leçon",
  clarify: "Un dernier détail",
  review: "Relis ton bilan",
};

function applySuggestions(
  lesson: Lesson,
  analysis: Analysis,
  story: string,
): Lesson {
  const skill = analysis.difficulties[0]?.skill || lesson.skill;
  const exercise = exercises.find(
    (ex) => ex.id === analysis.exerciseId && ex.skill === skill,
  );
  const quotes = (items: { text: string }[]) =>
    items
      .filter((item) => story.includes(item.text))
      .map((item) => item.text)
      .join("\n");
  return {
    ...lesson,
    skill,
    success: lesson.success || quotes(analysis.successes),
    difficulty: lesson.difficulty || quotes(analysis.difficulties),
    feedback: lesson.feedback || quotes(analysis.reportedFeedback),
    goal: (skill && analysis.proposedGoal) || lesson.goal,
    exerciseId: exercise?.id ?? lesson.exerciseId,
    question: (skill && analysis.nextLessonQuestion) || lesson.question,
  };
}

export default function DebriefPage() {
  const { data, userId, attempts, save, plan } = useStudent();
  const router = useRouter();
  const { profile } = data;
  const [draft, setDraft] = useState<Draft>(
    () =>
      data.draft ?? {
        step: "story",
        story: "",
        lesson: emptyLesson(crypto.randomUUID(), today()),
        prompt: "",
        clarification: "",
      },
  );
  const { step, story, lesson, prompt, clarification } = draft;
  const previous = activeGoal(data);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const answerField = useRef<HTMLTextAreaElement>(null);
  const { gearbox } = profile;
  const disabled =
    busy || !draftSchema.safeParse(draft).success || lesson.date > today();

  function edit(update: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...update }));
    setMessage("");
  }

  function editLesson(value: Lesson) {
    edit({ lesson: value });
  }

  async function next(update: Draft, notice = "") {
    setDraft(update);
    const ok = await save({ ...data, draft: update });
    setMessage(
      ok
        ? notice
        : "Brouillon non enregistré. Garde cette page ouverte et réessaie.",
    );
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  }

  async function analyze() {
    const local = localReview(lesson, story, gearbox, attempts);
    let review = local.lesson;
    let question = local.prompt;
    let notice = "";
    if (profile.ai && story.trim()) {
      try {
        const response = await fetch("/api/analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId, text: story, lessonId: lesson.id }),
          signal: AbortSignal.timeout(24000),
        });
        if (!response.ok) throw new Error("analysis");
        const result = analysisOutput.parse(await response.json());
        review = applySuggestions(local.lesson, result, story);
        question ||= result.clarifyingQuestion || "";
      } catch {
        notice =
          "L’analyse IA est indisponible. Voici un premier tri automatique à vérifier et à compléter.";
      }
    }
    await next(
      {
        ...draft,
        initial: lesson,
        lesson: review,
        step: question ? "clarify" : "review",
        prompt: question,
      },
      notice,
    );
  }

  async function proceed(answer = clarification) {
    if (disabled) return;
    if (guard([story, answer, lesson.followUp?.text].join(" "))?.stop) {
      setMessage(parked);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (step === "story") {
        await analyze();
      } else if (step === "clarify") {
        const edited = { ...draft, clarification: answer };
        await next({
          ...edited,
          step: "review",
          lesson: clarify(edited, gearbox, attempts),
        });
      } else {
        const confirmed =
          plan === "free" ? { ...lesson, exerciseId: null } : lesson;
        if (
          !confirmed.minutes &&
          !confirmed.followUp &&
          !confirmed.precision?.trim() &&
          ![
            confirmed.work,
            confirmed.success,
            confirmed.feedback,
            confirmed.difficulty,
            confirmed.goal,
            confirmed.feeling,
          ].some((value) => value.trim())
        ) {
          setMessage(
            "Ajoute au moins un élément de ta leçon à ton bilan avant de confirmer.",
          );
          return;
        }
        if (confirmed.skill && !skillList(gearbox).includes(confirmed.skill)) {
          setMessage("Choisis un thème compatible avec ta boîte.");
          return;
        }
        if (await save(mergeLesson(data, confirmed), "debrief", confirmed.id)) {
          router.replace("/app");
        } else
          setMessage("Bilan non enregistré. Vérifie ta connexion et réessaie.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function leave(discard = false) {
    if (busy) return;
    if (
      discard &&
      !window.confirm("Abandonner ce débrief et effacer le brouillon ?")
    )
      return;
    setBusy(true);
    try {
      if (await save({ ...data, draft: discard ? null : draft }))
        router.replace("/app");
      else
        setMessage("Modification non enregistrée. Réessaie avant de quitter.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stack">
      <div>
        <span className="eyebrow">
          Mon débrief ·{" "}
          {step === "story"
            ? "Récit"
            : step === "clarify"
              ? "Précision"
              : "Confirmation"}
        </span>
        <h1 tabIndex={-1} ref={heading}>
          {titles[step]}
        </h1>
      </div>
      {message && (
        <p role="alert" className="panel">
          {message}
        </p>
      )}
      <fieldset
        disabled={busy}
        className="stack tw:min-w-0 tw:border-0 tw:m-0 tw:p-0"
        aria-busy={busy}
      >
        {step === "story" && (
          <>
            {previous && previous.date <= lesson.date && (
              <section className="panel stack">
                <span className="eyebrow">Ton objectif précédent</span>
                <h2>{previous.goal}</h2>
                <p>Ton moniteur a-t-il encore dû intervenir sur ce point ?</p>
                {Object.entries(followUpLabels).map(([result, label]) => (
                  <button
                    type="button"
                    className="choice"
                    key={result}
                    aria-pressed={lesson.followUp?.result === result}
                    onClick={() =>
                      editLesson({
                        ...lesson,
                        followUp: {
                          id: previous.id,
                          skill: previous.skill,
                          result: result as keyof typeof followUpLabels,
                          text: lesson.followUp?.text ?? "",
                        },
                      })
                    }
                  >
                    {label}
                  </button>
                ))}
                {lesson.followUp && (
                  <label>
                    En quelques mots (facultatif)
                    <textarea
                      rows={2}
                      maxLength={2000}
                      onChange={(event) =>
                        editLesson({
                          ...lesson,
                          followUp: lesson.followUp && {
                            ...lesson.followUp,
                            text: event.target.value,
                          },
                        })
                      }
                      value={lesson.followUp.text}
                    />
                  </label>
                )}
              </section>
            )}
            <section className="panel stack">
              <div className="row">
                <Image
                  src="/monmono/paco-complice.webp"
                  unoptimized
                  width={60}
                  height={75}
                  alt=""
                />
                <strong>Comment s’est passée ta leçon ?</strong>
              </div>
              <p>
                Ce que tu as travaillé, une réussite, un moment difficile, une
                remarque de ton moniteur… Raconte à ta façon.
              </p>
              <label>
                Mon récit
                <textarea
                  rows={6}
                  value={story}
                  maxLength={4000}
                  placeholder="Aujourd’hui, j’ai…"
                  onChange={(event) => edit({ story: event.target.value })}
                />
              </label>
              <span className="muted">
                À l’arrêt uniquement. Évite les noms et coordonnées.
              </span>
              <Voice
                onText={(text) =>
                  setDraft((current) => ({
                    ...current,
                    story: [current.story, text].filter(Boolean).join("\n"),
                  }))
                }
              />
              {story.length > 4000 && (
                <p role="alert">Raccourcis ton récit à 4 000 caractères.</p>
              )}
              <LessonDate
                lesson={lesson}
                onChange={(value) =>
                  editLesson(
                    previous && value.date < previous.date
                      ? { ...value, followUp: null }
                      : value,
                  )
                }
              />
              <details>
                <summary>Je préfère être guidé</summary>
                <LessonObservations lesson={lesson} onChange={editLesson} />
              </details>
              <small className="muted">
                {profile.ai
                  ? "Avec ton accord, Paco utilise l’IA pour analyser ton récit."
                  : "Le tri automatique fonctionne sans IA. Tu peux activer l’IA dans tes paramètres."}{" "}
                Tu pourras tout relire et corriger.
              </small>
            </section>
          </>
        )}
        {step === "clarify" && (
          <section className="panel stack">
            {lesson.success && (
              <p>
                <strong>Bravo pour cette réussite !</strong>
                <br />
                {lesson.success}
              </p>
            )}
            <h2>{prompt}</h2>
            {prompt === giratoirePrompt &&
              [perception, decision].map((answer) => (
                <button
                  type="button"
                  className="choice"
                  key={answer}
                  onClick={() => proceed(answer)}
                >
                  {answer}
                </button>
              ))}
            <button
              type="button"
              className="choice"
              onClick={() => answerField.current?.focus()}
            >
              Autre
            </button>
            <button
              type="button"
              className="choice"
              onClick={() => proceed("")}
            >
              Je ne sais pas
            </button>
            <label>
              Ma réponse
              <textarea
                ref={answerField}
                maxLength={800}
                rows={3}
                value={clarification}
                onChange={(event) =>
                  edit({ clarification: event.target.value })
                }
              />
            </label>
          </section>
        )}
        {step === "review" && (
          <>
            <p>
              Modifie ou efface chaque point. Seuls les champs de ce bilan
              seront conservés après ta confirmation.
            </p>
            {story && (
              <details className="panel">
                <summary>Revoir mon récit</summary>
                <p className="tw:whitespace-pre-wrap">{story}</p>
              </details>
            )}
            <DebriefReview lesson={lesson} onChange={editLesson} />
          </>
        )}
        {!busy && disabled && (
          <p role="alert">
            Vérifie que la date est passée ou aujourd’hui et que la durée
            éventuelle est entre 1 et 1 440 minutes.
          </p>
        )}
        <button
          className="primary"
          type="button"
          disabled={disabled}
          onClick={() => proceed()}
        >
          {busy
            ? "Un instant…"
            : step === "story"
              ? "Analyser ma leçon"
              : step === "clarify"
                ? "Relire mon bilan"
                : "Confirmer mon bilan"}
          {step === "review" ? (
            <Check size={18} aria-hidden />
          ) : (
            <ArrowRight size={18} aria-hidden />
          )}
        </button>
        {step === "story" && (
          <button
            className="link"
            type="button"
            disabled={disabled}
            onClick={() => next({ ...draft, initial: lesson, step: "review" })}
          >
            Remplir mon bilan manuellement
          </button>
        )}
        {step !== "story" && (
          <button
            className="link"
            type="button"
            onClick={() => {
              if (
                step === "review" &&
                !window.confirm(
                  "Reprendre le récit ? Les modifications de la relecture seront à refaire.",
                )
              )
                return;
              edit({
                step: "story",
                prompt: "",
                clarification: "",
                lesson: draft.initial ?? {
                  ...emptyLesson(lesson.id, lesson.date),
                  minutes: lesson.minutes,
                  followUp: lesson.followUp,
                },
              });
            }}
          >
            Reprendre mon récit
          </button>
        )}
        <button
          className="secondary"
          type="button"
          disabled={disabled}
          onClick={() => leave()}
        >
          <Save size={18} aria-hidden /> Enregistrer le brouillon
        </button>
        <button className="link" type="button" onClick={() => leave(true)}>
          <Trash2 size={16} aria-hidden /> Abandonner
        </button>
      </fieldset>
    </div>
  );
}
