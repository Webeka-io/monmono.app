"use client";
import { use } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BookOpen, CalendarDays, ChevronRight } from "lucide-react";
import { useStudent } from "@/components/Student";
import { useNavigationReads } from "@/components/NavigationReads";
import { useJournal } from "@/components/useJournal";
import { lessonReminder } from "@/lib/v2/coaching";
import { studentGoal } from "@/lib/journal/priority";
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
  const { nextLesson } = data.profile;
  const last = days[0];
  const entry = last && summary(last);
  const goal = studentGoal(data, last);
  const lesson = [...data.lessons]
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const canPrepare = !!goal;
  const hasPractice = !!(lesson || last);
  const reminder = rights.personalized && lessonReminder(data, today());
  const scheduled = nextLesson && nextLesson >= today();
  if (loading && !last && !error)
    return <p role="status">Ouverture de ton espace…</p>;
  return (
    <div className={ui.home}>
      <section className={ui.intro}>
        <div className={ui.portrait}>
          <Image
            unoptimized
            src="/monmono/paco-conseil.webp"
            alt="Paco"
            width={540}
            height={360}
            priority
          />
        </div>
        <div className={ui.action}>
          {scheduled && (
            <p className={ui.appointment}>
              <CalendarDays size={17} aria-hidden />{" "}
              {reminder || "Leçon du " + frenchDate(nextLesson)}
            </p>
          )}
          {goal?.confirmed ? (
            <>
              <p className={ui.hello}>À ta prochaine leçon</p>
              <h1>{concise(goal.goal)}</h1>
            </>
          ) : goal ? (
            <h1>À ta prochaine leçon, travaille {goal.goal}.</h1>
          ) : (
            <>
              {!hasPractice && (
                <p className={ui.hello}>Salut, moi c’est Paco, ton coach IA.</p>
              )}
              <h1>Comment s’est passée ta dernière leçon&nbsp;?</h1>
            </>
          )}
          <Link
            prefetch={false}
            onNavigate={() => reads?.navigate("/app/paco")}
            className="primary"
            href={
              canPrepare
                ? "/app/paco?intent=preparer"
                : "/app/paco?intent=raconter"
            }
          >
            {canPrepare ? "Préparer ma leçon avec Paco" : "Raconter ma leçon"}{" "}
            <ArrowRight aria-hidden size={19} />
          </Link>
          <Link
            prefetch={false}
            onNavigate={() => reads?.navigate("/app/paco")}
            className="link"
            href={
              canPrepare
                ? "/app/paco?intent=raconter"
                : hasPractice
                  ? "/app/paco?intent=preparer"
                  : "/app/paco?intent=commencer"
            }
          >
            {canPrepare
              ? "Raconter ma dernière leçon"
              : hasPractice
                ? "Préparer ma leçon avec Paco"
                : "Je n’ai pas encore commencé"}
          </Link>
        </div>
      </section>
      {entry && (
        <section className={ui.last}>
          <span className={ui.icon}>
            <BookOpen size={22} aria-hidden />
          </span>
          <div>
            <h2>
              {entry.title} ·{" "}
              <time dateTime={last.date}>{frenchDate(last.date)}</time>
            </h2>
            <p>
              {entry.success ||
                entry.difficulty ||
                entry.next ||
                concise(last.facts[0].excerpt)}
            </p>
          </div>
          <Link
            prefetch={false}
            className="link"
            href={`/app/progression?date=${last.date}`}
          >
            Voir mon bilan <ChevronRight size={17} aria-hidden />
          </Link>
        </section>
      )}
      {!entry && lesson && (
        <section className={ui.last}>
          <span className={ui.icon}>
            <BookOpen size={22} aria-hidden />
          </span>
          <div>
            <h2>
              Leçon du{" "}
              <time dateTime={lesson.date}>{frenchDate(lesson.date)}</time>
            </h2>
            <p>{concise(lesson.success || lesson.difficulty || lesson.work)}</p>
          </div>
          <Link className="link" href="/app/parametres#lecons">
            Voir mes leçons <ChevronRight size={17} aria-hidden />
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
