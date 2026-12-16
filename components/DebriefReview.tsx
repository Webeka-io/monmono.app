"use client";

import { CheckCircle, Heart, MessageSquareQuote, Route } from "lucide-react";
import { useStudent } from "@/components/Student";
import { today } from "@/lib/model";
import { type Lesson, exerciseFor, monitorQuestion } from "@/lib/coach";
import { exercises, skillList, skills, type Skill } from "@/lib/catalog";

type Editor = { lesson: Lesson; onChange: (lesson: Lesson) => void };

export const followUpLabels = {
  alone: "J’ai réussi seul",
  help: "Avec aide",
  hard: "Encore difficile",
  skipped: "On ne l’a pas travaillé",
  other: "Autre",
};

export function LessonDate({ lesson, onChange }: Editor) {
  return (
    <div className="tw:grid tw:gap-3 tw:sm:grid-cols-2">
      <label>
        Date de la leçon
        <input
          type="date"
          lang="fr"
          required
          max={today()}
          value={lesson.date}
          onChange={(event) =>
            onChange({ ...lesson, date: event.target.value })
          }
        />
      </label>
      <label>
        Durée en minutes <span className="muted">(facultatif)</span>
        <input
          type="number"
          inputMode="numeric"
          min="1"
          max="1440"
          value={lesson.minutes ?? ""}
          placeholder="Ex. 60"
          onChange={(event) =>
            onChange({
              ...lesson,
              minutes:
                event.target.value === "" ? null : Number(event.target.value),
            })
          }
        />
      </label>
    </div>
  );
}

export function LessonObservations({ lesson, onChange }: Editor) {
  return (
    <div className="stack">
      <label>
        Ce qu’on a travaillé
        <textarea
          rows={2}
          maxLength={2000}
          value={lesson.work}
          onChange={(event) =>
            onChange({ ...lesson, work: event.target.value })
          }
        />
      </label>
      <label>
        <CheckCircle size={18} aria-hidden /> Ma réussite
        <textarea
          rows={2}
          maxLength={2000}
          value={lesson.success}
          onChange={(event) =>
            onChange({ ...lesson, success: event.target.value })
          }
        />
      </label>
      <label>
        Ma difficulté
        <textarea
          rows={2}
          maxLength={2000}
          value={lesson.difficulty}
          onChange={(event) =>
            onChange({ ...lesson, difficulty: event.target.value })
          }
        />
      </label>
      <label>
        <Heart size={18} aria-hidden /> Mon ressenti
        <textarea
          rows={2}
          maxLength={2000}
          value={lesson.feeling}
          onChange={(event) =>
            onChange({ ...lesson, feeling: event.target.value })
          }
        />
      </label>
      <label>
        <MessageSquareQuote size={18} aria-hidden /> Remarque du moniteur que je
        rapporte
        <textarea
          rows={2}
          maxLength={2000}
          value={lesson.feedback}
          onChange={(event) =>
            onChange({ ...lesson, feedback: event.target.value })
          }
        />
      </label>
    </div>
  );
}

export function DebriefReview({ lesson, onChange }: Editor) {
  const { data, attempts, plan } = useStudent();
  const { gearbox } = data.profile;
  const follow = lesson.followUp;
  const topics = skillList(gearbox);
  const choices = exercises.filter(
    (ex) =>
      ex.skill === lesson.skill &&
      ex.status === "published" &&
      (ex.gearbox === "all" || ex.gearbox === gearbox),
  );

  function changeSkill(skill: Skill | null) {
    onChange({
      ...lesson,
      skill,
      goal: skill ? skills[skill] : "",
      question: skill ? monitorQuestion(skill) : "",
      exerciseId:
        skill && plan !== "free"
          ? (exerciseFor(skill, gearbox, attempts)?.id ?? null)
          : null,
    });
  }

  return (
    <>
      <section className="stack panel">
        <h2>Mon bilan</h2>
        <LessonDate lesson={lesson} onChange={onChange} />
        {follow && (
          <>
            <label>
              Retour sur mon objectif précédent
              <select
                value={follow.result}
                onChange={(event) =>
                  onChange({
                    ...lesson,
                    followUp: event.target.value
                      ? {
                          ...follow,
                          result: event.target.value as typeof follow.result,
                        }
                      : null,
                  })
                }
              >
                <option value="">Effacer cette réponse</option>
                {Object.entries(followUpLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Mon commentaire
              <textarea
                maxLength={2000}
                rows={2}
                value={follow.text}
                onChange={(event) =>
                  onChange({
                    ...lesson,
                    followUp: { ...follow, text: event.target.value },
                  })
                }
              />
            </label>
          </>
        )}
        <LessonObservations lesson={lesson} onChange={onChange} />
        {lesson.precision !== undefined && (
          <label>
            Ma précision
            <textarea
              rows={2}
              maxLength={2000}
              value={lesson.precision}
              onChange={(event) =>
                onChange({ ...lesson, precision: event.target.value })
              }
            />
          </label>
        )}
      </section>
      <section className="panel stack">
        <div className="eyebrow">
          <Route size={16} aria-hidden /> Suggestions de Paco
        </div>
        <h2>Ma prochaine étape</h2>
        <label>
          Thème à reprendre
          <select
            value={lesson.skill || ""}
            onChange={(event) =>
              changeSkill((event.target.value as Skill) || null)
            }
          >
            <option value="">Aucun thème</option>
            {topics.map((topic) => (
              <option key={topic} value={topic}>
                {skills[topic]}
              </option>
            ))}
          </select>
        </label>
        {lesson.skill && (
          <>
            <label>
              Mon objectif
              <textarea
                rows={2}
                maxLength={2000}
                value={lesson.goal}
                onChange={(event) =>
                  onChange({ ...lesson, goal: event.target.value })
                }
              />
            </label>
            {plan !== "free" &&
              (choices.length > 0 ? (
                <label>
                  Exercice proposé
                  <select
                    value={lesson.exerciseId || ""}
                    onChange={(event) =>
                      onChange({
                        ...lesson,
                        exerciseId: event.target.value || null,
                      })
                    }
                  >
                    <option value="">Choix automatique</option>
                    {choices.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>
                  Pas encore d’exercice sur ce thème. Prépare une question pour
                  ton moniteur.
                </p>
              ))}
            <label>
              Ma question pour la prochaine leçon
              <textarea
                rows={3}
                maxLength={2000}
                value={lesson.question}
                onChange={(event) =>
                  onChange({ ...lesson, question: event.target.value })
                }
              />
            </label>
          </>
        )}
      </section>
    </>
  );
}
