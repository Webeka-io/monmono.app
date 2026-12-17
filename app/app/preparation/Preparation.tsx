"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, CalendarCheck, Check } from "lucide-react";
import { useStudent } from "@/components/Student";
import { frenchDate, today } from "@/lib/model";
import {
  observedPoint,
  previousSuccess,
  lessonReminder,
} from "@/lib/v2/coaching";
import { activeGoal, priority } from "@/lib/coach";

export default function Preparation() {
  const { data, save, userId, attempts, plan } = useStudent();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const goal = activeGoal(data);
  const previous = previousSuccess(data);
  const reminder = lessonReminder(data, today());
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const date = data.profile.nextLesson;
  const next = plan === "free" ? goal : priority(data, attempts, today());
  return (
    <div className="stack narrow tw:w-full">
      <Link href="/app" className="link tw:self-start">
        <ArrowLeft aria-hidden size={16} /> Retour à l’accueil
      </Link>
      <section className="panel stack">
        <h1 className="tw:flex tw:items-center tw:gap-3">
          <CalendarCheck aria-hidden /> Préparer ma leçon
        </h1>
        <p>
          {next?.goal || "Choisis une situation à revoir avec ton moniteur."}
        </p>
        {plan !== "free" && next && (
          <>
            {date && date >= today() && (
              <small className="muted">
                {reminder || "Leçon du " + frenchDate(date)}
              </small>
            )}
            <div className="quote">
              <b>Le point à observer</b>
              <p>{observedPoint(next.skill)}</p>
            </div>
            {previous && (
              <div>
                <b>Ta réussite du {frenchDate(previous.date)}</b>
                <p>{previous.text}</p>
              </div>
            )}
          </>
        )}
        <span className="eyebrow">À demander au moniteur</span>
        <strong>
          {next?.question ||
            "Que puis-je observer à la prochaine leçon pour repérer mes progrès ?"}
        </strong>
        {plan !== "free" && date && date >= today() && (
          <label>
            <input
              type="checkbox"
              checked={optimistic ?? data.lessonReminder === date}
              disabled={pending}
              onChange={async (e) => {
                setOptimistic(e.target.checked);
                setPending(true);
                setError(
                  !(await save({
                    ...data,
                    lessonReminder: e.target.checked ? date : undefined,
                  })),
                );
                setOptimistic(null);
                setPending(false);
              }}
            />
            Me le rappeler sur l’accueil la veille et le jour de la leçon
          </label>
        )}
        {data.prepared && (
          <p role="status">
            <Check size={16} /> Préparation notée le {frenchDate(data.prepared)}
            .
          </p>
        )}
        {plan !== "free" && data.prepared !== today() && (
          <button
            className="secondary"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              setError(
                !(await save(
                  { ...data, prepared: today() },
                  "preparation",
                  goal?.id || userId,
                )),
              );
              setPending(false);
            }}
          >
            J’ai préparé ma leçon
          </button>
        )}
        {error && <p role="alert">Préparation non enregistrée. Réessaie.</p>}
      </section>
    </div>
  );
}
