import type { OralView } from "@/lib/v2/oral";
import styles from "./oral.module.css";
import { useState } from "react";
import {
  ArrowRight,
  CircleHelp,
  Dices,
  Hash,
  Lightbulb,
  RotateCcw,
  Shapes,
  Sparkles,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { PacoBalance, aiReady, usePacoQuotas } from "@/components/PacoBalance";
import { ActivatePaco } from "@/components/PacoConsent";
import { Voice } from "@/components/Voice";
import { themes, type Theme, type Start } from "@/lib/v2/oral-contract";
import type { Choice, MenuData, Moves } from "./types";
const selections = [
  ["random", "Tirer une série", Dices],
  ["series", "Choisir un numéro", Hash],
  ["topic", "Entraînement libre", Shapes],
  ["mistakes", "Mes erreurs", RotateCcw],
] as const;

export function Menu({
  menu,
  notion,
  start,
  resume,
}: {
  menu: MenuData;
  notion: string;
  start: (choice: Choice) => void;
  resume: (id: string) => void;
}) {
  const [selection, choose] = useState<Start["selection"]>(
    notion
      ? "mistakes"
      : typeof window !== "undefined" &&
          new URLSearchParams(location.search).has("serie")
        ? "series"
        : "random",
  );
  const [numero, setNumber] = useState(() =>
    typeof window !== "undefined"
      ? new URLSearchParams(location.search).get("serie") || ""
      : "",
  );
  const [theme, setTheme] = useState(menu.themes[0]);
  const [review, setReview] = useState(
    menu.reviews.find((r) => r.id === notion)?.id || "",
  );
  const [exam, setExam] = useState(false);
  const series = selection === "series" || selection === "random";
  const invalid =
    selection === "series" &&
    (!numero || !menu.numbers.includes(numero.padStart(2, "0")));
  const noErrors = selection === "mistakes" && !menu.reviews.length;
  if (!menu.numbers.length)
    return (
      <p className="panel">
        Les séries sont en cours de vérification. Reviens un peu plus tard.
      </p>
    );
  return (
    <>
      {menu.sessions.length > 0 && (
        <div className="stack">
          <button
            className="secondary"
            onClick={() => resume(menu.sessions[0].id)}
          >
            <RotateCcw aria-hidden size={18} /> Reprendre ma dernière session
          </button>
          {menu.sessions.length > 1 && (
            <details>
              <summary>Autres sessions en cours</summary>
              {menu.sessions.slice(1).map((s) => (
                <button
                  key={s.id}
                  className="choice"
                  onClick={() => resume(s.id)}
                >
                  Reprendre celle du{" "}
                  {new Date(s.updatedAt).toLocaleString("fr-FR", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </button>
              ))}
            </details>
          )}
        </div>
      )}
      <section className="panel stack">
        <span className="eyebrow">À l’arrêt uniquement</span>
        <h2>Comment veux-tu t’entraîner ?</h2>
        <div className={styles.grid}>
          {selections.map(([key, label, Icon]) => (
            <button
              key={key}
              className="choice"
              aria-pressed={key === selection}
              onClick={() => choose(key)}
            >
              <Icon aria-hidden size={20} />
              {label}
            </button>
          ))}
        </div>
        {selection === "series" && (
          <>
            <label>
              Numéro de série
              <input
                inputMode="numeric"
                autoComplete="off"
                maxLength={2}
                placeholder="De 01 à 99 ou 00"
                value={numero}
                onChange={(event) =>
                  setNumber(event.target.value.replace(/\D/g, ""))
                }
              />
            </label>
            {numero && invalid && (
              <p role="status">
                Cette série n’est pas disponible pour l’instant.
              </p>
            )}
            <details>
              <summary>Numéros disponibles</summary>
              <p>{menu.numbers.join(" · ")}</p>
            </details>
          </>
        )}
        {selection === "topic" && (
          <label>
            Thème de la question
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value as Theme)}
            >
              {menu.themes.map((t) => (
                <option key={t} value={t}>
                  {themes[t]}
                </option>
              ))}
            </select>
          </label>
        )}
        {selection === "mistakes" &&
          (noErrors ? (
            <p>Aucune erreur à reprendre pour le moment.</p>
          ) : (
            <label>
              Notion à retravailler
              <select
                value={review}
                onChange={(event) => setReview(event.target.value)}
              >
                <option value="">Tirer une question parmi mes erreurs</option>
                {menu.reviews.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
          ))}
        {series && (
          <>
            <p>Un geste à montrer, puis deux questions.</p>
            <label>
              <input
                type="checkbox"
                checked={exam}
                onChange={(event) => setExam(event.target.checked)}
              />{" "}
              Examen blanc
            </label>
            <p className="muted">
              {exam
                ? "Sans indice, avec les corrigés à la fin."
                : "En révision, tu as des indices et un corrigé à chaque étape."}
            </p>
          </>
        )}
        {!noErrors && (
          <button
            className="primary"
            disabled={invalid}
            onClick={() =>
              start({
                selection,
                mode: series && exam ? "exam" : "revision",
                numero: selection === "series" ? numero : undefined,
                theme: selection === "topic" ? theme : undefined,
                notion: selection === "mistakes" && review ? review : undefined,
              })
            }
          >
            Commencer <ArrowRight aria-hidden size={20} />
          </button>
        )}
      </section>
      <p className="muted">
        Mon Mono reprend les thèmes de la banque de 2024. Le numéro ne prédit
        pas le choix de l’inspecteur. Tu peux tout réviser sans IA.
      </p>
    </>
  );
}

export function Question({
  session,
  ai,
  onActivated,
  draft,
  edit,
  move,
}: {
  session: OralView;
  ai: boolean;
  onActivated: () => void;
  draft: string;
  edit: (text: string) => void;
  move: (action: Moves) => void;
}) {
  const gesture = session.step === "verification";
  const exam = session.mode === "exam";
  const { data, userId, interactive } = useStudent();
  const quotas = usePacoQuotas(userId);
  const [dictating, setDictating] = useState(false);
  const withPaco =
    !gesture && ai && data.profile.ai && aiReady(quotas?.analysis);
  return (
    <>
      {gesture && !interactive && (
        <p className={styles.tip}>
          À l’arrêt avec ton moniteur. Explique comment tu t’y prendrais. Seul
          ton moniteur peut vérifier ton geste.
        </p>
      )}
      {session.context && <p className="muted">{session.context}</p>}
      <h2>
        {interactive && gesture && session.numero === "02"
          ? "À l’arrêt avec ton moniteur, capot ouvert en sécurité. Où verserais-tu le lave-glace ?"
          : session.question}
      </h2>
      {session.step === "secours" && (
        <p className="muted">
          Exercice théorique. En cas d’urgence réelle, mets-toi en sécurité et{" "}
          <a href="tel:112">appelle le 112</a> immédiatement en France ou dans
          l’Union européenne.
        </p>
      )}
      {session.canHelp && (
        <>
          <div className="row spread">
            {session.rephrase ? (
              <p className={styles.tip}>{session.rephrase}</p>
            ) : (
              <button
                className="link"
                onClick={() => move({ action: "rephrase" })}
              >
                <CircleHelp aria-hidden size={18} />
                Reformule
              </button>
            )}
            {session.hint ? (
              <p className={styles.tip}>{session.hint}</p>
            ) : (
              <button className="link" onClick={() => move({ action: "hint" })}>
                <Lightbulb aria-hidden size={18} />
                Un indice
              </button>
            )}
          </div>
        </>
      )}
      <label>
        {gesture ? "Ce que je chercherais" : "Ma réponse"}
        <textarea
          rows={interactive ? 1 : 3}
          maxLength={1200}
          value={draft}
          placeholder="Tu peux aussi répondre de tête."
          onChange={(event) => edit(event.target.value)}
        />
      </label>
      {
        <Voice
          oral
          quotas={quotas}
          onActive={setDictating}
          onText={(text) => edit([draft, text].filter(Boolean).join(" "))}
        />
      }
      <p className="muted">
        Ton texte s’efface à la sortie. Ta progression reste enregistrée.
      </p>
      {draft.length > 1200 && (
        <p role="alert">
          Raccourcis ta réponse à 1 200 caractères pour demander une correction
          à Paco.
        </p>
      )}
      {!gesture && data.profile.ai && (
        <PacoBalance quotas={quotas} resource="analysis" />
      )}
      {withPaco && (
        <>
          <p className="muted">
            L’IA compare ton texte aux critères de la question. Cette correction
            utilise une analyse.
          </p>
          <button
            className="primary"
            disabled={dictating || !draft.trim() || draft.length > 1200}
            onClick={() =>
              move({ action: "answer", kind: "ai", answer: draft.trim() })
            }
          >
            <Sparkles size={18} aria-hidden />
            {exam ? "Valider avec Paco" : "Faire corriger par Paco"}
          </button>
        </>
      )}
      {!gesture && !data.profile.ai && aiReady(quotas?.analysis) && (
        <ActivatePaco onActivated={onActivated} />
      )}
      {!gesture && !ai && data.profile.ai && aiReady(quotas?.analysis) && (
        <small>La correction IA est indisponible.</small>
      )}
      <button
        className={withPaco ? "secondary" : "primary"}
        disabled={dictating}
        onClick={() => move({ action: "answer", kind: "mental" })}
      >
        {gesture
          ? exam
            ? "J’ai préparé mon geste"
            : "Voir le repère"
          : exam
            ? "Valider sans IA"
            : "Me corriger sans IA"}
      </button>
      {!gesture && (
        <button
          className="link"
          disabled={dictating}
          onClick={() => move({ action: "answer", kind: "unknown" })}
        >
          Je ne sais pas
        </button>
      )}
    </>
  );
}
