"use client";
import { Dictate } from "@/components/Dictate";
import Link from "next/link";
import {
  BookOpenCheck,
  CarFront,
  MessagesSquare,
  RotateCcw,
  Flag,
  ArrowRight,
} from "lucide-react";
import styles from "./training.module.css";
import { useState, useSyncExternalStore } from "react";
import { ExerciseCard, ThemePicker } from "@/components/ExerciseCard";
import { useStudent } from "@/components/Student";
import { ReservedOption } from "@/components/PremiumInvite";
import { CallButton } from "@/components/vocal/CallButton";
import { skills, skillList, exercises, type Skill } from "@/lib/catalog";
import { priority, detectSkill, monitorQuestion } from "@/lib/coach";
import { daily, available } from "@/lib/practice";
import { today } from "@/lib/model";
const paths = [
  [
    "programme",
    "Mon programme",
    "Trouve un objectif à travailler",
    BookOpenCheck,
  ],
  ["oral", "Questions de l’examen", "Entraîne-toi à l’oral", MessagesSquare],
  ["manoeuvres", "Manœuvres", "Prépare ta prochaine leçon", CarFront],
  ["erreurs", "Mes erreurs", "Revois ce qui a coincé", RotateCcw],
] as const;

const subscribe = () => () => {};
function Exam() {
  const readyToEdit = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { data, busy, save } = useStudent();
  const [text, set] = useState("");
  const [review, edit] = useState(false);
  const [skill, choose] = useState<Skill>("examen");
  const [done, confirm] = useState(false);
  return (
    <section className="panel stack" id="examen">
      <h2>Préparer ton examen</h2>
      <CallButton target={{ mode: "exam" }} label="M’entraîner à l’oral" />
      <Link
        className="secondary"
        prefetch={false}
        href="/app/entrainement/examen"
      >
        Préparer le jour J ou faire le point après l’épreuve{" "}
        <ArrowRight size={18} aria-hidden />
      </Link>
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
              disabled={!readyToEdit}
              maxLength={2000}
              value={text}
              onChange={(e) => {
                set(e.target.value);
                confirm(false);
              }}
            />
          </label>
          {readyToEdit && (
            <Dictate
              value={text}
              change={(v) => {
                set(v);
                confirm(false);
              }}
            />
          )}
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
      <div className="row spread">
        <h1>Entraînement</h1>
        <Link
          href="/app/entrainement/examen"
          className={styles.exam}
          prefetch={false}
        >
          <Flag aria-hidden size={18} /> Jour J
        </Link>
      </div>
      <Link href="/videos-paco" prefetch={false}>
        Voir toutes les vidéos de Paco →
      </Link>
      <nav aria-label="Choisir une activité" className={styles.paths}>
        {paths.map(([href, title, hint, Icon]) => (
          <Link
            key={href}
            href={"/app/entrainement/" + href}
            aria-label={title}
            prefetch={false}
          >
            <span className={styles.badge}>
              <Icon aria-hidden size={24} />
            </span>
            <span>
              <strong className="title">{title}</strong>
              <small>{hint}</small>
            </span>
            <ArrowRight aria-hidden size={19} />
          </Link>
        ))}
      </nav>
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
      {rights.exam ? <Exam /> : <ReservedOption context="exam" />}
    </>
  );
}
