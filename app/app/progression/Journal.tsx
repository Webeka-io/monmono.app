"use client";
import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import type { ProgressSummary } from "./Training";
import { useSearchParams } from "next/navigation";
import Goals from "./Goals";
import Link from "next/link";
import { ChevronDown, MessageCircle, Pencil, Trash2 } from "lucide-react";
import { useStudent } from "@/components/Student";
import { useJournal } from "@/components/useJournal";
import type { Day, Fact } from "@/lib/journal/facts";
import { summary } from "@/lib/journal/presentation";
import { objectiveLabel } from "@/lib/v2/objectives";
import { practiceLabels } from "@/lib/v2/coaching";
import { frenchDate, today } from "@/lib/model";
import ui from "./journal.module.css";

const History = dynamic(() => import("./History"));
type Journal = ReturnType<typeof useJournal>;

const dayFormat = (year: boolean) =>
  new Intl.DateTimeFormat("fr-FR", {
    timeZone: "Europe/Paris",
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(year && { year: "numeric" }),
  });
const recent = dayFormat(false);
const older = dayFormat(true);
function dayLabel(date: string) {
  const format = date.slice(0, 4) === today().slice(0, 4) ? recent : older;
  const local = format.format(new Date(date + "T12:00Z"));
  return local[0].toUpperCase() + local.slice(1);
}

function source(fact: Fact) {
  return fact.practiceExcerpt
    ? `${fact.practiceExcerpt} (${fact.excerpt})`
    : fact.excerpt;
}

function Entry({
  day,
  goals,
  expanded,
  edit,
  announce,
}: {
  day: Day;
  goals: Journal["goals"];
  expanded: boolean;
  edit: Journal["edit"];
  announce: (message: string) => void;
}) {
  const { clearReplyAudio } = useStudent();
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");
  const entry = summary(day);
  const linked = goals.filter((goal) => goal.lessonDates.includes(day.date));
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
        "Supprimer ce bilan et les suggestions qui en dépendent ? Tes messages et tes leçons validées resteront disponibles.",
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
        clearReplyAudio();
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
          {linked.map((goal) => (
            <div key={goal.id}>
              <dt>
                {goal.origin === "student"
                  ? "Ton objectif pour cette séance"
                  : "Objectif proposé par Paco"}
              </dt>
              <dd>{goal.goal}</dd>
            </div>
          ))}
        </dl>
        {!entry.success && !entry.difficulty && !linked.length && (
          <p>
            {excerpt.split(/\s+/).slice(0, 38).join(" ")}
            {excerpt.split(/\s+/).length > 38 && "…"}
          </p>
        )}
        <Link
          prefetch={false}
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

function Reports({
  date,
  journal,
  children,
}: {
  date?: string;
  journal: Journal;
  children: ReactNode;
}) {
  const { data, rights } = useStudent();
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
    goals,
    activeGoal,
  } = journal;
  const selected = date ? days.find((day) => day.date === date) : days[0];
  const visible =
    selected && date
      ? [selected, ...days.filter((day) => day !== selected)]
      : days;
  const [message, announce] = useState("");
  const current = selected && summary(selected, days);
  const oldLesson =
    rights.fullHistory && !current
      ? data.lessons
          .filter((lesson) => !date || lesson.date === date)
          .sort((a, b) => a.date.localeCompare(b.date))
          .at(-1)
      : undefined;
  const priorGoal = date
    ? goals.find((goal) => goal.id === oldLesson?.id)
    : activeGoal;
  const oldFact = oldLesson?.observations?.findLast(
    (fact) =>
      fact.kind !== "feedback" &&
      fact.kind !== "feeling" &&
      fact.practice !== "unseen",
  );
  const empty = !days.length && !error && !loading;
  return (
    <div className={ui.journal}>
      <section className={ui.status}>
        <h1>Où tu en es</h1>
        {current ? (
          <>
            <p>{current.goal ? current.observation : current.status}</p>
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
              .
            </p>
            <small>Leçon validée par toi le {frenchDate(oldLesson.date)}</small>
          </>
        ) : priorGoal ? (
          <>
            <p>{priorGoal.goal}</p>
            <small>
              {priorGoal.origin === "student"
                ? "Objectif choisi par toi"
                : "Objectif proposé par Paco"}{" "}
              le {frenchDate(priorGoal.date)}
            </small>
          </>
        ) : date ? (
          <p>Pas de bilan disponible pour le {frenchDate(date)}.</p>
        ) : (
          <p>Je n’ai pas encore assez d’informations sur ta conduite.</p>
        )}
      </section>
      <section aria-labelledby="bilans">
        <h2 id="bilans">Mes bilans</h2>
        {date && (
          <Link className="link" href="/app/progression?tab=progression">
            Voir tous mes bilans
          </Link>
        )}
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
            <Link
              prefetch={false}
              href="/app/paco?intent=raconter"
              className="primary"
            >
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
        {visible.map((day) => (
          <Entry
            key={day.date + "." + day.version}
            day={day}
            goals={goals}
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
      {children}
    </div>
  );
}

const tabs = [
  ["objectifs", "Objectifs"],
  ["progression", "Progression"],
] as const;

export default function Journal({
  requested,
  history,
}: {
  requested?: string;
  history: Promise<ProgressSummary>;
}) {
  const { userId } = useStudent();
  const search = useSearchParams();
  const date = search.get("date") === requested ? requested : undefined;
  const active =
    date || search.get("tab") === "progression" ? "progression" : "objectifs";
  const journal = useJournal(userId, date);

  function choose(tab: (typeof tabs)[number][0]) {
    // A second key press can arrive before useSearchParams has re-rendered.
    // pushState updates location synchronously, including on rapid tab changes.
    const current = new URLSearchParams(window.location.search);
    if (
      tab !== (current.get("tab") ?? "objectifs") ||
      current.has("date") ||
      current.has("section")
    )
      window.history.pushState(null, "", "/app/progression?tab=" + tab);
  }
  return (
    <div className={ui.page} key={userId}>
      <div role="tablist" aria-label="Mon suivi" className={ui.tabs}>
        {tabs.map(([tab, label], index) => (
          <button
            key={tab}
            type="button"
            id={"tab-" + tab}
            role="tab"
            aria-selected={tab === active}
            tabIndex={tab === active ? 0 : -1}
            aria-controls={"panel-" + tab}
            onClick={() => choose(tab)}
            onKeyDown={(event) => {
              if (
                !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)
              )
                return;
              event.preventDefault();
              const next =
                event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index;
              const target = tabs[next][0];
              document.getElementById("tab-" + target)?.focus();
              choose(target);
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {tabs.map(([tab]) => (
        <div
          key={tab}
          id={"panel-" + tab}
          role="tabpanel"
          aria-labelledby={"tab-" + tab}
          tabIndex={0}
          hidden={active !== tab}
        >
          {active === tab &&
            (tab === "objectifs" ? (
              <Goals journal={journal} />
            ) : (
              <Reports journal={journal} date={date}>
                <History
                  initial={history}
                  expanded={search.get("section") === "suivi"}
                />
              </Reports>
            ))}
        </div>
      ))}
    </div>
  );
}
