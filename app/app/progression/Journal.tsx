"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  ChevronDown,
  MessageCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { useJournal } from "@/components/useJournal";
import type { Day, Fact } from "@/lib/journal/facts";
import { summary } from "@/lib/journal/presentation";
import { activeGoal } from "@/lib/coach";
import { objectiveLabel } from "@/lib/v2/objectives";
import { practiceLabels } from "@/lib/v2/coaching";
import { frenchDate, today } from "@/lib/model";
import ui from "./journal.module.css";

type Journal = ReturnType<typeof useJournal>;

function dayLabel(date: string) {
  const local = new Date(date + "T12:00Z").toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(date.slice(0, 4) !== today().slice(0, 4) && { year: "numeric" }),
  });
  return local[0].toUpperCase() + local.slice(1);
}

function source(fact: Fact) {
  return fact.practiceExcerpt
    ? `${fact.practiceExcerpt} (${fact.excerpt})`
    : fact.excerpt;
}

function Entry({
  day,
  expanded,
  edit,
  announce,
}: {
  day: Day;
  expanded: boolean;
  edit: Journal["edit"];
  announce: (message: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const entry = summary(day);
  const excerpt = day.facts.map(source).join("\n");
  const [text, setText] = useState(excerpt);
  const [date, setDate] = useState(day.date);
  const changed = text.trim() !== excerpt;
  const invalid =
    changed &&
    (text.trim().length > 1200 ||
      text.trim().split(/\n+/).length > 12 ||
      !text.trim());

  async function submit(remove = false) {
    if (busy) return;
    if (
      remove &&
      !window.confirm(
        "Supprimer ce bilan et son objectif ? Tes messages et tes leçons validées resteront disponibles.",
      )
    )
      return;
    setBusy(true);
    setFailure("");
    announce("");
    try {
      const updated = await edit(
        day.date,
        day.version,
        remove ? null : { date, ...(changed && { text: text.trim() }) },
      );
      if (!updated)
        setFailure(
          "Modification non enregistrée. Vérifie ta connexion et la version du bilan.",
        );
      else {
        announce(
          remove
            ? "Bilan supprimé."
            : "Bilan enregistré pour le " + frenchDate(date) + ".",
        );
        setEditing(false);
      }
    } catch {
      setFailure(
        "Modification non enregistrée. Vérifie ta connexion puis réessaie.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className={ui.entry} open={expanded} id={`bilan-${day.date}`}>
      <summary>
        <span>
          <time dateTime={day.date}>{dayLabel(day.date)}</time>
          <strong>{entry.title}</strong>
        </span>
        <ChevronDown size={20} aria-hidden />
      </summary>
      <div className={ui.body}>
        <p className={ui.level}>
          {entry.skill && <span>{entry.skill}</span>}
          <b>{entry.help}</b>
        </p>
        <dl>
          {entry.success && (
            <div>
              <dt>Ce qui a marché</dt>
              <dd>{entry.success}</dd>
            </div>
          )}
          {entry.difficulty && (
            <div>
              <dt>À travailler</dt>
              <dd>{entry.difficulty}</dd>
            </div>
          )}
          {entry.next && (
            <div>
              <dt>Prochaine leçon</dt>
              <dd>{entry.next}</dd>
            </div>
          )}
        </dl>
        {!entry.success && !entry.difficulty && !entry.next && (
          <p>
            {excerpt.split(/\s+/).slice(0, 38).join(" ")}
            {excerpt.split(/\s+/).length > 38 && "…"}
          </p>
        )}
        <Link
          className={ui.chatLink}
          href={`/app/paco?intent=revoir&date=${day.date}`}
        >
          <MessageCircle size={18} aria-hidden /> En reparler avec Paco
        </Link>
        <details className={ui.sources}>
          <summary>Origine et corrections</summary>
          {day.facts.map((fact, index) => (
            <div key={index}>
              <small>
                {fact.turn ? "Ton message" : "Ta correction"} du{" "}
                {frenchDate(fact.at)}
              </small>
              <p>« {source(fact)} »</p>
            </div>
          ))}
          {!editing ? (
            <div className="row">
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => setEditing(true)}
              >
                <Pencil size={15} aria-hidden /> Corriger
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => submit(true)}
              >
                <Trash2 size={15} aria-hidden /> Supprimer le bilan
              </button>
            </div>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                void submit();
              }}
            >
              <label>
                Date de conduite
                <input
                  type="date"
                  required
                  max={today()}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                Contenu du bilan
                <textarea
                  rows={5}
                  required
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                />
              </label>
              <small>
                Si tu modifies ce texte, il remplacera les faits de cette
                journée. Une observation par ligne, 12 lignes et 1 200
                caractères maximum.
              </small>
              {date !== day.date && (
                <p>
                  Si un bilan existe à cette date, les observations seront
                  réunies.
                </p>
              )}
              {invalid && (
                <p role="alert">
                  Garde au moins un fait et vérifie la longueur de ta
                  correction.
                </p>
              )}
              <div className="row">
                <button
                  className="secondary"
                  disabled={busy || invalid || (!changed && date === day.date)}
                >
                  Enregistrer
                </button>
                <button
                  className="link"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false);
                    setDate(day.date);
                    setText(excerpt);
                    setFailure("");
                  }}
                >
                  Annuler
                </button>
              </div>
            </form>
          )}
          {failure && <p role="alert">{failure}</p>}
        </details>
      </div>
    </details>
  );
}

