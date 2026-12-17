"use client";
import { use } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Target,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { useNavigationReads } from "@/components/NavigationReads";
import { useJournal } from "@/components/useJournal";
import { lessonReminder } from "@/lib/v2/coaching";
import {
  goalText,
  pastLessonToConfirm,
  studentGoal,
} from "@/lib/journal/priority";
import { journalPath } from "@/lib/journal/paths";
import { summary } from "@/lib/journal/presentation";
import { frenchDate, today } from "@/lib/model";
import ui from "./home.module.css";

function concise(text: string) {
  if (text.length <= 110) return text;
  const first = text.trim().split(/(?<=[.!?])\s+/)[0];
  return first.length <= 110
    ? first
    : first.slice(0, 107).replace(/\s+\S*$/, "") + "…";
}

export default function CoachingHome() {
  const reads = useNavigationReads();
  const { data, userId, rights, home } = useStudent();
  const initialDay = home ? use(home) : undefined;
  const { days, error, pending, loading, refresh } = useJournal(
    userId,
    undefined,
    initialDay,
  );
  const last = days[0];
  if (loading && !last && !error)
    return <p role="status">Ouverture de ton espace…</p>;

  const { nextLesson, name, stage } = data.profile;
  const day = today();
  const reminder = rights.personalized && lessonReminder(data, day);
  const past = pastLessonToConfirm(data, last, day);
  const goal = studentGoal(data, last);
  // The journal groups a whole day. A newer manual debrief has its own record.
  const lesson = data.lessons
    .filter((item) => item.date <= day && (!last || item.date > last.date))
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const entry = !lesson && last ? summary(last) : undefined;
  const reportDate = lesson?.date || last?.date;
  const welcome = !goal && !reportDate && !data.notes.length && !past;
  const beginner = welcome && stage === "beginner";
  const chat = goal
    ? "/app/paco?intent=preparer"
    : past
      ? "/app/paco?intent=raconter"
      : beginner
        ? "/app/paco?intent=commencer"
        : "/app/paco";
  const excerpt = entry
    ? entry.success || entry.difficulty || last.facts[0].excerpt
    : lesson &&
      (lesson.success ||
        lesson.difficulty ||
        lesson.work ||
        lesson.feedback ||
        lesson.feeling ||
        lesson.followUp?.text);
  return (
    <div className={ui.home} data-welcome={welcome}>
      <section className={ui.intro}>
        <div className={ui.portrait}>
          <Image
            unoptimized
            src="/monmono/paco-conseil.webp"
            alt="Paco"
            width={540}
            height={360}
            preload
          />
        </div>
        <div className={ui.greeting}>
          <h1>
            {welcome
              ? "Salut, moi c’est Paco"
              : name
                ? `Salut ${name}`
                : "Salut"}
            &nbsp;!
          </h1>
          {welcome && (
            <p>
              {beginner
                ? "On prépare ensemble ta première leçon de conduite ?"
                : "Raconte-moi ta leçon, on choisira ensemble ton prochain objectif."}
            </p>
          )}
          {nextLesson && nextLesson >= day && (
            <p className={ui.appointment}>
              <CalendarDays size={19} aria-hidden />
              <time dateTime={nextLesson}>
                {reminder || "Leçon du " + frenchDate(nextLesson)}
              </time>
            </p>
          )}
        </div>
        <Link
          prefetch={false}
          onNavigate={() => reads?.navigate("/app/paco")}
          className="primary"
          href={chat}
        >
          {goal ? "Préparer ma leçon avec Paco" : "Parler à Paco"}
          <ArrowRight aria-hidden size={19} />
        </Link>
      </section>
      {goal && (
        <section className={ui.goal} aria-labelledby="objectif">
          <h2 id="objectif">
            <Target size={23} aria-hidden />
            Mon objectif pour la prochaine leçon
          </h2>
          <p>{goalText(goal)}</p>
          <Link
            prefetch={false}
            onNavigate={() => reads?.navigate("/app/progression")}
            className="link"
            href="/app/progression?tab=objectifs"
          >
            Voir mes objectifs <ChevronRight size={17} aria-hidden />
          </Link>
        </section>
      )}
      {reportDate && (
        <section className={ui.last}>
          <div>
            <h2>
              <BookOpen size={20} aria-hidden />
              {entry ? entry.title + " · " : "Leçon du "}
              <time dateTime={reportDate}>{frenchDate(reportDate)}</time>
            </h2>
            {excerpt && excerpt !== goal?.goal && <p>{concise(excerpt)}</p>}
          </div>
          <Link
            prefetch={false}
            className="link"
            href={
              lesson
                ? "/app/parametres#lesson-" + lesson.id
                : journalPath(reportDate)
            }
          >
            Voir mon bilan
            <ChevronRight size={17} aria-hidden />
          </Link>
        </section>
      )}
      {pending && (
        <p className="muted" role="status">
          Mise à jour du bilan en attente.
        </p>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" className="link" onClick={refresh}>
            Réessayer
          </button>
        </p>
      )}
    </div>
  );
}
