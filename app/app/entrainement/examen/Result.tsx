"use client";
import { Dictate } from "@/components/Dictate";
import { useState } from "react";
import Link from "next/link";
import { suiviPath } from "@/lib/journal/paths";
import { objectiveLabel, objectives } from "@/lib/v2/objectives";
import type { ExamReview } from "@/lib/v2/programme-forms";
import { useAction } from "../programme/useAction";

const outcomes = {
  waiting: "J’attends le résultat",
  passed: "J’ai réussi",
  failed: "Je dois repasser l’épreuve",
};

export function Result({
  date,
  previous,
}: {
  date: string;
  previous: ExamReview | null;
}) {
  const [review, setReview] = useState(previous);
  const [editing, edit] = useState(!previous);
  const [outcome, setOutcome] = useState<ExamReview["outcome"] | "">(
    previous?.outcome ?? "",
  );
  const [feedback, change] = useState(previous?.feedback ?? "");
  const [selected, select] = useState(previous?.objectives ?? []);
  const { pending, error, submit } = useAction();
  async function confirm() {
    if (!outcome) return;
    const state = {
      exam: date,
      outcome,
      feedback: outcome === "failed" ? feedback.trim() : "",
      objectives: outcome === "failed" ? selected : [],
    };
    const result = await submit<{ revision: number }>({
      action: "exam",
      state,
      revision: review?.revision ?? 0,
    });
    if (result) {
      setReview({ ...state, revision: result.revision });
      select(state.objectives);
      change(state.feedback);
      edit(false);
    }
  }
  if (!editing && review)
    return (
      <section className="panel stack">
        <h2 aria-live="polite">
          {review.outcome === "failed"
            ? "Mon plan de reprise"
            : outcomes[review.outcome]}
        </h2>
        {review.outcome === "failed" ? (
          <>
            {review.feedback && (
              <div className="quote">
                <b>Le retour que tu as noté</b>
                {review.feedback}
              </div>
            )}
            {review.objectives.length ? (
              <div className="stack">
                <p>
                  Commence par le premier objectif. Refais une situation, puis
                  choisis avec ton moniteur un moment pour revoir ta décision en
                  voiture.
                </p>
                {review.objectives.map((id, index) => (
                  <Link
                    className={index ? "choice" : "primary"}
                    key={id}
                    href={"/app/entrainement/programme/" + id}
                  >
                    {index + 1}. {objectiveLabel(id)}
                  </Link>
                ))}
                <p>
                  Après la leçon, note ce que tu as repéré et l’aide reçue avant
                  de passer au point suivant.
                </p>
                <Link
                  className="link"
                  href={"/app/debrief?objectif=" + review.objectives[0]}
                >
                  Faire mon bilan de leçon
                </Link>
              </div>
            ) : (
              <p>
                Reprends une situation avec ton moniteur. Demande-lui quel
                indice t’aurait aidé à décider, puis choisis ensemble un
                objectif de reprise.
              </p>
            )}
          </>
        ) : review.outcome === "passed" ? (
          <p>
            Bravo pour cette étape ! Tu peux retrouver tes bilans dans{" "}
            <Link href={suiviPath}>Mon suivi</Link>.
          </p>
        ) : (
          <p>Tu peux revenir ici quand tu auras reçu le résultat.</p>
        )}
        <button className="secondary" onClick={() => edit(true)}>
          Modifier mon retour
        </button>
      </section>
    );
  return (
    <section className="panel stack">
      <h2>Quel résultat as-tu reçu ?</h2>
      <p>Renseignements facultatifs. Aucun document à envoyer.</p>
      <div className="stack" role="group" aria-label="Résultat">
        {(Object.keys(outcomes) as (keyof typeof outcomes)[]).map((value) => (
          <button
            key={value}
            className="choice"
            aria-pressed={outcome === value}
            disabled={pending}
            onClick={() => setOutcome(value)}
          >
            {outcomes[value]}
          </button>
        ))}
      </div>
      {outcome === "failed" ? (
        <>
          <label>
            Retour reçu, si tu le souhaites
            <textarea
              maxLength={2000}
              rows={4}
              disabled={pending}
              value={feedback}
              onChange={(event) => change(event.target.value)}
              placeholder="Note le point à retravailler, sans nom ni autre détail personnel."
            />
          </label>
          {!pending && <Dictate value={feedback} change={change} />}
          <label>
            Ajouter un objectif, par ordre de priorité
            <select
              value=""
              disabled={pending || selected.length === objectives.length}
              onChange={(event) => {
                const id = event.target.value;
                if (id && !selected.includes(id)) select([...selected, id]);
              }}
            >
              <option value="">Choisir un objectif</option>
              {objectives
                .filter((o) => !selected.includes(o.id))
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.id} · {o.theme}
                  </option>
                ))}
            </select>
          </label>
          {selected.map((id, index) => (
            <div className="row spread" key={id}>
              <b>
                {index + 1}. {objectiveLabel(id)}
              </b>
              <button
                className="link"
                disabled={pending}
                aria-label={"Retirer " + objectiveLabel(id)}
                onClick={() => select(selected.filter((item) => item !== id))}
              >
                Retirer
              </button>
            </div>
          ))}
        </>
      ) : (
        review?.outcome === "failed" && (
          <p>
            Si tu confirmes ce résultat, ton retour et tes objectifs de reprise
            seront effacés pour cet examen.
          </p>
        )
      )}
      {error && <p role="alert">{error}</p>}
      <button
        className="primary"
        disabled={!outcome || pending}
        onClick={confirm}
      >
        {pending ? "Enregistrement…" : "Confirmer mon retour"}
      </button>
      {review && (
        <button
          className="link"
          disabled={pending}
          onClick={() => {
            setOutcome(review.outcome);
            change(review.feedback);
            select(review.objectives);
            edit(false);
          }}
        >
          Annuler
        </button>
      )}
    </section>
  );
}