export default function Progression() {
  const { userId, data, rights } = useStudent();
  const requested = useSearchParams().get("date") || "";
  const date =
    /^\d{4}-\d{2}-\d{2}$/.test(requested) && requested <= today()
      ? requested
      : undefined;
  const {
    days,
    preferences,
    loading,
    error,
    pending,
    more,
    loadMore,
    edit,
    refresh,
  } = useJournal(userId, date);
  const selected = days.find((day) => day.date === date) ?? days[0];
  const [message, announce] = useState("");
  const current = days[0] && summary(days[0], days.slice(1));
  const confirmed = activeGoal(data);
  const oldLesson =
    rights.fullHistory && !current
      ? [...data.lessons].sort((a, b) => a.date.localeCompare(b.date)).at(-1)
      : undefined;
  const oldFact = oldLesson?.observations?.findLast(
    (fact) =>
      fact.kind !== "feedback" &&
      fact.kind !== "feeling" &&
      fact.practice !== "unseen",
  );
  const target = confirmed?.goal.trim().split(/(?<=[.!?])\s+/)[0];
  const shortGoal =
    target && target.length > 130
      ? target.slice(0, 127).replace(/\s+\S*$/, "") + "…"
      : target;
  const empty = !days.length && !error && !loading;
  const status =
    current && confirmed && confirmed.date >= days[0].date
      ? (current.goal ? current.observation : current.status) +
        " Prochain objectif · " +
        shortGoal
      : current?.status;
  return (
    <div className={ui.journal}>
      <section className={ui.status}>
        <h1>Où tu en es</h1>
        {current ? (
          <>
            <p>{status}</p>
            <small>D’après ce que tu as raconté à Paco</small>
          </>
        ) : loading ? (
          <p role="status">Ouverture de tes bilans…</p>
        ) : error ? (
          <p>Ton journal est momentanément indisponible.</p>
        ) : oldFact && oldLesson ? (
          <>
            <p>
              {objectiveLabel(oldFact.objectiveId)} ·{" "}
              {oldFact.practice === "unknown"
                ? "À préciser"
                : practiceLabels[oldFact.practice]}
              .{shortGoal && " Prochain objectif · " + shortGoal}
            </p>
            <small>Leçon validée par toi le {frenchDate(oldLesson.date)}</small>
          </>
        ) : confirmed ? (
          <>
            <p>{shortGoal}</p>
            <small>
              Objectif validé par toi le {frenchDate(confirmed.date)}
            </small>
          </>
        ) : (
          <p>Je n’ai pas encore assez d’informations sur ta conduite.</p>
        )}
      </section>
      <section aria-labelledby="bilans">
        <h2 id="bilans">Mes bilans</h2>
        {pending && (
          <p role="status" className="muted">
            Mise à jour du bilan en attente.
          </p>
        )}
        {message && <p role="status">{message}</p>}
        {error && (
          <p role="alert">
            {error}{" "}
            <button type="button" className="link" onClick={refresh}>
              Réessayer
            </button>
          </p>
        )}
        {empty && (
          <div className={ui.empty}>
            <p>
              {data.lessons.length
                ? "Raconte ta dernière leçon à Paco."
                : "Raconte ta première leçon à Paco."}{" "}
              Tu retrouveras ici ce que tu as réussi et ce que tu peux
              travailler.
            </p>
            <Link href="/app/paco?intent=raconter" className="primary">
              <MessageCircle size={19} aria-hidden /> Parler à Paco
            </Link>
            {!preferences.journal && (
              <Link
                className="link"
                href={
                  data.profile.ai
                    ? "/app/parametres#journal"
                    : "/app/parametres#accord-ia"
                }
              >
                Activer mes bilans automatiques
              </Link>
            )}
          </div>
        )}
        {days.map((day) => (
          <Entry
            key={day.date + "." + day.version}
            day={day}
            edit={edit}
            expanded={day === selected}
            announce={announce}
          />
        ))}
        {more && (
          <button className="link" disabled={loading} onClick={loadMore}>
            {loading ? "Chargement…" : "Voir les bilans précédents"}
          </button>
        )}
      </section>
      <Link href="/app/progression?vue=conduite" className={ui.archive}>
        <BookOpen size={18} aria-hidden /> Leçons, heures et éléments validés
      </Link>
    </div>
  );
}
