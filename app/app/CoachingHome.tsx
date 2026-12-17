"use client";
import Image from "next/image";
import { FirstDebrief } from "@/components/PremiumInvite";
import { LessonVideo } from "./videos/Videos";
import { CallButton } from "@/components/vocal/CallButton";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  Flag,
  MessageCirclePlus,
  Pencil,
  Timer,
} from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { useStudent } from "@/components/Student";
import { ExerciseCard, ThemePicker } from "@/components/ExerciseCard";
import { activeGoal, priority } from "@/lib/coach";
import { frenchDate, today } from "@/lib/model";
import { daily } from "@/lib/practice";
import { objectiveLabel } from "@/lib/v2/objectives";
import {
  lessonReminder,
  observedPoint,
  activityObjective,
} from "@/lib/v2/coaching";
import { examWindow } from "@/lib/v2/programme-dates";
import type { homeSummary } from "@/lib/v2/coaching-server";
type Summary = Awaited<ReturnType<typeof homeSummary>>;

function subscribeDay(update: () => void) {
  const id = window.setInterval(update, 60000);
  document.addEventListener("visibilitychange", update);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", update);
  };
}

function NextLessonCard() {
  const { data, save, busy, rights } = useStudent();
  const reminder = rights.personalized && lessonReminder(data, today());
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
                lessonReminder: undefined,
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
      {reminder && (
        <p role="status" className="quote">
          {reminder} Prépare ton point à observer.
        </p>
      )}
      <Link className="link" href="/app/paco#preparation">
        Préparer ma leçon <ChevronRight size={17} />
      </Link>
    </section>
  );
}
export default function CoachingHome({ initial }: { initial: Summary }) {
  const { data, attempts, rights, userId, interactive } = useStudent();
  const day = useSyncExternalStore(subscribeDay, today, today);
  const summary =
    rights.personalized && initial?.userId === userId ? initial : null;
  const { name, exam, stage } = data.profile;
  const next = priority(data, attempts, day);
  const schedule = examWindow(exam, day);
  const outcome = summary?.exam === exam ? summary.outcome : null;
  const exerciseId = next.objectiveId && summary?.activities[next.objectiveId];
  const activity =
    exerciseId && next.objectiveId
      ? "/app/entrainement/programme/" +
        next.objectiveId +
        "?exercice=" +
        encodeURIComponent(exerciseId)
      : null;
  const current = activeGoal(data);
  const lesson = [...data.lessons]
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const programmeFirst =
    activity &&
    !data.theme &&
    activityObjective(current?.exerciseId ?? null) === next.objectiveId;
  const recommended = rights.personalized
    ? programmeFirst
      ? null
      : next.exercise
    : daily(day);
  const decision =
    next.skill === "giratoires" &&
    current?.objectiveId === "C2.6" &&
    /décision/i.test(next.goal);
  const practiceHref = summary?.oralResume
    ? "/app/entrainement/oral?id=" + summary.oralResume
    : activity || "/app/entrainement/oral?serie=02";
  const due = summary?.nextReminder && summary.nextReminder <= day;
  return (
    <>
      <section className="hero-card">
        <div className="stack">
          <h1>Salut{name ? " " + name : ""} !</h1>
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
          {interactive && rights.exam && (
            <Link className="primary" href={practiceHref}>
              {summary?.oralResume
                ? "Reprendre avec Paco"
                : "Commencer avec Paco"}
            </Link>
          )}
          <CallButton />
          <Link
            className={interactive && rights.exam ? "secondary" : "primary"}
            href="/app/debrief"
          >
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
      <FirstDebrief />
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
              {next.objectiveId && (
                <span className="muted">
                  {next.objectiveId} · {objectiveLabel(next.objectiveId)}
                </span>
              )}
              {decision && current && (
                <p>
                  Le {frenchDate(current.date)}, tu as signalé une hésitation au
                  giratoire. Aujourd’hui, distingue le moment où tu repères les
                  véhicules de celui où tu décides de t’engager.
                </p>
              )}
              {!decision && <p>{next.reason}</p>}
              <details>
                <summary>
                  {recommended || activity
                    ? "Pourquoi cet exercice ?"
                    : "Pourquoi cette question ?"}
                </summary>
                <p>{decision ? next.reason : observedPoint(next.skill)}</p>
              </details>
              <div className="quote">
                <b>À demander à ton moniteur</b>
                <p>
                  {decision
                    ? "Peux-tu repérer le moment où j’hésite à m’engager ?"
                    : next.question}
                </p>
              </div>
            </>
          )}
          {recommended && <ExerciseCard exercise={recommended} />}
          {activity ? (
            <Link
              className={recommended ? "link" : "secondary"}
              href={activity}
            >
              {recommended
                ? "Retrouver ce point dans mon programme"
                : "Travailler ce point en situation · 3 min"}{" "}
              <ChevronRight size={17} />
            </Link>
          ) : (
            !recommended && (
              <Link className="secondary" href="/app/paco#preparation">
                Préparer ma question · 2 min
              </Link>
            )
          )}
          {due && (
            <Link className="link" href="/app/entrainement/erreurs">
              Un rappel de révision t’attend
            </Link>
          )}
        </section>
        <aside className="stack">
          <LessonVideo />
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
              {schedule.kind === "prepare" && (
                <>
                  <span className="pill">J−{schedule.days}</span>
                  <p>{schedule.priority}</p>
                  <Link className="link" href={schedule.href}>
                    {schedule.activity}
                  </Link>
                </>
              )}
              {schedule.kind === "today" && (
                <p>
                  Jour J. Consulte ces repères seulement à l’arrêt, hors
                  conduite.
                </p>
              )}
              {schedule.kind === "past" && !outcome && (
                <p>As-tu reçu ton résultat ?</p>
              )}
              {outcome === "waiting" && <p>Tu attends ton résultat.</p>}
              {outcome === "passed" && (
                <p>Tu as déclaré avoir réussi ton examen. Bravo !</p>
              )}
              <Link
                className="link"
                href={
                  stage === "retry" && !exam && !outcome
                    ? "/app/entrainement#examen"
                    : "/app/entrainement/examen"
                }
              >
                {outcome === "failed"
                  ? "Mon plan de reprise"
                  : outcome === "passed"
                    ? "Revoir mon retour"
                    : schedule.kind === "past"
                      ? "Indiquer mon résultat"
                      : "Préparer mon passage"}{" "}
                <ChevronRight size={17} />
              </Link>
            </section>
          )}
        </aside>
      </div>
    </>
  );
}
