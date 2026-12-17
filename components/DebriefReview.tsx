"use client";

import { Dictate } from "@/components/Dictate";
import { CheckCircle, Heart, MessageSquareQuote, Route } from "lucide-react";
import { useStudent } from "@/components/Student";
import { blocks, objectives } from "@/lib/v2/objectives";
import {
  factsIn,
  factLabels,
  withFacts,
  matchesObjective,
  activityObjective,
  objectiveFor,
  practiceLabels,
  type Fact,
} from "@/lib/v2/coaching";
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
      <>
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
        <Dictate
          value={lesson.work}
          change={(v) => onChange({ ...lesson, work: v })}
        />
      </>
      <>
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
        <Dictate
          value={lesson.success}
          change={(v) => onChange({ ...lesson, success: v })}
        />
      </>
      <>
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
        <Dictate
          value={lesson.difficulty}
          change={(v) => onChange({ ...lesson, difficulty: v })}
        />
      </>
      <>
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
        <Dictate
          value={lesson.feeling}
          change={(v) => onChange({ ...lesson, feeling: v })}
        />
      </>
      <>
        <label>
          <MessageSquareQuote size={18} aria-hidden /> Remarque du moniteur que
          je rapporte
          <textarea
            rows={2}
            maxLength={2000}
            value={lesson.feedback}
            onChange={(event) =>
              onChange({ ...lesson, feedback: event.target.value })
            }
          />
        </label>
        <Dictate
          value={lesson.feedback}
          change={(v) => onChange({ ...lesson, feedback: v })}
        />
      </>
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
      matchesObjective(ex.id, lesson.objectiveId) &&
      ex.status === "published" &&
      (ex.gearbox === "all" || ex.gearbox === gearbox),
  );

  function editFields(value: Lesson) {
    const changed = (Object.keys(factLabels) as Fact["kind"][]).find(
      (k) => lesson[k] !== value[k],
    );
    if (!changed) {
      onChange(value);
      return;
    }
    const next =
      plan === "free"
        ? {
            ...value,
            observations: value.observations?.filter((f) => f.kind !== changed),
          }
        : withFacts(value, gearbox, changed);
    if (changed === "difficulty" && lesson.difficulty.trim() && lesson.skill) {
      // A corrected difficulty invalidates the suggestion based on its previous wording.
      next.goal = "";
      next.question = "";
      next.exerciseId = null;
      next.exerciseVersion = undefined;
      next.skill = null;
      next.objectiveId = null;
    }
    onChange(next);
  }
  function changeSkill(
    skill: Skill | null,
    objectiveId = objectiveFor(skill, ""),
  ) {
    const exercise =
      skill && plan !== "free"
        ? exerciseFor(skill, gearbox, attempts, null, objectiveId)
        : null;
    const objective = objectives.find((o) => o.id === objectiveId);

    onChange({
      ...lesson,
      skill,
      goal: objective?.theme || (skill ? skills[skill] : ""),
      objectiveId: plan === "free" ? undefined : objectiveId,
      question: skill ? monitorQuestion(skill) : "",
      exerciseId: exercise?.id ?? null,
      exerciseVersion: exercise?.version,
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
            <>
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
              <Dictate
                value={follow.text}
                change={(v) =>
                  onChange({ ...lesson, followUp: { ...follow, text: v } })
                }
              />
            </>
          </>
        )}
        <LessonObservations lesson={lesson} onChange={editFields} />
        {lesson.precision !== undefined && (
          <>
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
            <Dictate
              value={lesson.precision}
              change={(v) => onChange({ ...lesson, precision: v })}
            />
          </>
        )}
      </section>
      {plan !== "free" && <LessonFacts lesson={lesson} onChange={onChange} />}
      <section className="panel stack">
        <div className="eyebrow">
          <Route size={16} aria-hidden /> Suggestions de Paco
        </div>
        <h2>Ma prochaine étape</h2>
        {plan !== "free" && (
          <>
            <p>Choisis une seule priorité pour ta prochaine leçon.</p>
            <label>
              Ma priorité dans le programme
              <select
                value={lesson.objectiveId ?? ""}
                onChange={(e) => {
                  const objective = objectives.find(
                    (o) => o.id === e.target.value,
                  );
                  changeSkill(
                    objective?.skillV1 ?? null,
                    objective?.id ?? null,
                  );
                }}
              >
                <option value="">Aucun objectif du programme</option>
                <ObjectiveOptions />
              </select>
            </label>
            {lesson.skill === "manoeuvres" && !lesson.objectiveId && (
              <p className="muted">
                Recul et demi-tour (C1.9) ou stationnement (C2.7) ? Précise le
                point travaillé si tu le connais.
              </p>
            )}
          </>
        )}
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
              <Dictate
                value={lesson.goal}
                change={(v) => onChange({ ...lesson, goal: v })}
              />
            </>
            {plan !== "free" &&
              (choices.length > 0 || lesson.exerciseId ? (
                <label>
                  Exercice proposé
                  <select
                    value={lesson.exerciseId || ""}
                    onChange={(event) =>
                      onChange({
                        ...lesson,
                        exerciseId: event.target.value || null,
                        exerciseVersion: choices.find(
                          (x) => x.id === event.target.value,
                        )?.version,
                      })
                    }
                  >
                    <option value="">Choix automatique</option>
                    {lesson.exerciseId &&
                      !choices.some((c) => c.id === lesson.exerciseId) && (
                        <option value={lesson.exerciseId}>
                          {activityObjective(lesson.exerciseId)
                            ? "Situation du programme · " +
                              activityObjective(lesson.exerciseId)
                            : "Référence archivée"}
                        </option>
                      )}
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
            <>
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
              <Dictate
                value={lesson.question}
                change={(v) => onChange({ ...lesson, question: v })}
              />
            </>
          </>
        )}
      </section>
    </>
  );
}

