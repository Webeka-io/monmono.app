"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useState } from "react";
import { ReservedOption, FirstDebrief } from "@/components/PremiumInvite";
import { Training, type ProgressSummary } from "./Training";
import ui from "./journal.module.css";
import {
  Award,
  ChevronDown,
  Heart,
  MessageSquareQuote,
  Route,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { Lessons, noteOrigins } from "@/components/Memory";
import { exercises } from "@/lib/catalog";
import { theoryHistory } from "@/lib/coach";
import { available } from "@/lib/practice";
import {
  drivingObservations,
  duration,
  lessonActivity,
  type Observation,
} from "@/lib/progression";
import { frenchDate, today, type Attempt } from "@/lib/model";

const origins = {
  ...noteOrigins,
  lesson: "Mon débrief",
  followUp: "Retour sur objectif",
};

function Observations({
  entries,
  empty,
}: {
  entries: Observation[];
  empty: string;
}) {
  if (!entries.length) return <p className="muted">{empty}</p>;
  return (
    <>
      {entries.map(({ id, text, origin, date, label }) => (
        <article key={origin + id}>
          {label && <strong>{label}</strong>}
          <p className="tw:whitespace-pre-wrap">{text}</p>
          <small className="muted">
            {origins[origin]} · {frenchDate(date)}
          </small>
        </article>
      ))}
    </>
  );
}

function SkillHistory() {
  const { data } = useStudent();
  const observations = drivingObservations(data, today());
  return (
    <div className="fields">
      <section className="panel stack">
        <h2>
          <Award /> Mes réussites
        </h2>
        <Observations
          entries={observations.success}
          empty="Tes prochaines réussites apparaîtront ici."
        />
      </section>
      <section className="panel stack">
        <h2>
          <Route /> Mes difficultés
        </h2>
        <Observations
          entries={observations.difficulty}
          empty="Aucune difficulté à reprendre pour le moment."
        />
      </section>
      <section className="panel stack">
        <h2>
          <Heart /> Mon ressenti
        </h2>
        <Observations
          entries={observations.feeling}
          empty="Tu n’as pas encore noté ton ressenti."
        />
      </section>
      <section className="panel stack">
        <h2>
          <MessageSquareQuote /> Retours du moniteur
        </h2>
        <p className="muted">Ce que tu rapportes de tes leçons.</p>
        <Observations
          entries={observations.feedback}
          empty="Aucun retour renseigné."
        />
      </section>
    </div>
  );
}

function ChallengeHistory() {
  const { userId, attempts, rights, data, plan } = useStudent();
  const [history, setHistory] = useState<Attempt[]>([]);
  const [status, setStatus] = useState<
    "loading" | "error" | "more" | "complete"
  >("loading");
  const last = history.at(-1);
  useEffect(() => {
    if (!rights.fullHistory || status !== "loading") return;
    const controller = new AbortController();
    const query = last
      ? "?" + new URLSearchParams({ before: last.created_at, id: last.id })
      : "";
    fetch("/api/attempt" + query, {
      headers: { "x-student": userId },
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) {
          if (!controller.signal.aborted && response.status === 403)
            setHistory([]);
          throw Error();
        }
        const page: { rows: Attempt[]; more: boolean } = await response.json();
        if (controller.signal.aborted) return;
        setHistory((previous) => previous.concat(page.rows));
        setStatus(page.more ? "more" : "complete");
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus("error");
      });
    return () => controller.abort();
  }, [rights.fullHistory, userId, last, status]);
  const { first, retries, rows } = theoryHistory(
    rights.fullHistory ? history : attempts,
  );
  const all = rights.fullHistory && status === "complete";
  const [filter, setFilter] = useState("");
  const filtered =
    rows.length > 1 && filter
      ? rows.filter((row) => row.correct === (filter === "correct"))
      : rows;
  return (
    <section className="panel stack">
      <h2>Résultats des défis</h2>
      <p>
        Les réponses aux exercices mesurent tes connaissances théoriques. Elles
        ne changent pas ton bilan de conduite.
      </p>
      {!rows.length && (!rights.fullHistory || all) ? (
        <Link className="link" href="/app/entrainement">
          Découvrir les exercices
        </Link>
      ) : rows.length ? (
        <>
          {!all && (
            <small className="muted">
              {rights.fullHistory
                ? `Les ${rows.length.toLocaleString("fr-FR")} derniers résultats.`
                : "Ton dernier résultat."}
            </small>
          )}
          {all && (
            <div className="fields">
              <p>
                Premières tentatives
                <br />
                <strong>
                  {first.correct} sur {first.total}
                </strong>
              </p>
              <p>
                Nouveaux essais
                <br />
                <strong>
                  {retries.total
                    ? `${retries.correct} sur ${retries.total}`
                    : "Aucun"}
                </strong>
              </p>
            </div>
          )}
          {rows.length > 1 && (
            <label>
              Filtrer les résultats
              <select
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">Tous</option>
                <option value="correct">Réussis</option>
                <option value="retry">À revoir</option>
              </select>
            </label>
          )}
          {!filtered.length && (
            <p role="status">Aucune tentative dans cette catégorie.</p>
          )}
          {filtered.map((attempt) => {
            const exercise = exercises.find(
              (ex) =>
                ex.id === attempt.exercise_id &&
                ex.version === attempt.version &&
                ex.status === "published" &&
                (ex.gearbox === "all" || ex.gearbox === data.profile.gearbox),
            );
            return (
              <details key={attempt.id}>
                <summary>
                  {exercise?.title || "Exercice archivé"} ·{" "}
                  {attempt.correct ? "Réussi" : "À revoir"}
                </summary>
                <p className="muted">
                  {frenchDate(attempt.created_at)} · Version {attempt.version}
                  {all &&
                    (attempt.initial
                      ? " · Première tentative"
                      : " · Nouvel essai")}
                </p>
                {!exercise && (
                  <p>
                    Activité archivée · {attempt.exercise_id}. Réponse{" "}
                    {attempt.choice + 1}.
                  </p>
                )}
                {exercise && (
                  <>
                    <p>Ton choix · {exercise.choices[attempt.choice]}</p>
                    <p>
                      <strong>{exercise.correction}</strong>{" "}
                      {exercise.explanation}
                    </p>
                    {available(exercise, plan, data.profile) && (
                      <Link
                        href={"/app/entrainement/" + exercise.id}
                        className="link"
                      >
                        Refaire ce défi
                      </Link>
                    )}
                  </>
                )}
              </details>
            );
          })}
        </>
      ) : null}
      {rights.fullHistory &&
        !all &&
        (status === "loading" ? (
          <p role="status">Chargement des résultats…</p>
        ) : (
          <>
            {status === "error" && (
              <p role="alert">Impossible de charger tes résultats.</p>
            )}
            <button
              type="button"
              className="link"
              onClick={() => setStatus("loading")}
            >
              {status === "error"
                ? "Réessayer"
                : "Voir les résultats précédents"}
            </button>
          </>
        ))}
    </section>
  );
}

