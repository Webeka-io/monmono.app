"use client";
import { useEffect, useState, useRef } from "react";
import { useStudent } from "./Student";
import { StepFilm } from "./ExercisePlayer";
import { Voice } from "./Voice";
import { usePacoQuotas } from "./PacoBalance";
import { feedback } from "@/lib/v2/local-feedback";
type Props = {
  id?: string;
  session?: string;
  rev?: number;
  corrected?: boolean;
  point?: (zone: number) => void;
  practice?: boolean;
};
export function Interactive(props: Props) {
  const { interactive, userId } = useStudent();
  if (!interactive) return null;
  if (props.id?.startsWith("exam-")) return <LazyExam {...props} />;
  return (
    <Scene
      {...props}
      key={[userId, props.session, props.id, props.rev, props.corrected].join(
        ":",
      )}
    />
  );
}
function Scene({ id, session, rev, corrected, point, practice }: Props) {
  const { userId } = useStudent();
  const [reveal, setReveal] = useState(false);
  const [draft, edit] = useState("");
  const [prompt, ask] = useState("");
  const [active, record] = useState(false);
  const [info, set] = useState<{ text: string; point: boolean } | null>();
  const quotas = usePacoQuotas(userId, !!practice);
  const phase = corrected || reveal ? "correction" : "question";
  const src =
    "/api/studio-paco/interactif?" +
    (session ? "session=" + session + "&rev=" + rev : "id=" + id) +
    "&phase=" +
    phase +
    "&ext=";
  useEffect(() => {
    const abort = new AbortController();
    fetch(src + "script", { signal: abort.signal, cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((v) => {
        if (!abort.signal.aborted) set(v);
      })
      .catch(() => {
        if (!abort.signal.aborted) set(null);
      });
    return () => abort.abort();
  }, [src]);
  if (info === null) return null;
  if (!info)
    return (
      <div aria-busy="true" aria-label="Chargement de la scène">
        <div
          style={{
            aspectRatio: "16 / 9",
            borderRadius: 14,
            background: "#091436",
          }}
        />
        <div style={{ height: 76 }} />
      </div>
    );
  return (
    <section className="stack" style={{ gap: 5 }} data-scene>
      <StepFilm
        key={src}
        src={src}
        point={info.point && !corrected ? point : undefined}
      />
      {practice ? (
        <>
          <strong>{info.text}</strong>
          {!reveal ? (
            <>
              <Voice
                quotas={quotas}
                onActive={record}
                onText={(t) =>
                  edit((prev) => [prev, t].filter(Boolean).join(" "))
                }
              />
              <label>
                Écrire
                <textarea
                  rows={2}
                  maxLength={1200}
                  value={draft}
                  onChange={(e) => edit(e.target.value)}
                />
              </label>
              <button
                disabled={active}
                className="primary"
                onClick={() => {
                  const hint = feedback(id || "", draft);
                  if (!prompt && hint?.endsWith("?")) return ask(hint);
                  ask(
                    hint?.startsWith("Oui")
                      ? hint
                      : "Compare avec ce que tu avais en tête.",
                  );
                  setReveal(true);
                  set(undefined);
                }}
              >
                {prompt ? "Comparer ma réponse" : "Valider"}
              </button>
              <button
                className="link"
                disabled={active}
                onClick={() => {
                  ask("");
                  setReveal(true);
                  set(undefined);
                }}
              >
                Je ne sais pas
              </button>
            </>
          ) : (
            <button
              className="secondary"
              onClick={() => {
                edit("");
                ask("");
                setReveal(false);
                set(undefined);
              }}
            >
              Refaire
            </button>
          )}
          <p role="status">{prompt}</p>
        </>
      ) : (
        <details style={{ fontSize: 14 }}>
          <summary>Lire la transcription</summary>
          {info.text}
        </details>
      )}
    </section>
  );
}

function LazyExam(props: Props) {
  const node = useRef<HTMLDivElement>(null);
  const [open, show] = useState(false);
  useEffect(() => {
    const details = node.current?.closest("details");
    if (!details) return;
    const sync = () => show(details.open);
    sync();
    details.addEventListener("toggle", sync);
    return () => details.removeEventListener("toggle", sync);
  }, []);
  return <div ref={node}>{open && <Scene {...props} />}</div>;
}
