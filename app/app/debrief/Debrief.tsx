"use client";

import { Dictate } from "@/components/Dictate";
import { useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Check, Save, Trash2 } from "lucide-react";
import { useStudent } from "@/components/Student";
import { CallButton } from "@/components/vocal/CallButton";
import {
  PacoBalance,
  aiReady,
  quotaReached,
  refreshBalances,
  exhaustedMessage,
  usePacoQuotas,
} from "@/components/PacoBalance";
import { ActivatePaco } from "@/components/PacoConsent";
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
  decisionPrompt,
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
import { objectives, objectiveLabel } from "@/lib/v2/objectives";
import {
  analysisRequestId,
  withFacts,
  activityObjective,
  objectiveFor,
  matchesObjective,
} from "@/lib/v2/coaching";
import { guard } from "@/lib/ai/safety";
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
  initial: Lesson,
): Lesson {
  const skill =
    initial.skill ||
    lesson.skill ||
    analysis.difficulties.find((item) => story.includes(item.text))?.skill ||
    null;
  const objectiveId =
    lesson.objectiveId || objectiveFor(skill, lesson.difficulty);
  const programme = activityObjective(analysis.exerciseId);
  const exercise = exercises.find(
    (ex) =>
      ex.id === analysis.exerciseId &&
      ex.skill === skill &&
      matchesObjective(ex.id, objectiveId),
  );
  const quotes = (items: { text: string }[]) =>
    items
      .filter((item) => story.includes(item.text))
      .map((item) => item.text)
      .join("\n");
  return {
    ...lesson,
    skill,
    success: initial.success || quotes(analysis.successes) || lesson.success,
    difficulty:
      initial.difficulty || quotes(analysis.difficulties) || lesson.difficulty,
    feedback:
      initial.feedback || quotes(analysis.reportedFeedback) || lesson.feedback,
    goal: lesson.goal || (skill && analysis.proposedGoal) || "",
    objectiveId,
    exerciseId:
      programme && programme === objectiveId
        ? analysis.exerciseId
        : (exercise?.id ?? lesson.exerciseId),
    question: lesson.question || (skill && analysis.nextLessonQuestion) || "",
  };
}

