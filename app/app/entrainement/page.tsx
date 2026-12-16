"use client";
import { useState } from "react";
import { ExerciseCard, ThemePicker } from "@/components/ExerciseCard";
import { useStudent } from "@/components/Student";
import { skills, skillList, exercises, type Skill } from "@/lib/catalog";
import { priority, detectSkill, monitorQuestion } from "@/lib/coach";
import { daily, available } from "@/lib/practice";
import { today } from "@/lib/model";
function Exam() {
  const { data, busy, save } = useStudent();
  const [text, set] = useState("");
  const [review, edit] = useState(false);
  const [skill, choose] = useState<Skill>("examen");
  const [done, confirm] = useState(false);
  return (
    <section className="panel stack" id="examen">
      <h2>Préparer ton examen</h2>
      <p>{monitorQuestion("examen")}</p>
      <ExerciseCard
        exercise={exercises.find((x) => x.id === "preparer-examen")!}
      />
      <details open={data.profile.stage === "retry" || undefined}>
        <summary>Après un échec</summary>
        <div className="stack">
          <p>Note seulement les points à retravailler, sans nom ni document.</p>
          <label>
            {review
              ? "Relis et reformule ta difficulté"
              : "Commentaires de l’examen"}
            <textarea
              maxLength={2000}
              value={text}
              onChange={(e) => {
                set(e.target.value);
                confirm(false);
              }}
            />
          </label>
          {review ? (
            <>
              <label>
                Thème
                <select
                  value={skill}
                  onChange={(e) => choose(e.target.value as Skill)}
                >
                  {skillList(data.profile.gearbox).map((k) => (
                    <option value={k} key={k}>
                      {skills[k]}
                    </option>
                  ))}
                </select>
              </label>
              <button
                className="secondary"
                disabled={!text.trim() || busy}
                onClick={async () => {
                  const note = {
                    text,
                    kind: "difficulty" as const,
                    skill,
                    origin: "exam" as const,
                    date: today(),
                    id: crypto.randomUUID(),
                  };
                  if (
                    await save({
                      ...data,
                      notes: [...data.notes, note],
                      theme: null,
                    })
                  ) {
                    confirm(true);
                    edit(false);
                    set("");
                  }
                }}
              >
                Valider ce point
              </button>
              <button className="link" onClick={() => edit(false)}>
                Retour
              </button>
            </>
          ) : (
            <button
              className="secondary"
              disabled={!text.trim()}
              onClick={() => {
                choose(detectSkill(text, data.profile.gearbox) || "examen");
                edit(true);
              }}
            >
              Relire mon commentaire
            </button>
          )}
          {done && <p role="status">Point ajouté à ton suivi.</p>}
        </div>
      </details>
    </section>
  );
}
export default function Training() {
  const { data, attempts, rights, plan } = useStudent();
  const next = priority(data, attempts, today());
  const exercise = rights.personalized ? next.exercise : daily();
  const allowed = exercises.filter((x) => available(x, plan, data.profile));
  const [theme, filter] = useState("");
  return (
    <>
      <h1>Entraînement</h1>
      <section className="panel stack">
        <div className="row spread">
          <h2>{rights.personalized ? "Pour toi" : "Défi du jour"}</h2>
          {rights.personalized && <ThemePicker />}
        </div>
        {exercise ? (
          <ExerciseCard exercise={exercise} />
        ) : (
          <p>{next.question}</p>
        )}
        {rights.personalized && (
          <details>
            <summary>
              {exercise
                ? "Pourquoi cet exercice ?"
                : "Pourquoi cette question ?"}
            </summary>
            <p>{next.reason}</p>
          </details>
        )}
      </section>
      <label>
        Catalogue par thème
        <select value={theme} onChange={(e) => filter(e.target.value)}>
          <option value="">Tous les thèmes</option>
          {[...new Set(allowed.map((x) => x.skill))].map((k) => (
            <option key={k} value={k}>
              {skills[k]}
            </option>
          ))}
        </select>
      </label>
      <div className="fields">
        {allowed
          .filter((x) => !theme || x.skill === theme)
          .map((x) => (
            <ExerciseCard key={x.id} exercise={x} />
          ))}
      </div>
      {rights.exam && <Exam />}
    </>
  );
}
