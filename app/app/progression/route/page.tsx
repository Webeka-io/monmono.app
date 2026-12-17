"use client";

import Link from "next/link";
import { ArrowLeft, Check, IdCard } from "lucide-react";
import { useId, useLayoutEffect, useRef } from "react";
import { useStudent } from "@/components/Student";
import { practiceProgress, type PracticeState } from "@/lib/coach";
import type { Skill } from "@/lib/catalog";
import { connectRoad } from "../road";
import { RoadCar } from "../RoadCar";
import styles from "../road.module.css";

type Theme = Exclude<Skill, "stress" | "examen">;
const labels: Record<Theme, string> = {
  installation: "Installation",
  commandes: "Commandes",
  embrayage: "Embrayage",
  trajectoire: "Trajectoire",
  controles: "Angles morts",
  allure: "Allure",
  priorites: "Priorités",
  giratoires: "Giratoires",
  manoeuvres: "Manœuvres",
  anticipation: "Anticipation",
  insertion: "Insertion",
  voies: "Voies rapides",
  autonomie: "Autonomie",
};

const stages = [
  {
    title: "Maîtriser la voiture",
    themes: ["installation", "commandes", "embrayage", "trajectoire"],
  },
  {
    title: "Circuler au quotidien",
    themes: ["controles", "allure", "priorites", "giratoires", "manoeuvres"],
  },
  {
    title: "Gérer les situations complexes",
    themes: ["anticipation", "insertion", "voies"],
  },
  { title: "Conduire en autonomie", themes: ["autonomie"] },
] satisfies { title: string; themes: Theme[] }[];

const states = {
  resolved: "Réussi seul",
  active: "En cours",
  unknown: "Non renseigné",
} satisfies Record<PracticeState, string>;

function Skills({
  themes,
  progress,
}: {
  themes: Theme[];
  progress: ReadonlyMap<Skill, PracticeState>;
}) {
  return (["resolved", "active", "unknown"] as const).map((state) => {
    const group = themes.filter((theme) => progress.get(theme) === state);
    if (!group.length) return null;
    return (
      <div key={state} className={styles.group} data-state={state}>
        {state !== "unknown" && <div aria-hidden="true">{states[state]}</div>}
        <ul role="list">
          {group.map((theme) => (
            <li key={theme}>
              <span className={styles.dot} aria-hidden="true">
                {state === "resolved" && <Check size="75%" strokeWidth={4} />}
              </span>
              <span>
                {labels[theme]}
                <span className="tw:sr-only"> — {states[state]}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  });
}

export default function SkillsRoad() {
  const { data } = useStudent();
  const progress = practiceProgress(data);
  const road = useRef<HTMLDivElement>(null);
  const track = useId();

  useLayoutEffect(() => connectRoad(road.current!), []);

  return (
    <div className={styles.route} ref={road}>
      <h1 className="tw:sr-only">Ma route vers le permis</h1>
      <svg className={styles.surface} aria-hidden="true" fill="none">
        <defs>
          <path id={track} data-track="" />
        </defs>
        <use href={`#${track}`} className={styles.shoulder} />
        <use href={`#${track}`} className={styles.asphalt} />
        <use href={`#${track}`} className={styles.edges} />
        <use href={`#${track}`} className={styles.lane} />
        <use href={`#${track}`} className={styles.dashes} />
      </svg>
      <Link
        href="/app"
        prefetch={false}
        aria-label="Départ — Retour à l’accueil"
        className={styles.sign}
      >
        <ArrowLeft aria-hidden="true" strokeWidth={3} />
        Départ
      </Link>
      <div className={styles.start} data-start="" aria-hidden="true" />
      <ol
        className={styles.steps}
        role="list"
        aria-label="Compétences pratiques"
      >
        {stages.map(({ title, themes }, index) => (
          <li key={title} className={styles.step} data-stage="">
            <div className={styles.text}>
              <h2>
                <span className={styles.bend} data-bend="">
                  <span className={styles.marker}>C{index + 1}</span>
                </span>{" "}
                {title}
              </h2>
              <Skills themes={themes} progress={progress} />
            </div>
          </li>
        ))}
      </ol>
      <div className={styles.finish} data-finish="" aria-hidden="true" />
      <div className={styles.sign}>
        <IdCard aria-hidden="true" /> Permis
      </div>
      <RoadCar />
    </div>
  );
}