const subscribe = () => () => {};
export default function Debrief({
  requested,
  edition,
}: {
  requested: string | null;
  edition: string;
}) {
  const readyToEdit = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { data, userId, attempts, save, plan, busy: saving } = useStudent();
  const router = useRouter();
  const { profile } = data;
  const quotas = usePacoQuotas(userId);
  const withPaco = profile.ai && aiReady(quotas?.analysis);
  const empty = quotaReached(quotas?.analysis);
  const target = plan !== "free" && objectives.find((o) => o.id === requested);
  const [draft, setDraft] = useState<Draft>(
    () =>
      data.draft ?? {
        step: "story",
        story: "",
        lesson: {
          ...emptyLesson(crypto.randomUUID(), today()),
          ...(target ? { objectiveId: target.id, skill: target.skillV1 } : {}),
        },
        prompt: "",
        clarification: "",
      },
  );
  const { step, story, lesson, prompt, clarification } = draft;
  const previous = activeGoal(data);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [dictating, setDictating] = useState(false);
  const [touched, setTouched] = useState(false);
  const storyField = useRef<HTMLTextAreaElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const answerField = useRef<HTMLTextAreaElement>(null);
  const { gearbox } = profile;
  const disabled =
    busy ||
    saving ||
    !draftSchema.safeParse(draft).success ||
    lesson.date > today();

  function edit(update: Partial<Draft>) {
    setTouched(true);
    setDraft((current) => ({ ...current, ...update }));
    setMessage("");
  }

  function editLesson(value: Lesson) {
    edit({ lesson: value });
  }

  async function next(update: Draft, notice = "") {
    if (update.step !== "story") {
      const value = withFacts(update.lesson, gearbox);
      if (plan === "free") {
        delete value.observations;
        delete value.objectiveId;
      } else if (target && update.initial?.objectiveId === target.id) {
        if (value.skill !== target.skillV1 || value.objectiveId !== target.id) {
          value.exerciseId = null;
          value.goal = target.theme;
          value.question = "";
        }
        value.objectiveId = target.id;
        value.skill = target.skillV1;
        if (!value.goal) value.goal = target.theme;
        if (value.exerciseId && !matchesObjective(value.exerciseId, target.id))
          value.exerciseId = null;
        const line = value.work.split("\n")[0]?.trim();
        if (
          line &&
          !(value.observations || []).some(
            (f) => f.kind === "work" && f.text === line,
          ) &&
          (value.observations || []).length < 32
        )
          value.observations?.push({
            kind: "work",
            text: line,
            objectiveId: target.id,
            practice: "unknown",
          });
      }
      update = { ...update, lesson: value };
    }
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

  async function analyze(useAI: boolean) {
    const local = localReview(lesson, story, gearbox, attempts);
    let review = local.lesson;
    let question = local.prompt;
    let notice = "";
    if (
      profile.ai &&
      story.trim() &&
      (quotas?.analysis.configured === false || quotas === null)
    )
      notice =
        "L’analyse IA est indisponible. Voici un premier tri automatique à vérifier et à compléter.";
    else if (profile.ai && empty && quotas && story.trim())
      notice =
        exhaustedMessage(quotas.analysis) + " Voici le tri local à relire.";
    else if (useAI && withPaco && story.trim()) {
      try {
        const requestId = await analysisRequestId(
          lesson.id,
          story,
          clarification,
        );
        const response = await fetch("/api/analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-student": userId },
          body: JSON.stringify({
            userId,
            text: story,
            lessonId: lesson.id,
            requestId,
            clarification: clarification || undefined,
          }),
          signal: AbortSignal.timeout(24000),
        });
        if (response.status === 409) {
          notice =
            "Ce récit est déjà en cours d’analyse ou a été traité. Tu peux confirmer le tri local après relecture.";
        }
        if (response.status === 429) {
          const detail = await response.json().catch(() => null);
          notice =
            (detail?.code === "quota" && detail.balance
              ? exhaustedMessage(detail.balance)
              : detail?.error || "Demandes trop rapprochées.") +
            " Voici le tri local à relire.";
        }
        if (!response.ok) throw new Error("analysis");
        const result = analysisOutput.parse(await response.json());
        review = applySuggestions(local.lesson, result, story, lesson);
        question ||= result.clarifyingQuestion || "";
      } catch {
        notice ||=
          "L’analyse IA est indisponible. Voici un premier tri automatique à vérifier et à compléter.";
      } finally {
        refreshBalances();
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

  async function proceed(answer = clarification, useAI = false) {
    if (disabled) return;
    const caution = guard(
      [
        story,
        answer,
        lesson.work,
        lesson.success,
        lesson.difficulty,
        lesson.feedback,
        lesson.feeling,
        lesson.followUp?.text,
      ].join(" "),
    );
    if (caution?.stop || caution?.rejected) {
      setMessage(caution.text);
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (step === "story") {
        await analyze(useAI);
      } else if (step === "clarify") {
        const edited = { ...draft, clarification: answer };
        await next({
          ...edited,
          step: "review",
          lesson: clarify(edited, gearbox, attempts),
        });
      } else {
        const confirmed = { ...lesson };
        if (plan === "free") {
          confirmed.exerciseId = null;
          delete confirmed.objectiveId;
          delete confirmed.observations;
        }
        const exercise = exercises.find((x) => x.id === confirmed.exerciseId);
        if (exercise) confirmed.exerciseVersion = exercise.version;
        else if (activityObjective(confirmed.exerciseId))
          confirmed.exerciseVersion = edition;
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
        disabled={busy || !readyToEdit}
        className="stack tw:min-w-0 tw:border-0 tw:m-0 tw:p-0"
        aria-busy={busy}
      >
        {!dictating && (
          <CallButton
            target={{ mode: "debrief" }}
            label="Faire le bilan avec Paco"
            draft={
              touched || data.draft || story || target || step !== "story"
                ? draft
                : undefined
            }
            onText={() =>
              requestAnimationFrame(() => {
                const input =
                  step === "story"
                    ? storyField.current
                    : step === "clarify"
                      ? answerField.current
                      : heading.current;
                input?.focus();
              })
            }
          />
        )}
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
                          objectiveId: previous.objectiveId,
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
                  <>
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
                    <Dictate
                      value={lesson.followUp.text}
                      change={(v) =>
                        editLesson({
                          ...lesson,
                          followUp: lesson.followUp && {
                            ...lesson.followUp,
                            text: v,
                          },
                        })
                      }
                    />
                  </>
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
              {lesson.objectiveId && target && (
                <p className="quote">
                  Tu viens du programme · {objectiveLabel(lesson.objectiveId)}.
                  Tu pourras ajuster cet objectif en relisant ton bilan.
                </p>
              )}
              <p>
                Ce que tu as travaillé, une réussite, un moment difficile, une
                remarque de ton moniteur… Raconte à ta façon.
              </p>
              <label>
                Mon récit
                <textarea
                  rows={6}
                  ref={storyField}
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
                quotas={quotas}
                onActive={setDictating}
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
              {target && lesson.objectiveId === target.id && !lesson.work && (
                <button
                  type="button"
                  className="secondary"
                  onClick={() => editLesson({ ...lesson, work: target.theme })}
                >
                  Ajouter cet objectif à mon bilan
                </button>
              )}
              <details
                open={(target && lesson.work === target.theme) || undefined}
              >
                <summary>Je préfère être guidé</summary>
                <LessonObservations lesson={lesson} onChange={editLesson} />
              </details>
              {profile.ai ? (
                <PacoBalance quotas={quotas} resource="analysis" />
              ) : (
                aiReady(quotas?.analysis) && <ActivatePaco />
              )}
              <small className="muted">
                {withPaco
                  ? "Paco repère tes réussites, tes difficultés et ton prochain objectif. L’envoi utilise une analyse, en plus de la dictée éventuelle."
                  : "Le tri automatique fonctionne sans IA. Ton récit reste modifiable."}{" "}
                Tu pourras tout relire avant de confirmer.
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
            {prompt === decisionPrompt &&
              [
                "Quand je dois choisir si j’ai le temps",
                "Quand un autre véhicule arrive",
                "Quand les autres s’impatientent",
              ].map((text) => (
                <button
                  type="button"
                  className="choice"
                  key={text}
                  onClick={() => proceed(text)}
                >
                  {text}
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
            <>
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
              <Dictate
                value={clarification}
                change={(v) => edit({ clarification: v })}
                max={800}
              />
            </>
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
        {!busy && !saving && disabled && (
          <p role="alert">
            Vérifie que la date est passée ou aujourd’hui et que la durée
            éventuelle est entre 1 et 1 440 minutes.
          </p>
        )}
        {step === "story" && withPaco && (
          <button
            className="primary"
            type="button"
            disabled={disabled || dictating || !story.trim()}
            onClick={() => proceed(clarification, true)}
          >
            {busy ? "Un instant…" : "Analyser avec Paco"}{" "}
            <ArrowRight size={18} aria-hidden />
          </button>
        )}
        <button
          className={step === "story" && withPaco ? "secondary" : "primary"}
          type="button"
          disabled={disabled || dictating}
          onClick={() => proceed()}
        >
          {busy
            ? "Un instant…"
            : step === "story"
              ? withPaco
                ? "Trier sans IA"
                : "Analyser ma leçon"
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
            disabled={disabled || dictating}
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
