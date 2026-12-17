"use client";
import { use } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  ChevronRight,
  Flag,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { useNavigationReads } from "@/components/NavigationReads";
import { useJournal } from "@/components/useJournal";
import { lessonReminder } from "@/lib/v2/coaching";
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
  const {
    days,
    activeGoal: goal,
    error,
    pending,
    loading,
    refresh,
  } = useJournal(userId, undefined, initialDay);
  const { nextLesson } = data.profile;
  const last = days[0];
  const entry = last && summary(last);
  const lesson = [...data.lessons]
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const hasPractice = !!(lesson || last);
  const beginner = !hasPractice && data.profile.stage === "beginner";
  const reminder = rights.personalized && lessonReminder(data, today());
  const scheduled = nextLesson && nextLesson >= today();
  if (loading && !goal && !last && !error)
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
          {goal ? (
            <h1>Ta prochaine leçon</h1>
          ) : (
            <>
              {!hasPractice && (
                <p className={ui.hello}>Salut, moi c’est Paco, ton coach IA.</p>
              )}
              <h1>
                {beginner
                  ? "On prépare ta première leçon ?"
                  : "Comment s’est passée ta dernière leçon ?"}
              </h1>
            </>
          )}
          <Link
            prefetch={false}
            onNavigate={() => reads?.navigate("/app/paco")}
            className="primary"
            href={
              goal
                ? `/app/paco?intent=preparer&goalId=${goal.id}`
                : beginner
                  ? "/app/paco?intent=commencer"
                  : "/app/paco"
            }
          >
            {goal ? "Préparer ma leçon avec Paco" : "Parler à Paco"}{" "}
            <ArrowRight aria-hidden size={19} />
          </Link>
          {goal && (
            <section className={ui.goal} aria-labelledby="objectif">
              <h2 id="objectif">
                <Flag size={19} aria-hidden /> Mon objectif pour la prochaine
                leçon
              </h2>
              <p>{goal.goal}</p>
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
          <Link prefetch={false} className="link" href="/app/parametres#lecons">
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
