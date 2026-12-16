import {
  useState,
  useRef,
  useEffect,
  useEffectEvent,
  type ReactNode,
} from "react";
import {
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  MessageSquareText,
} from "lucide-react";
import { officialSource } from "@/lib/studio/content";
import type { Source } from "@/lib/studio/types";
import { Modal, onDay } from "./common";

type Media = { src: string; poster?: string; vtt?: string | null };
export function Player({
  busy,
  load,
  onWatch,
  durationMs,
  children,
}: {
  busy: boolean;
  load: () => Promise<Media | null>;
  onWatch: (finished: boolean) => void;
  durationMs: number;
  children?: ReactNode;
}) {
  const [media, setMedia] = useState<Media>();
  const [error, setError] = useState("");
  const [guides, show] = useState(false);
  const [finished, mark] = useState(false);
  const normal = useRef(true);
  const aside = useRef<HTMLElement>(null);
  async function refresh() {
    aside.current?.scrollTo(0, 0);
    setMedia(undefined);
    mark(false);
    onWatch(false);
    normal.current = true;
    setError("");
    const next = await load();
    if (next) setMedia(next);
    else
      setError(
        "Aperçu indisponible. Vérifie le stockage et renouvelle le lien.",
      );
  }
  const firstLoad = useEffectEvent(refresh);
  useEffect(() => {
    const timer = setTimeout(() => firstLoad(), 0);
    return () => clearTimeout(timer);
  }, []);
  return (
    <aside className="stack card" ref={aside}>
      <div className="player">
        {media ? (
          <video
            controls
            playsInline
            preload="metadata"
            aria-label="Export vertical"
            src={media.src}
            poster={media.poster}
            onError={() =>
              setError(
                "Lecture interrompue. Vérifie la connexion ou renouvelle le lien.",
              )
            }
            onRateChange={(e) => {
              if (e.currentTarget.playbackRate !== 1) normal.current = false;
            }}
            onPlay={(e) => {
              if (e.currentTarget.currentTime === 0)
                normal.current = e.currentTarget.playbackRate === 1;
            }}
            onEnded={(e) => {
              const video = e.currentTarget;
              if (
                normal.current &&
                video.played.length === 1 &&
                video.played.start(0) < 0.1 &&
                video.played.end(0) >= video.duration - 0.1
              ) {
                mark(true);
                onWatch(true);
                setError("");
              } else
                setError(
                  "Lis toute la vidéo à vitesse normale avant de confirmer.",
                );
            }}
          >
            {media.vtt && (
              <track
                kind="captions"
                label="Français"
                srcLang="fr"
                src={
                  "data:text/vtt;charset=utf-8," + encodeURIComponent(media.vtt)
                }
              />
            )}
          </video>
        ) : (
          <span role="status">
            {error ? "Vidéo indisponible" : "Chargement de l’export…"}
          </span>
        )}
        {guides && (
          <div className="guides" aria-hidden>
            <span>ZONE LISIBLE</span>
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <div className="row spread">
        <strong>{(durationMs / 1000).toLocaleString("fr-FR")} s · 9∶16</strong>
        {finished && (
          <span className="badge good" role="status">
            <CheckCircle2 /> Visionnage intégral
          </span>
        )}
      </div>
      <details>
        <summary>Options de lecture</summary>
        <label>
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => show(e.target.checked)}
          />
          Repères des interfaces mobiles
        </label>
        <button className="link" disabled={busy} onClick={refresh}>
          <RefreshCw />
          Renouveler le lien
        </button>
      </details>
      {children}
    </aside>
  );
}

const nature = {
  advice: "Conseil pédagogique",
  law: "Obligation",
  sanction: "Sanction",
  exam: "Critère d’examen",
};
export function Evidence({ sources }: { sources: Source[] }) {
  return sources.map((item, i) => (
    <div key={i} className="tile stack tight">
      {item.nature && <strong>{nature[item.nature]}</strong>}
      {item.statement && <p>{item.statement}</p>}
      {officialSource(item.url) ? (
        <a href={item.url} target="_blank" rel="noreferrer">
          {item.article} <ExternalLink size={16} />
        </a>
      ) : (
        <strong>{item.article}</strong>
      )}
      <p>« {item.excerpt} »</p>
      <p>{item.context}</p>
      {item.figure && (
        <p>
          {item.figure.value} {item.figure.unit} · {item.figure.scope} ·{" "}
          {item.figure.year}
        </p>
      )}
      <small>
        {item.status === "verified" && "Vérifié par " + item.reviewer + " · "}
        {item.status === "disputed" && "Source contestée · "}
        {item.checkedOn && "Consulté le " + onDay(item.checkedOn)}
        {item.effectiveFrom &&
          " · En vigueur depuis le " + onDay(item.effectiveFrom)}
        {item.validUntil && " jusqu’au " + onDay(item.validUntil)}
      </small>
    </div>
  ));
}

export function Attest({
  labels,
  finished,
  busy,
  disabled,
  submit,
}: {
  labels: string[];
  finished: boolean;
  busy: boolean;
  disabled: boolean;
  submit: () => void;
}) {
  const [all, check] = useState(false);
  return (
    <form
      className="stack"
      onChange={(e) => check(e.currentTarget.checkValidity())}
      onSubmit={(e) => {
        e.preventDefault();
        if (finished && !busy && !disabled && e.currentTarget.checkValidity())
          submit();
      }}
    >
      <h3>Ma relecture</h3>
      {!finished && (
        <p className="muted">
          Regarde toute la vidéo à vitesse normale, avec le son, pour confirmer
          ta relecture.
        </p>
      )}
      <fieldset disabled={busy || !finished || disabled}>
        {labels.map((label) => (
          <label key={label}>
            <input type="checkbox" required />
            {label}
          </label>
        ))}
        <button disabled={!all} className="solid confirm-review">
          <CheckCircle2 />
          Confirmer ma relecture
        </button>
      </fieldset>
    </form>
  );
}

export function Rework({
  busy,
  error,
  library = false,
  decide,
}: {
  busy: boolean;
  error?: string;
  library?: boolean;
  decide: (replace: boolean, instruction: string) => Promise<boolean>;
}) {
  const [mode, pick] = useState<"correct" | "reject">();
  const [note, write] = useState("");
  const replace = mode === "reject";
  const required = library || !replace;
  return (
    <>
      <div className="row">
        <button
          disabled={busy}
          onClick={() => {
            write("");
            pick("correct");
          }}
        >
          <MessageSquareText />
          Demander une modification
        </button>
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            write("");
            pick("reject");
          }}
        >
          <RotateCcw />
          Refuser et remplacer
        </button>
      </div>
      {mode && (
        <Modal
          title={replace ? "Refuser et remplacer" : "Demander une modification"}
          close={() => {
            if (!busy) pick(undefined);
          }}
        >
          <p>
            {replace
              ? library
                ? "Le remplacement gardera le même objectif pédagogique."
                : "Le sujet sera écarté et remplacé pour la même date."
              : "La consigne sera transmise au service de préparation."}{" "}
            Tu devras relire la nouvelle version avant de la valider.
          </p>
          {required && (
            <label>
              {replace ? "Motif du refus" : "Consigne de modification"}
              <textarea
                rows={4}
                maxLength={1200}
                value={note}
                onChange={(e) => write(e.target.value)}
                placeholder={
                  replace
                    ? "Indique ce qui ne convient pas."
                    : "Ex. Ralentis le replay pour mieux montrer l’indice."
                }
              />
            </label>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button
            className={replace ? "danger" : "solid"}
            disabled={
              busy || (required && note.trim().length < (library ? 2 : 1))
            }
            onClick={async () => {
              if (await decide(replace, note.trim())) pick(undefined);
            }}
          >
            {replace ? "Confirmer le refus" : "Transmettre ma consigne"}
          </button>
        </Modal>
      )}
    </>
  );
}
