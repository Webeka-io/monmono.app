"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import {
  ArrowRight,
  CarFront,
  ChevronDown,
  Flag,
  LockKeyhole,
  MessageCirclePlus,
  MessagesSquare,
  BookOpen,
  Trophy,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { skills } from "@/lib/catalog";
import { activeGoal } from "@/lib/coach";
import { frenchDate, today } from "@/lib/model";
import { DrivingSummary, DrivingTime } from "./Driving";
import { ChallengeHistory } from "./Challenges";
import styles from "./progression.module.css";

function NextStep({ goal }: { goal: ReturnType<typeof activeGoal> }) {
  const { data, rights } = useStudent();
  const { stage, nextLesson } = data.profile;
  const first = stage === "beginner" && !data.lessons.length;
  const retry = rights.exam && stage === "retry";
  const prepareFirst = !data.draft && !goal && (first || retry);
  const [expanded, setExpanded] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const longGoal = goal && (goal.goal.length > 100 || goal.goal.includes("\n"));
  const title =
    goal?.goal ||
    (data.draft
      ? "Ton débrief t’attend"
      : first
        ? "Avant ta première leçon"
        : retry
          ? "Prépare ton prochain passage"
          : "Choisis ton prochain objectif");
  const hint = data.draft
    ? "Reprends ton récit pour compléter ton bilan."
    : first
      ? "Prépare avec Paco une question à poser à ton moniteur sur ton installation au volant."
      : retry
        ? "Note ce que tu veux retravailler après l’examen."
        : "Après ta leçon, note une réussite et un point à retravailler dans ton débrief.";
  const debrief = (
    <Link
      className={prepareFirst ? styles.action : "primary"}
      href="/app/debrief"
    >
      <MessageCirclePlus size={20} aria-hidden />
      {data.draft ? "Reprendre mon débrief" : "Faire mon débrief"}
    </Link>
  );
  const preparation =
    retry && !goal ? (
      <Link
        href="/app/entrainement#examen"
        className={prepareFirst ? "primary" : styles.action}
      >
        Revenir sur mon examen <ArrowRight size={17} aria-hidden />
      </Link>
    ) : goal?.question ? (
      <button
        type="button"
        className={styles.action}
        aria-expanded={preparing}
        aria-controls="question"
        onClick={() => setPreparing(!preparing)}
      >
        Préparer ma leçon <ChevronDown size={18} aria-hidden />
      </button>
    ) : (
      <Link
        href="/app/preparation?fiche=1"
        className={prepareFirst ? "primary" : styles.action}
      >
        Préparer ma leçon <ArrowRight size={17} aria-hidden />
      </Link>
    );
  return (
    <section className={styles.next}>
      <div className={styles.scene}>
        <div className={styles.art} aria-hidden="true">
          <Image
            unoptimized
            src="/monmono/paco-complice.webp"
            width={1122}
            height={1402}
            loading="eager"
            alt=""
          />
          <svg
            viewBox="0 0 56 48"
            fill="none"
            stroke="white"
            strokeWidth="5"
            strokeLinecap="round"
          >
            <path d="M37 20 32 4M24 28 5 17M21 42 8 43" />
          </svg>
        </div>
        <div className={styles.focus}>
          <span className={styles.tag}>
            <Flag size={16} aria-hidden />{" "}
            {goal ? "Prochain objectif" : "Prochaine étape"}
          </span>
          <h2 className={longGoal && !expanded ? styles.clamp : undefined}>
            {title}
          </h2>
          {longGoal && (
            <button
              className={styles.inline}
              onClick={() => setExpanded(!expanded)}
              aria-expanded={expanded}
            >
              {expanded ? "Réduire" : "Lire tout l’objectif"}
            </button>
          )}
          <p>
            {goal
              ? `${skills[goal.skill]} · Validé par toi le ${frenchDate(goal.date)}`
              : hint}
          </p>
        </div>
        <div className={styles.actions}>
          {prepareFirst ? preparation : debrief}
          {prepareFirst ? debrief : preparation}
        </div>
      </div>
      {goal?.question && (
        <div id="question" hidden={!preparing} className={styles.question}>
          <strong>
            <MessagesSquare size={19} aria-hidden /> À demander à ton moniteur
            {nextLesson &&
              nextLesson >= today() &&
              ` le ${frenchDate(nextLesson)}`}
          </strong>
          <p>{goal.question}</p>
          <Link href="/app/preparation?fiche=1" className="link">
            Voir ma fiche de préparation <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}

function Driving() {
  const { data, rights } = useStudent();
  const goal = activeGoal(data);
  return (
    <>
      <NextStep key={goal?.id} goal={goal} />
      {rights.fullHistory ? (
        <div className={styles.overview}>
          <DrivingSummary />
          <DrivingTime />
        </div>
      ) : (
        <section className={`panel ${styles.access}`}>
          <LockKeyhole aria-hidden />
          <div>
            <h2>Historique des leçons</h2>
            <p>
              Ton offre inclut le dernier objectif et le débrief. Les offres
              Pilote et Premium donnent accès au bilan détaillé et à
              l’historique complet.
            </p>
          </div>
        </section>
      )}
      <div className={styles.tools}>
        <Link href="/app/parametres#souvenirs" className="link">
          Corriger ou oublier un souvenir
        </Link>
        {rights.exam && data.profile.stage === "retry" && goal && (
          <Link href="/app/entrainement#examen" className="link">
            Revenir sur mon examen
          </Link>
        )}
      </div>
    </>
  );
}

export default function History() {
  const challenges = useSearchParams().get("vue") === "defis";
  return (
    <div className={styles.page}>
      <div className={styles.heading}>
        <h1>
          Ma <span>progression</span>
        </h1>
        <div
          role="group"
          aria-label="Vue de la progression"
          className={styles.views}
        >
          <Link
            aria-current={!challenges ? "page" : undefined}
            href="/app/progression?vue=conduite"
            scroll={false}
          >
            <CarFront aria-hidden size={19} /> Conduite
          </Link>
          <Link
            aria-current={challenges ? "page" : undefined}
            href="/app/progression?vue=defis"
            scroll={false}
          >
            <Trophy aria-hidden size={18} /> Défis
          </Link>
          <Link href="/app/progression">
            <BookOpen aria-hidden size={18} /> Mes bilans
          </Link>
        </div>
      </div>
      {challenges ? <ChallengeHistory /> : <Driving />}
    </div>
  );
}