function LessonFacts({ lesson, onChange }: Editor) {
  const facts = factsIn(lesson);
  if (!facts.length) return null;
  return (
    <section className="panel stack">
      <h2>Mes objectifs en voiture</h2>
      <p>
        Associe chaque retour à un objectif si tu le souhaites. Pour séparer
        deux situations, écris-les sur deux lignes dans ton bilan.
      </p>
      {facts.length > 32 && (
        <small>
          Les 32 premiers points peuvent être reliés au programme. Le texte
          complet est conservé.
        </small>
      )}
      {facts.slice(0, 32).map(({ kind, text }, index) => {
        const rows = lesson.observations ?? [];
        const match = (row: Fact) => row.kind === kind && row.text === text;
        const fact = rows.find(match);
        function save(value: Fact | null) {
          const observations = rows.filter((f) => !match(f));
          if (value) observations.push(value);
          onChange({ ...lesson, observations });
        }
        return (
          <article className="stack quote" key={kind + index}>
            <div>
              <small>{factLabels[kind]}</small>
              <p>« {text} »</p>
            </div>
            <label>
              Objectif lié · point {index + 1}
              <select
                value={fact?.objectiveId ?? ""}
                onChange={(e) =>
                  save(
                    e.target.value
                      ? {
                          objectiveId: e.target.value,
                          text,
                          kind,
                          practice: "unknown",
                        }
                      : null,
                  )
                }
              >
                <option value="">Sans rattachement</option>
                <ObjectiveOptions />
              </select>
            </label>
            {fact && kind !== "feedback" && kind !== "feeling" && (
              <label>
                Ma conduite · point {index + 1}
                <select
                  value={fact.practice}
                  onChange={(e) =>
                    save({
                      ...fact,
                      practice: e.target.value as Fact["practice"],
                    })
                  }
                >
                  {Object.entries(practiceLabels).map(([v, label]) => (
                    <option key={v} value={v}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {fact && kind !== "feedback" && (
              <details>
                <summary>Préciser mon ressenti (facultatif)</summary>
                <div className="fields">
                  {(["confidence", "stress"] as const).map((key) => (
                    <label key={key}>
                      {key === "confidence" ? "Confiance" : "Stress"} · point{" "}
                      {index + 1}
                      <select
                        value={fact[key] ?? ""}
                        onChange={(e) =>
                          save({
                            ...fact,
                            [key]: e.target.value
                              ? Number(e.target.value)
                              : undefined,
                          })
                        }
                      >
                        <option value="">Non renseigné</option>
                        {[
                          "1 · Très faible",
                          "2 · Faible",
                          "3 · Moyen",
                          "4 · Fort",
                          "5 · Très fort",
                        ].map((label, i) => (
                          <option key={i} value={i + 1}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  ))}
                </div>
              </details>
            )}
          </article>
        );
      })}
      <small className="muted">
        Ton autoévaluation concerne la conduite en leçon. Les réponses aux quiz
        sont suivies séparément.
      </small>
    </section>
  );
}

function ObjectiveOptions() {
  return (
    <>
      {blocks.map((b) => (
        <optgroup key={b.id} label={b.id + " · " + b.titre}>
          {objectives
            .filter((o) => o.block === b.id)
            .map((o) => (
              <option key={o.id} value={o.id}>
                {o.id} · {o.theme}
              </option>
            ))}
        </optgroup>
      ))}
    </>
  );
}
