"use client";

import { Dictate } from "@/components/Dictate";
import { useEffect, useState } from "react";
import { duration, lessonActivity } from "@/lib/progression";
import { Pencil, Trash2 } from "lucide-react";
import { useStudent } from "./Student";
import { DebriefReview, followUpLabels } from "./DebriefReview";
import { frenchDate, today, type Note } from "@/lib/model";
import {
  cleanFollowUps,
  forgetItem,
  lessonSchema,
  type Lesson,
} from "@/lib/coach";
import { objectiveLabel } from "@/lib/v2/objectives";
import { factLabels, practiceLabels } from "@/lib/v2/coaching";
import { exercises, skillList, skills, type Skill } from "@/lib/catalog";

export const noteOrigins = {
  chat: "Discussion avec Paco",
  exam: "Retour d’examen",
  welcome: "Premier bilan",
};
const categories = {
  success: "Ma réussite",
  difficulty: "Ma difficulté",
  feedback: "Remarque du moniteur que je rapporte",
  feeling: "Mon ressenti",
  goal: "Mon objectif",
};

function MemoryNote({ note }: { note: Note }) {
  const { data, save, busy } = useStudent();
  const [edit, setEdit] = useState<Note | null>(null);
  const topics = skillList(data.profile.gearbox);

  async function update(item: Note) {
    const updated = { ...item, text: item.text.trim() };
    if (
      await save(
        cleanFollowUps({
          ...data,
          notes: data.notes.map((previous) =>
            previous.id === updated.id ? updated : previous,
          ),
        }),
      )
    )
      setEdit(null);
  }

  return (
    <article className="stack">
      <strong>{categories[note.kind]}</strong>
      <small className="muted">
        {noteOrigins[note.origin]} · {frenchDate(note.date)}
      </small>
      {edit ? (
        <>
          <>
            <label>
              Élément à retenir
              <textarea
                value={edit.text}
                maxLength={2000}
                onChange={(event) =>
                  setEdit({ ...edit, text: event.target.value })
                }
              />
            </label>
            <Dictate
              value={edit.text}
              change={(v) => setEdit({ ...edit, text: v })}
            />
          </>
          <label>
            Catégorie
            <select
              value={edit.kind}
              onChange={(event) =>
                setEdit({ ...edit, kind: event.target.value as Note["kind"] })
              }
            >
              {Object.entries(categories).map(([id, label]) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Thème
            <select
              value={edit.skill || ""}
              onChange={(event) =>
                setEdit({
                  ...edit,
                  skill: (event.target.value as Skill) || null,
                })
              }
            >
              <option value="">Sans thème</option>
              {topics.map((id) => (
                <option key={id} value={id}>
                  {skills[id]}
                </option>
              ))}
            </select>
          </label>
          {edit.kind === "goal" && !edit.skill && (
            <p>Choisis un thème pour cet objectif.</p>
          )}
          <div className="row">
            <button
              className="secondary"
              disabled={
                busy ||
                !edit.text.trim() ||
                (edit.kind === "goal" && !edit.skill)
              }
              onClick={() => update(edit)}
            >
              Enregistrer la correction
            </button>
            <button
              className="link"
              disabled={busy}
              onClick={() => setEdit(null)}
            >
              Annuler
            </button>
          </div>
        </>
      ) : (
        <>
          <p className="tw:whitespace-pre-wrap">{note.text}</p>
          <div className="row">
            <button className="secondary" onClick={() => setEdit(note)}>
              <Pencil size={16} /> Corriger
            </button>
            <button
              className="danger"
              disabled={busy}
              onClick={() => {
                if (
                  window.confirm(
                    "Oublier cet élément et les réponses qui y sont rattachées ?",
                  )
                ) {
                  void save(forgetItem(data, note.id));
                }
              }}
            >
              <Trash2 size={16} /> Oublier
            </button>
          </div>
        </>
      )}
    </article>
  );
}

function LessonRecord({ lesson }: { lesson: Lesson }) {
  const { data, save, busy } = useStudent();
  const [editing, setEditing] = useState<Lesson | null>(null);
  const follow = lesson.followUp;
  const target =
    follow &&
    (data.lessons.find((l) => l.id === follow.id)?.goal ||
      data.notes.find((n) => n.id === follow.id)?.text);
  const exercise = exercises.find(
    (ex) =>
      ex.id === lesson.exerciseId &&
      ex.status === "published" &&
      (!lesson.exerciseVersion || ex.version === lesson.exerciseVersion) &&
      (ex.gearbox === "all" || ex.gearbox === data.profile.gearbox),
  );

  async function update(item: Lesson) {
    if (
      await save(
        cleanFollowUps({
          ...data,
          lessons: data.lessons.map((l) => (l.id === item.id ? item : l)),
        }),
      )
    ) {
      setEditing(null);
    }
  }

  return (
    <details id={"lesson-" + lesson.id} className="tw:scroll-mt-28">
      <summary>
        Leçon du {frenchDate(lesson.date)}
        {lesson.minutes && ` · ${lesson.minutes} min`}
      </summary>
      <div className="stack tw:pt-3">
        {editing ? (
          <>
            <DebriefReview lesson={editing} onChange={setEditing} />
            <div className="row">
              <button
                className="secondary"
                onClick={() => update(editing)}
                disabled={
                  busy ||
                  !lessonSchema.safeParse(editing).success ||
                  editing.date > today()
                }
              >
                Enregistrer la correction
              </button>
              <button
                className="link"
                disabled={busy}
                onClick={() => setEditing(null)}
              >
                Annuler
              </button>
            </div>
          </>
        ) : (
          <>
            {lesson.objectiveId && (
              <p className="pill">
                Priorité · {lesson.objectiveId} ·{" "}
                {objectiveLabel(lesson.objectiveId)}
              </p>
            )}
            {lesson.observations?.map((fact, i) => (
              <div key={i}>
                <small>
                  {factLabels[fact.kind]} · {fact.objectiveId} ·{" "}
                  {objectiveLabel(fact.objectiveId)}
                </small>
                {fact.practice !== "unknown" && (
                  <p>{practiceLabels[fact.practice]}</p>
                )}
                {fact.confidence && <p>Confiance · {fact.confidence} sur 5</p>}
                {fact.stress && <p>Stress · {fact.stress} sur 5</p>}
              </div>
            ))}
            {follow && target && (
              <div>
                <strong>Mon retour sur « {target} »</strong>
                <p>
                  {followUpLabels[follow.result]}
                  {follow.text && ` · ${follow.text}`}
                </p>
              </div>
            )}
            {(
              [
                ["Sujet de la leçon", lesson.work],
                ["Ma précision", lesson.precision],
                ["Ma réussite", lesson.success],
                ["Ma difficulté", lesson.difficulty],
                ["Mon ressenti", lesson.feeling],
                ["Remarque du moniteur que je rapporte", lesson.feedback],
                ["Objectif que j’ai validé", lesson.goal],
                ["Ma question pour le moniteur", lesson.question],
                [
                  "Exercice suggéré par Paco",
                  exercise?.title ||
                    (lesson.exerciseId
                      ? "Référence conservée · " +
                        lesson.exerciseId +
                        (lesson.exerciseVersion
                          ? " · version " + lesson.exerciseVersion
                          : "")
                      : ""),
                ],
              ] as const
            ).map(
              ([label, value]) =>
                value && (
                  <div key={label}>
                    <strong>{label}</strong>
                    <p className="tw:whitespace-pre-wrap">{value}</p>
                  </div>
                ),
            )}
            <div className="row">
              <button className="secondary" onClick={() => setEditing(lesson)}>
                <Pencil size={16} /> Corriger la leçon
              </button>
              <button
                className="danger"
                disabled={busy}
                onClick={() => {
                  if (
                    window.confirm(
                      "Supprimer cette leçon, sa durée, son bilan et les réponses liées à son objectif ?",
                    )
                  ) {
                    void save(forgetItem(data, lesson.id));
                  }
                }}
              >
                <Trash2 size={16} /> Supprimer la leçon
              </button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}

export function Lessons({ archive = false }: { archive?: boolean }) {
  const { data, rights } = useStudent();
  const [limit, setLimit] = useState(4);
  const [month, setMonth] = useState("");
  useEffect(() => {
    if (!archive) return;
    function openReport() {
      if (!location.hash.startsWith("#lesson-")) return;
      const record = document.getElementById(location.hash.slice(1));
      if (record instanceof HTMLDetailsElement) {
        record.open = true;
        record.scrollIntoView();
      }
    }
    openReport();
    window.addEventListener("hashchange", openReport);
    return () => window.removeEventListener("hashchange", openReport);
  }, [archive]);
  // Only the account archive is paged. Objective links in Mon suivi must
  // always be able to open a specific lesson, including an older one.
  const months =
    archive && rights.fullHistory
      ? lessonActivity(data.lessons, today()).months.filter((m) => m.count)
      : [];
  const selected = months.length > 1 && months.find((m) => m.month === month);
  const lessons = selected
    ? data.lessons.filter((lesson) => lesson.date.startsWith(selected.month))
    : data.lessons;
  return (
    <section className="panel stack" id="lecons">
      <h2>Historique des leçons</h2>
      {months.length > 1 && (
        <label>
          Mois de conduite
          <select
            value={selected ? selected.month : ""}
            onChange={(e) => {
              setMonth(e.target.value);
              setLimit(4);
            }}
          >
            <option value="">Tous les mois</option>
            {months.map(({ month, count, minutes, timed }) => (
              <option key={month} value={month}>
                {new Date(month + "-01T12:00Z").toLocaleDateString("fr-FR", {
                  month: "long",
                  year: "numeric",
                  timeZone: "Europe/Paris",
                })}{" "}
                · {count} leçon{count > 1 ? "s" : ""} ·{" "}
                {timed ? duration(minutes) : "Durée inconnue"}
              </option>
            ))}
          </select>
        </label>
      )}
      {!lessons.length && <p>Aucune leçon confirmée pour le moment.</p>}
      {[...lessons]
        .reverse()
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, archive ? limit : undefined)
        .map((lesson) => (
          <LessonRecord key={lesson.id} lesson={lesson} />
        ))}
      {archive && limit < lessons.length && (
        <button
          type="button"
          className="link"
          onClick={() => setLimit(limit + 4)}
        >
          Voir les leçons précédentes
        </button>
      )}
    </section>
  );
}

export function Memory() {
  const { data } = useStudent();
  return (
    <div className="stack">
      <section className="panel stack" id="souvenirs">
        <h2>Ce que Paco retient de moi</h2>
        <p>
          Tu peux corriger ou retirer tes observations et tes objectifs. Oublier
          une observation ne supprime pas le message d’origine dans la
          discussion.
        </p>
        {!data.notes.length && (
          <p className="muted">Aucune note personnelle enregistrée.</p>
        )}
        {[...data.notes].reverse().map((note) => (
          <MemoryNote key={note.id} note={note} />
        ))}
      </section>
      <Lessons archive />
    </div>
  );
}
