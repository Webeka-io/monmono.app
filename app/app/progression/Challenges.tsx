import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { exercises } from "@/lib/catalog";
import { theoryHistory } from "@/lib/coach";
import { frenchDate } from "@/lib/model";
import { available } from "@/lib/practice";
import styles from "./progression.module.css";

const filters = ["Tous", "Réussis", "À revoir"] as const;
type Result = ReturnType<typeof theoryHistory>["rows"][number];

function ChallengeResult({
  attempt,
  complete,
}: {
  attempt: Result;
  complete: boolean;
}) {
  const { data, plan } = useStudent();
  const exercise = exercises.find(
    (ex) =>
      ex.id === attempt.exercise_id &&
      ex.version === attempt.version &&
      (ex.gearbox === "all" || ex.gearbox === data.profile.gearbox),
  );
  return (
    <details className={styles.result}>
      <summary>
        <span className={attempt.correct ? styles.right : styles.retry}>
          {attempt.correct ? (
            <Check size={18} aria-hidden />
          ) : (
            <RotateCcw size={17} aria-hidden />
          )}
          {attempt.correct ? "Réussi" : "À revoir"}
        </span>
        <span>
          {exercise?.title || "Exercice archivé"}
          <small>
            {frenchDate(attempt.created_at)}
            {complete &&
              (attempt.initial ? " · Première tentative" : " · Nouvel essai")}
          </small>
        </span>
        <ChevronDown size={20} aria-hidden />
      </summary>
      <div>
        <small>Version {attempt.version}</small>
        {exercise && (
          <>
            <p>Ton choix · {exercise.choices[attempt.choice]}</p>
            <p>
              <strong>{exercise.correction}</strong> {exercise.explanation}
            </p>
            {available(exercise, plan, data.profile) && (
              <Link href={"/app/entrainement/" + exercise.id} className="link">
                Refaire ce défi <ArrowRight size={17} aria-hidden />
              </Link>
            )}
          </>
        )}
      </div>
    </details>
  );
}

function Results({ rows, complete }: { rows: Result[]; complete: boolean }) {
  const [filter, setFilter] = useState<(typeof filters)[number]>("Tous");
  const [limit, setLimit] = useState(6);
  const filtered = rows.filter(
    (row) => filter === "Tous" || row.correct === (filter === "Réussis"),
  );
  return (
    <section className={`panel ${styles.results}`}>
      <div className={styles.heading}>
        <h3>
          {complete
            ? "Historique des défis"
            : rows.length === 1
              ? "Ton dernier résultat"
              : "Les 1 000 derniers résultats"}
        </h3>
        {rows.length > 1 && (
          <div
            role="group"
            aria-label="Filtrer les résultats"
            className={styles.filters}
          >
            {filters.map((name) => (
              <button
                type="button"
                key={name}
                aria-pressed={name === filter}
                onClick={() => {
                  setLimit(6);
                  setFilter(name);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        )}
      </div>
      {!filtered.length && (
        <p role="status">Aucune tentative dans cette catégorie.</p>
      )}
      {filtered.slice(0, limit).map((attempt) => (
        <ChallengeResult
          key={attempt.id}
          attempt={attempt}
          complete={complete}
        />
      ))}
      {filtered.length > limit && (
        <button className="link" onClick={() => setLimit(limit + 6)}>
          Voir les tentatives précédentes
        </button>
      )}
    </section>
  );
}

export function ChallengeHistory() {
  const { attempts, rights } = useStudent();
  const { first, retries, rows } = theoryHistory(attempts);
  const complete = rights.fullHistory && attempts.length < 1000;
  return (
    <>
      <section className={`${styles.scene} ${styles.theory}`}>
        <div className={styles.art} aria-hidden="true">
          <Image
            unoptimized
            src="/monmono/paco-volant.webp"
            width={1086}
            height={1448}
            alt=""
            loading="eager"
          />
        </div>
        <div className={styles.focus}>
          <span className={styles.tag}>
            <Trophy size={16} aria-hidden /> Théorie
          </span>
          <h2>Résultats des défis</h2>
          <p>
            {rows.length
              ? "Tes réponses mesurent tes connaissances théoriques. Elles ne changent pas ton bilan de conduite."
              : "Après ton premier défi, retrouve ici ta réponse et sa correction."}
          </p>
        </div>
        <div className={styles.actions}>
          <Link className="primary" href="/app/entrainement">
            {rows.length
              ? "Continuer à m’entraîner"
              : "Découvrir les exercices"}{" "}
            <ArrowRight size={18} aria-hidden />
          </Link>
        </div>
      </section>
      {complete && rows.length > 0 && (
        <div className={`panel ${styles.scores}`}>
          {[first, retries].map(({ correct, total }, index) => (
            <section key={index}>
              <h3>
                {index === 0 ? "Premières tentatives" : "Nouveaux essais"}
              </h3>
              <p>
                {total ? (
                  <>
                    <strong>{correct}</strong>{" "}
                    {correct > 1 ? "bonnes réponses" : "bonne réponse"} sur{" "}
                    {total}
                  </>
                ) : (
                  "Aucun nouvel essai"
                )}
              </p>
              {total > 0 && (
                <div aria-hidden="true">
                  <span style={{ width: `${(100 * correct) / total}%` }} />
                </div>
              )}
            </section>
          ))}
        </div>
      )}
      {rows.length > 0 && <Results rows={rows} complete={complete} />}
    </>
  );
}
