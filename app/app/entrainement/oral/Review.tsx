import { ActivityVideo, ActivityVideos } from "@/components/ActivityVideo";
import { Recap } from "@/components/Recap";
import { feedback } from "@/lib/v2/local-feedback";
import Link from "next/link";
import type { OralView } from "@/lib/v2/oral";
import styles from "./oral.module.css";
import { ArrowRight, Check } from "lucide-react";
import { Sources } from "../programme/Sources";
import type { Step, Rating } from "@/lib/v2/oral-contract";
import {
  titles,
  type Feedback,
  type SavedAnswer,
  type Drafts,
  type Moves,
} from "./types";
const ratings = {
  known: "J’ai retrouvé l’essentiel",
  review: "À revoir",
  uncertain: "À vérifier",
  different: "Équipement différent",
};
const gestureRatings = {
  known: "Je sais le montrer",
  review: "À revoir en voiture",
  different: "Équipement différent",
};
const verdicts = {
  correct: "Réponse correcte",
  incomplet: "Réponse incomplète",
  incorrect: "Réponse incorrecte",
  incertain: "À vérifier",
};
function ratingText(step: Step, rating: Rating) {
  return step === "verification" && rating !== "uncertain"
    ? gestureRatings[rating]
    : ratings[rating];
}

function Comparison({ card, draft }: { card: Feedback; draft?: SavedAnswer }) {
  const gesture = card.step === "verification";
  const assessed = card.recognized.length > 0 || card.missing.length > 0;
  const alternative = card.minimum < card.criteria.length;
  return (
    <>
      <h2>{card.question}</h2>
      {card.zone !== undefined && (
        <p>
          {card.zoneCorrect
            ? "Oui, le bouchon 3 porte le dessin du pare-brise avec les jets."
            : "Tu as choisi le " +
              card.zone +
              ". Sur ce schéma, regarde les jets sur le bouchon 3."}
        </p>
      )}
      {card.question.includes("formule hiver") && draft?.text && (
        <p>{feedback("ve-02", draft.text)}</p>
      )}
      {draft?.text && (
        <div className={styles.tip}>
          <strong>Ta réponse</strong>
          <p>{draft.text}</p>
        </div>
      )}
      {card.verdict && <h3>{verdicts[card.verdict]}</h3>}
      {card.kind === "unknown" && <strong>À revoir</strong>}
      {card.assisted && (
        <small>Tu as utilisé une aide pour cette réponse.</small>
      )}
      {card.verdict === "incertain" && (
        <p>
          Paco hésite. Compare le sens de ta réponse avec chaque élément et
          décide toi-même.
        </p>
      )}
      <div className="stack">
        <h3>
          {gesture
            ? "Le repère à vérifier en voiture"
            : "Les éléments attendus"}
        </h3>
        {(!assessed ||
          card.expected.some(
            (text) => !card.criteria.some((c) => c.text === text),
          )) &&
          card.expected.map((text) => <p key={text}>{text}</p>)}
        {card.detail && <p className={styles.tip}>{card.detail}</p>}
        {alternative && (
          <p className="muted">
            {card.minimum === 1
              ? "Une seule possibilité suffit."
              : "Deux possibilités suffisent."}
          </p>
        )}
      </div>
      {assessed && (
        <ul className={styles.criteria}>
          {card.criteria.map((c) => {
            const found = card.recognized.includes(c.id);
            const range = card.ranges.find((r) => r.id === c.id);
            const quote =
              draft?.excerpts?.find((e) => e.id === c.id)?.quote ??
              (range && draft?.text.slice(range.start, range.end));
            if (!found && !card.missing.includes(c.id)) return null;
            return (
              <li key={c.id} data-found={found}>
                <strong>
                  {found
                    ? "Retrouvé"
                    : alternative
                      ? "Possibilité à retenir"
                      : "À compléter"}
                </strong>
                <p>{c.text}</p>
                {found && quote && <small>Tu as dit « {quote} »</small>}
              </li>
            );
          })}
        </ul>
      )}
      <Sources urls={card.source} />
      {card.rating && (
        <p className="pill" role="status">
          Autoévaluation · {ratingText(card.step, card.rating)}
        </p>
      )}
    </>
  );
}

export function Correction({
  session,
  card,
  draft,
  move,
}: {
  session: OralView;
  card: Feedback;
  draft?: SavedAnswer;
  move: (action: Moves) => void;
}) {
  const gesture = card.step === "verification";
  const choices: Rating[] = gesture
    ? ["known", "review", "different"]
    : ["known", "review", "uncertain"];
  return (
    <>
      <Comparison card={card} draft={draft} />
      {card.needsRating ? (
        <div className="stack">
          <h3>
            {gesture
              ? "Penses-tu savoir le montrer ?"
              : "Comment t’évalues-tu ?"}
          </h3>
          <p className="muted">
            {gesture
              ? "Compare avec l’équipement de ta voiture à l’arrêt avec ton moniteur."
              : "Les mots peuvent changer si le sens est le même. Vérifie aussi les chiffres, les unités et les négations."}
          </p>
          {choices.map((rating) => (
            <button
              key={rating}
              className="choice"
              onClick={() => move({ action: "rate", rating })}
            >
              {ratingText(card.step, rating)}
            </button>
          ))}
        </div>
      ) : (
        <button className="primary" onClick={() => move({ action: "next" })}>
          {session.index === session.total - 1
            ? "Voir mon bilan"
            : session.mode === "exam"
              ? "Correction suivante"
              : "Question suivante"}
          <ArrowRight size={20} aria-hidden />
        </button>
      )}
    </>
  );
}

export function Summary({
  session,
  drafts,
}: {
  session: OralView;
  drafts: Drafts;
}) {
  const score = session.score!;
  return (
    <>
      <h2>
        <Check aria-hidden size={22} />
        Ton bilan d’entraînement
      </h2>
      {score.total > 0 && (
        <div>
          <h3>Réponses orales</h3>
          {score.open ? (
            <p>
              {score.open} à vérifier sur {score.total}. Le résultat reste
              incomplet.
            </p>
          ) : (
            <strong className={styles.score}>
              {score.correct} / {score.total}
            </strong>
          )}
        </div>
      )}
      {score.gesture && (
        <div>
          <h3>Vérification à confirmer en voiture</h3>
          <p>{ratingText("verification", score.gesture)}</p>
        </div>
      )}
      {score.estimate !== null && (
        <div className={styles.tip}>
          <strong>Estimation autoévaluée · {score.estimate} / 3</strong>
          <p>
            Le geste simulé est inclus. Cette estimation ne prédit pas ton
            résultat à l’examen.
          </p>
        </div>
      )}
      {session.scoringSource && (
        <a
          href={session.scoringSource}
          target="_blank"
          rel="noopener noreferrer"
        >
          Barème de l’oral · Article 28 sur Légifrance
        </a>
      )}
      {session.numero && <Recap kind="serie" id={session.numero} />}
      <ActivityVideos>
        {session.review?.map((card) => (
          <details key={card.step}>
            <summary>Revoir · {titles[card.step]}</summary>
            <div className="stack">
              <Comparison card={card} draft={drafts[card.step]} />
              <ActivityVideo
                kind={card.step === "secours" ? "secours" : "vehicule"}
                id={card.itemId}
              />
            </div>
          </details>
        ))}
      </ActivityVideos>
      <Link href="/app/entrainement/erreurs" className="link">
        Retrouver mes erreurs
      </Link>
    </>
  );
}
