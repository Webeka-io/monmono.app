"use client";

import Link from "next/link";
import { ChevronRight, MessageCircle } from "lucide-react";
import { useStudent } from "@/components/Student";
import { useJournal } from "@/components/useJournal";
import { skills } from "@/lib/catalog";
import { activeGoal } from "@/lib/coach";
import { journalPath, suiviPath } from "@/lib/journal/paths";
import { goalText, studentGoal } from "@/lib/journal/priority";
import { frenchDate } from "@/lib/model";
import ui from "./journal.module.css";

export default function Goals() {
  const { userId, data, rights } = useStudent();
  const { days, error, loading, pending, refresh } = useJournal(userId);
  const last = days[0];
  const goal = studentGoal(data, last);
  const confirmed = goal?.confirmed && activeGoal(data);
  return (
    <>
      <section className={ui.status}>
        <h1>Mes objectifs</h1>
        {loading && !last ? (
          <p role="status">Ouverture de tes objectifs…</p>
        ) : error ? (
          <p role="alert">
            {error}{" "}
            <button type="button" className="link" onClick={refresh}>
              Réessayer
            </button>
          </p>
        ) : (
          <>
            {goal ? (
              <>
                <p>Pour la prochaine leçon</p>
                <p className={ui.goal}>{goalText(goal)}</p>
                {confirmed ? (
                  <>
                    {confirmed.question && <p>{confirmed.question}</p>}
                    <small>
                      {skills[confirmed.skill]}
                      {confirmed.objectiveId &&
                        rights.personalized &&
                        " · " + confirmed.objectiveId}
                      {" · "}Validé par toi le {frenchDate(confirmed.date)}
                    </small>
                  </>
                ) : (
                  <small>
                    D’après{" "}
                    <Link href={journalPath(last.date)}>
                      ton bilan du {frenchDate(last.date)}
                    </Link>
                  </small>
                )}
              </>
            ) : (
              <p>
                Tu n’as pas encore d’objectif pour la prochaine leçon. Raconte à
                Paco ce que tu aimerais travailler.
              </p>
            )}
            <div className={ui.actions}>
              <Link
                className="primary"
                href={goal ? "/app/paco?intent=preparer" : "/app/paco"}
              >
                <MessageCircle size={18} aria-hidden />
                {goal ? "Préparer ma leçon avec Paco" : "Parler à Paco"}
              </Link>
              <Link className="link" href="/app/debrief">
                {data.draft
                  ? "Reprendre mon débrief"
                  : "Faire mon débrief sans IA"}
              </Link>
            </div>
          </>
        )}
        {pending && <p role="status">Mise à jour du bilan en attente.</p>}
      </section>
      <Link href={suiviPath} className={ui.trainingLink}>
        Mes repères et mes exercices
        <ChevronRight size={20} aria-hidden />
      </Link>
    </>
  );
}