function Records({ summary }: { summary: Promise<ProgressSummary> }) {
  const training = use(summary);
  const { data, rights, attempts } = useStudent();
  const initial = data.profile.initialMinutes;
  const { minutes, timed } = lessonActivity(data.lessons, today());
  return (
    <>
      <FirstDebrief />
      <div className="row">
        <Link href="/app/debrief" className="secondary">
          {data.draft ? "Reprendre mon débrief" : "Faire mon débrief"}
        </Link>
        {rights.exam && data.profile.stage === "retry" && (
          <Link href="/app/entrainement#examen" className="link">
            Revenir sur mon examen
          </Link>
        )}
      </div>
      <Training initial={training} />
      {rights.fullHistory ? (
        <>
          <SkillHistory />
          <section className="panel stack">
            <h2>Temps de conduite</h2>
            {(initial !== null || timed > 0) && (
              <strong>{duration((initial ?? 0) + minutes)}</strong>
            )}
            <p>
              Déclaré à l’arrivée ·{" "}
              {initial === null ? "Non renseigné" : duration(initial)}
            </p>
            <p>
              Durées ajoutées ·{" "}
              {timed ? `${minutes} min` : "Aucune durée renseignée"}
            </p>
            {timed < data.lessons.length && (
              <small className="muted">
                Les séances sans durée sont exclues du calcul.
              </small>
            )}
          </section>
          <Lessons />
        </>
      ) : (
        <div className="panel stack">
          <p>
            L’historique complet est accessible avec les offres Pilote et
            Premium.
          </p>
          <ReservedOption context="progress" />
        </div>
      )}
      <Link href="/app/parametres#souvenirs" className="link">
        Corriger ou oublier un souvenir
      </Link>
      <ChallengeHistory key={String(rights.fullHistory) + attempts[0]?.id} />
    </>
  );
}

export default function History({
  initial,
  expanded,
}: {
  initial: Promise<ProgressSummary>;
  expanded: boolean;
}) {
  // Avoid mounting all lessons and attempts on a normal journal visit.
  // Keep the editors mounted once opened, so folding does not discard a draft.
  const [loaded, setLoaded] = useState(expanded);
  return (
    <details
      id="suivi"
      className={ui.history}
      open={expanded}
      onToggle={(event) => {
        if (event.currentTarget.open) setLoaded(true);
      }}
    >
      <summary>
        <h2>Mon suivi</h2>
        <ChevronDown size={20} aria-hidden />
        <span>Repères de formation, heures, leçons validées et exercices</span>
      </summary>
      {(expanded || loaded) && (
        <div className="stack">
          <Suspense fallback={<p role="status">Ouverture de ton suivi…</p>}>
            <Records summary={initial} />
          </Suspense>
        </div>
      )}
    </details>
  );
}
