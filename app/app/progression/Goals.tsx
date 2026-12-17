"use client";
import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Flag, MessageCircle, Pencil } from "lucide-react";
import { useStudent } from "@/components/Student";
import type { useJournal } from "@/components/useJournal";
import type { GoalRecord } from "@/lib/journal/goals";
import { skills } from "@/lib/catalog";
import { activeGoal } from "@/lib/coach";
import { suiviPath } from "@/lib/journal/paths";
import { frenchDate } from "@/lib/model";
import ui from "./journal.module.css";

type Journal = ReturnType<typeof useJournal>;

const status = {
  open: "À travailler",
  tried: "Essayé",
  retry: "À retravailler",
  success: "Réussi selon toi",
  replaced: "Remplacé",
} satisfies Record<GoalRecord["status"], string>;

function Goal({
  record,
  journal,
  announce,
}: {
  record: GoalRecord;
  journal: Journal;
  announce: (message: string) => void;
}) {
  const { data, rights } = useStudent();
  const [editing, edit] = useState(false);
  const [saving, busy] = useState(false);
  const [goal, setGoal] = useState(record.goal);
  const [criterion, setCriterion] = useState(record.criterion);
  const lesson = data.lessons.find((item) => item.id === record.id);
  const note = data.notes.find((item) => item.id === record.id);
  const validated =
    record.active && record.origin === "student" ? activeGoal(data) : null;
  const detail =
    validated?.id === record.id && validated.goal === record.goal
      ? validated
      : undefined;
  const canEdit = journal.preferences.journal;
  async function submit(action: "edit" | "missed") {
    if (saving) return;
    busy(true);
    announce("");
    const ok =
      action === "edit"
        ? await journal.editGoal(record, goal.trim(), criterion.trim())
        : await journal.missed(record);
    busy(false);
    if (ok) {
      edit(false);
      announce(
        action === "edit"
          ? "Objectif corrigé."
          : "Objectif gardé pour une prochaine leçon.",
      );
    }
  }

  return (
    <article className={record.active ? ui.current : ui.past}>
      <div className={ui.goalMeta}>
        <strong>{status[record.status]}</strong>
        <span>
          {record.origin === "student" ? "Choisi par toi" : "Proposé par Paco"}
          {" · "}
          <time dateTime={record.date}>{frenchDate(record.date)}</time>
          {detail?.skill && " · " + skills[detail.skill]}
          {detail?.objectiveId &&
            rights.personalized &&
            " · " + detail.objectiveId}
        </span>
      </div>
      {editing ? (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            void submit("edit");
          }}
        >
          <label>
            Mon objectif
            <textarea
              required
              maxLength={200}
              rows={3}
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
            />
          </label>
          <label>
            Comment le vérifier
            <textarea
              required
              maxLength={200}
              rows={3}
              value={criterion}
              onChange={(event) => setCriterion(event.target.value)}
            />
          </label>
          <div className="row">
            <button
              type="submit"
              className="secondary"
              disabled={
                saving ||
                !goal.trim() ||
                !criterion.trim() ||
                (goal.trim() === record.goal &&
                  criterion.trim() === record.criterion)
              }
            >
              Enregistrer
            </button>
            <button
              type="button"
              className="link"
              disabled={saving}
              onClick={() => {
                setGoal(record.goal);
                setCriterion(record.criterion);
                edit(false);
              }}
            >
              Annuler
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className={ui.goalText}>{record.goal}</p>
          {record.criterion && record.criterion !== record.goal && (
            <p>
              <strong>Comment le vérifier</strong>
              <br />
              <span>{record.criterion}</span>
            </p>
          )}
          {record.missed && (
            <p>
              Pas eu l’occasion de l’essayer.
              {record.active && " On garde cet objectif."}
            </p>
          )}
          {record.active && (
            <Link
              href={`/app/paco?intent=bilan&goalId=${record.id}`}
              className="primary"
            >
              <MessageCircle size={18} aria-hidden /> Faire le point avec Paco
            </Link>
          )}
          <div className={ui.actions}>
            {canEdit ? (
              <>
                <button
                  type="button"
                  className="link"
                  disabled={saving}
                  onClick={() => edit(true)}
                >
                  <Pencil size={15} aria-hidden /> Corriger l’objectif
                </button>
                {record.active && !record.missed && (
                  <button
                    type="button"
                    className="link"
                    disabled={saving}
                    onClick={() => submit("missed")}
                  >
                    Pas eu l’occasion
                  </button>
                )}
              </>
            ) : (
              (lesson || note) && (
                <Link
                  className="link"
                  href={
                    lesson
                      ? "/app/parametres#lecons"
                      : "/app/parametres#souvenirs"
                  }
                >
                  Corriger l’objectif
                </Link>
              )
            )}
            {record.lessonDate && (
              <Link
                href={`/app/progression?date=${record.lessonDate}`}
                className="link"
              >
                Bilan du {frenchDate(record.lessonDate)}
              </Link>
            )}
          </div>
        </>
      )}
    </article>
  );
}

export default function Goals({ journal }: { journal: Journal }) {
  const { data } = useStudent();
  const [message, announce] = useState("");
  const { activeGoal, goals, loading, error, pending, refresh, preferences } =
    journal;
  const previous = goals.filter((goal) => !goal.active);
  return (
    <div className={ui.journal}>
      <section className={ui.objectives}>
        <h1>
          <Flag size={24} aria-hidden /> Mon objectif
        </h1>
        {pending && <p role="status">Mise à jour de ton suivi en attente.</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button type="button" className="link" onClick={refresh}>
              Réessayer
            </button>
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {activeGoal ? (
          <Goal
            key={activeGoal.id + "." + activeGoal.version}
            record={activeGoal}
            journal={journal}
            announce={announce}
          />
        ) : loading ? (
          <p role="status">Ouverture de tes objectifs…</p>
        ) : (
          !error && (
            <div className={ui.empty}>
              <p>
                Tu n’as pas d’objectif en cours. Parle de ta conduite à Paco
                pour choisir un point à essayer à ta prochaine leçon.
              </p>
              <Link href="/app/paco" className="primary">
                <MessageCircle size={19} aria-hidden /> Parler à Paco
              </Link>
            </div>
          )
        )}
        {!preferences.journal && !loading && !error && (
          <Link
            className="link"
            href={
              data.profile.ai
                ? "/app/parametres#journal"
                : "/app/parametres#accord-ia"
            }
          >
            Activer le suivi automatique avec Paco
          </Link>
        )}
      </section>
      <Link href={suiviPath} className={ui.trainingLink}>
        Mes repères et mes exercices
        <ChevronRight size={20} aria-hidden />
      </Link>
      {previous.length > 0 && (
        <section aria-labelledby="historique">
          <h2 id="historique">Mes objectifs précédents</h2>
          {previous.map((goal) => (
            <Goal
              key={goal.id + "." + goal.version}
              record={goal}
              journal={journal}
              announce={announce}
            />
          ))}
        </section>
      )}
    </div>
  );
}
