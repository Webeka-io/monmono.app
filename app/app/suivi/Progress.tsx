"use client";

import Link from "next/link";
import { useState } from "react";
import { ReservedOption, FirstDebrief } from "@/components/PremiumInvite";
import { Objectives, type ProgressSummary } from "./Objectives";
import { Award, Flag, Heart, MessageSquareQuote, Route } from "lucide-react";
import { useStudent } from "@/components/Student";
import { useJournal } from "@/components/useJournal";
import { Lessons, noteOrigins } from "@/components/Memory";
import { exercises, skills } from "@/lib/catalog";
import { activeGoal, theoryHistory } from "@/lib/coach";
import { available } from "@/lib/practice";
import {
  drivingObservations,
  duration,
  lessonActivity,
  type Observation,
} from "@/lib/progression";
import { frenchDate, today } from "@/lib/model";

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
  const { attempts, rights, data, plan } = useStudent();
  const { first, retries, rows } = theoryHistory(attempts);
  const all = rights.fullHistory && attempts.length < 1000;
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
      {!rows.length ? (
        <Link className="link" href="/app/entrainement">
          Découvrir les exercices
        </Link>
      ) : (
        <>
          {!all && (
            <small className="muted">
              {rights.fullHistory
                ? "Les 1 000 derniers résultats."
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
      )}
    </section>
  );
}

export default function Progression({
  initial: summary,
}: {
  initial: ProgressSummary;
}) {
  const { data, rights, userId } = useStudent();
  const { activeGoal: goal, initialized, error } = useJournal(userId);
  const validated = activeGoal(data);
  const detail =
    validated && goal?.id === validated.id && goal.goal === validated.goal
      ? validated
      : undefined;
  const initial = data.profile.initialMinutes;
  const { minutes, timed } = lessonActivity(data.lessons, today());
  return (
    <>
      <h1>Mon suivi</h1>
      <Link href="/app/progression?tab=progression" className="link">
        Retour à mes bilans
      </Link>
      <FirstDebrief />
      <section className="panel stack">
        <h2>
          <Flag /> Prochain objectif
        </h2>
        {goal ? (
          <>
            <p>
              <strong>{goal.goal}</strong>
              {detail?.objectiveId &&
                rights.personalized &&
                " · " + detail.objectiveId}
            </p>
            <small className="muted">
              {detail && skills[detail.skill] + " · "}
              {goal.origin === "student"
                ? "Choisi par toi"
                : "Proposé par Paco"}{" "}
              le {frenchDate(goal.date)}
            </small>
            {detail?.question && <p className="quote">{detail.question}</p>}
            {!rights.fullHistory && <ReservedOption context="progress" />}
          </>
        ) : !initialized ? (
          <p role="status">Ouverture de ton objectif…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <p>
            Aucun objectif ouvert. Tu peux en choisir un à la fin de ton
            débrief.
          </p>
        )}
        <Link href="/app/debrief" className="primary">
          {data.draft ? "Reprendre mon débrief" : "Faire mon débrief"}
        </Link>
        {rights.exam && data.profile.stage === "retry" && (
          <Link href="/app/entrainement#examen" className="link">
            Revenir sur mon examen
          </Link>
        )}
      </section>
      <Objectives initial={summary} />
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
        <p className="panel">
          L’historique complet est accessible avec les offres Pilote et Premium.
        </p>
      )}
      <Link href="/app/parametres" className="link">
        Corriger ou oublier un souvenir
      </Link>
      <ChallengeHistory />
    </>
  );
}
