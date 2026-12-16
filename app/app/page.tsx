"use client";
import Image from "next/image";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  Flag,
  MessageCirclePlus,
  Pencil,
  Timer,
} from "lucide-react";
import { useState } from "react";
import { useStudent } from "@/components/Student";
import { ExerciseCard, ThemePicker } from "@/components/ExerciseCard";
import { activeGoal, priority } from "@/lib/coach";
import { frenchDate, today } from "@/lib/model";
import { daily } from "@/lib/practice";
function NextLessonCard() {
  const { data, save, busy } = useStudent();
  const [edit, setEdit] = useState(false);
  const { nextLesson } = data.profile;
  const past = !!nextLesson && nextLesson < today();
  return (
    <section className="panel stack">
      <div className="row spread">
        <h2>
          <CalendarDays /> {past ? "Leçon prévue" : "Prochaine leçon"}
        </h2>
        {!edit && (
          <button
            className="link"
            aria-label="Modifier ma prochaine leçon"
            onClick={() => setEdit(true)}
          >
            <Pencil size={17} /> {nextLesson ? "Modifier" : "Ajouter"}
          </button>
        )}
      </div>
      {edit ? (
        <form
          className="stack"
          onSubmit={async (e) => {
            e.preventDefault();
            const date = String(new FormData(e.currentTarget).get("date"));
            if (
              await save({
                ...data,
                profile: { ...data.profile, nextLesson: date },
                prepared: undefined,
              })
            )
              setEdit(false);
          }}
        >
          <label>
            Prochaine leçon
            <input type="date" name="date" defaultValue={nextLesson} />
          </label>
          <div className="row">
            <button className="secondary" disabled={busy}>
              Enregistrer
            </button>
            <button
              type="button"
              className="link"
              onClick={() => setEdit(false)}
            >
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <p>
          {nextLesson ? frenchDate(nextLesson) : "Aucune date renseignée."}{" "}
          {past &&
            "Elle a eu lieu ? Tu peux faire ton débrief ou modifier la date."}
        </p>
      )}
      <Link className="link" href="/app/paco#preparation">
        Préparer ma leçon <ChevronRight size={17} />
      </Link>
    </section>
  );
}
export default function Home() {
  const { data, attempts, rights } = useStudent();
  const { name, exam, stage } = data.profile;
  const next = priority(data, attempts, today());
  const current = activeGoal(data);
  const lesson = data.lessons.at(-1);
  const recommended = rights.personalized ? next.exercise : daily();
  return (
    <>
      <section className="hero-card">
        <div className="stack">
          <h1>Salut{name ? " " + name : ""} !</h1>
          <p>
            {data.draft
              ? "Ton débrief t’attend."
              : current
                ? "On reprend ton objectif ensemble ?"
                : lesson?.followUp?.result === "alone"
                  ? "Bravo pour cette étape franchie en autonomie !"
                  : stage === "beginner" && !lesson
                    ? "On prépare ta première leçon ensemble ?"
                    : "Qu’est-ce qu’on travaille aujourd’hui ?"}
          </p>
          <Link className="primary" href="/app/debrief">
            <MessageCirclePlus size={21} />
            {data.draft
              ? "Reprendre mon débrief"
              : "Je viens de finir ma leçon"}
          </Link>
        </div>
        <Image
          unoptimized
          src="/monmono/paco-conseil.webp"
          alt="Paco"
          width={540}
          height={360}
          priority
        />
      </section>
      <div className="dashboard">
        <section className="panel stack">
          <div className="row spread">
            <span className="eyebrow">
              <Flag size={16} />{" "}
              {rights.personalized && data.theme
                ? "Ton thème"
                : current
                  ? "Ton objectif"
                  : "Suggestion de Paco"}
            </span>
            {rights.personalized && <ThemePicker />}
          </div>
          <h2>
            {rights.personalized
              ? next.goal
              : current?.goal || "Un défi par jour"}
          </h2>
          {rights.personalized && (
            <>
              <details>
                <summary>
                  {recommended
                    ? "Pourquoi cet exercice ?"
                    : "Pourquoi cette question ?"}
                </summary>
                <p>{next.reason}</p>
              </details>
              <div className="quote">
                <b>À demander à ton moniteur</b>
                <p>{next.question}</p>
              </div>
            </>
          )}
          {recommended && <ExerciseCard exercise={recommended} />}
        </section>
        <aside className="stack">
          <NextLessonCard />
          {rights.exam && (stage === "exam" || stage === "retry" || exam) && (
            <section className="panel stack">
              <h2>
                <Timer /> L’examen
              </h2>
              <p>
                {exam
                  ? frenchDate(exam)
                  : "Prends le temps de préparer tes questions."}
              </p>
              <Link className="link" href="/app/entrainement#examen">
                Préparer mon passage <ChevronRight size={17} />
              </Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
