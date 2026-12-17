"use client";

import Link from "next/link";
import { ReservedOption, FirstDebrief } from "@/components/PremiumInvite";
import { Objectives, type ProgressSummary } from "./Objectives";
import { Award, Flag, Heart, MessageSquareQuote, Route } from "lucide-react";
import { useStudent } from "@/components/Student";
import { Lessons, noteOrigins } from "@/components/Memory";
import { exercises, skills } from "@/lib/catalog";
import { activeGoal, openDifficulties, theoryHistory } from "@/lib/coach";
import { frenchDate, today, type Note } from "@/lib/model";

type Entry = { text: string; source: string; date: string; label?: string };

function Observations({ entries, empty }: { entries: Entry[]; empty: string }) {
  if (!entries.length) return <p className="muted">{empty}</p>;
  return (
    <>
      {[...entries]
        .sort((a, b) => b.date.localeCompare(a.date))
        .map(({ text, source, date, label }, index) => (
          <article key={index}>
            {label && <strong>{label}</strong>}
            <p className="tw:whitespace-pre-wrap">{text}</p>
            <small className="muted">
              {source} · {frenchDate(date)}
            </small>
          </article>
        ))}
    </>
  );
}

function SkillHistory() {
  const { data } = useStudent();
  const notes = (kind: Note["kind"]) =>
    data.notes
      .filter((item) => item.kind === kind)
      .map((note) => ({
        ...note,
        source: noteOrigins[note.origin],
      }));
  function entries(field: "feedback" | "feeling" | "success"): Entry[] {
    return [
      ...data.lessons
        .filter((l) => l[field])
        .map((l) => ({ text: l[field], date: l.date, source: "Mon débrief" })),
      ...notes(field),
    ];
  }
  const successes = entries("success");
  const feelings = entries("feeling");
  const difficulties: Entry[] = [];
  for (const lesson of data.lessons) {
    if (lesson.followUp?.result === "alone") {
      const target = lesson.followUp.id;
      const goal =
        data.lessons.find((l) => l.id === target)?.goal ||
        data.notes.find((n) => n.id === target)?.text;
      if (goal)
        successes.push({
          text: goal,
          label: "Réalisé seul selon toi",
          source: "Retour sur objectif",
          date: lesson.date,
        });
    }
    if (lesson.difficulty && !lesson.skill) {
      difficulties.push({
        text: lesson.difficulty,
        source: "Mon débrief",
        date: lesson.date,
      });
    }
  }
  const open = openDifficulties(data, today());
  for (const item of open) {
    const note = data.notes.find((n) => n.id === item.id);
    const lesson = data.lessons.find((l) => l.id === item.id);
    const label = item.recurring
      ? "Difficulté récurrente"
      : lesson?.followUp?.result === "help" &&
          lesson.followUp.skill === item.skill
        ? "Avec aide"
        : "À consolider";
    const row = {
      text: item.detail,
      date: item.date,
      source: note ? noteOrigins[note.origin] : "Mon débrief",
    };
    if (item.skill === "stress") {
      if (!feelings.some((f) => f.text === row.text && f.date === row.date))
        feelings.push(row);
    } else difficulties.push({ ...row, label });
  }
  for (const note of notes("difficulty")) {
    if (!note.skill && !open.some((item) => item.id === note.id))
      difficulties.push(note);
  }

  return (
    <div className="fields">
      <section className="panel stack">
        <h2>
          <Award /> Mes réussites
        </h2>
        <Observations
          entries={successes}
          empty="Tes prochaines réussites apparaîtront ici."
        />
      </section>
      <section className="panel stack">
        <h2>
          <Route /> Mes difficultés
        </h2>
        <Observations
          entries={difficulties}
          empty="Aucune difficulté à reprendre pour le moment."
        />
      </section>
      <section className="panel stack">
        <h2>
          <Heart /> Mon ressenti
        </h2>
        <Observations
          entries={feelings}
          empty="Tu n’as pas encore noté ton ressenti."
        />
      </section>
      <section className="panel stack">
        <h2>
          <MessageSquareQuote /> Retours du moniteur
        </h2>
        <p className="muted">Ce que tu rapportes de tes leçons.</p>
        <Observations
          entries={entries("feedback")}
          empty="Aucun retour renseigné."
        />
      </section>
    </div>
  );
}

function ChallengeHistory() {
  const { attempts, rights, data } = useStudent();
  const { first, retries, rows } = theoryHistory(attempts);
  const all = rights.fullHistory && attempts.length < 1000;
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
          {rows.map((attempt) => {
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
  const { data, rights } = useStudent();
  const goal = activeGoal(data);
  const initial = data.profile.initialMinutes;
  const sessions = data.lessons.filter((l) => l.minutes !== null);
  const total = sessions.reduce((sum, l) => sum + (l.minutes || 0), 0);
  return (
    <>
      <h1>Mon suivi</h1>
      <Link href="/app/progression" className="link">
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
              {goal.objectiveId &&
                rights.personalized &&
                " · " + goal.objectiveId}
            </p>
            <small className="muted">
              {skills[goal.skill]} · Validé par toi le {frenchDate(goal.date)}
            </small>
            {goal.question && <p className="quote">{goal.question}</p>}
            {!rights.fullHistory && <ReservedOption context="progress" />}
          </>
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
            <p>
              Déclaré à l’arrivée ·{" "}
              {initial === null
                ? "Non renseigné"
                : `${(initial / 60).toLocaleString("fr-FR")} h`}
            </p>
            <p>
              Durées ajoutées ·{" "}
              {sessions.length ? `${total} min` : "Aucune durée renseignée"}
            </p>
            {sessions.length < data.lessons.length && (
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
