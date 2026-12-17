"use client";
import { Interactive } from "@/components/Interactive";
import Link from "next/link";
import type { OralView } from "@/lib/v2/oral";
import styles from "./oral.module.css";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { refreshBalances } from "@/components/PacoBalance";
import { useStudent } from "@/components/Student";
import { stopNotice } from "@/lib/ai/stop";
import type { OralCommand } from "@/lib/v2/oral-contract";
import { Menu, Question } from "./Controls";
import { Correction, Summary } from "./Review";
import {
  titles,
  type MenuData,
  type Reply,
  type Moves,
  type Drafts,
} from "./types";
const base = "/app/entrainement/oral";
type Screen = Reply & Partial<MenuData>;
async function request(
  userId: string,
  signal: AbortSignal,
  id?: string,
  cmd?: OralCommand,
): Promise<Screen> {
  const response = await fetch(
    "/api/oral" + (id ? "?id=" + encodeURIComponent(id) : ""),
    {
      signal,
      cache: "no-store",
      method: cmd ? "POST" : "GET",
      headers: { "x-student": userId, "Content-Type": "application/json" },
      body: cmd ? JSON.stringify(cmd) : undefined,
    },
  );
  const data = await response.json();
  if (!response.ok)
    throw new RequestError(
      data.error || "Réessaie un peu plus tard.",
      response.status,
    );
  return data;
}
class RequestError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

function OralPractice({ userId }: { userId: string }) {
  const [menu, setMenu] = useState<MenuData>();
  const [session, setSession] = useState<OralView>();
  const [notion, setNotion] = useState("");
  const [ai, setAi] = useState(false);
  const [draft, setDraft] = useState("");
  const [drafts, setDrafts] = useState<Drafts>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [stop, setStop] = useState<ReturnType<typeof stopNotice>>(null);
  const controller = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const prompt = session?.step;
  const phase = session?.phase;
  useEffect(() => {
    if (phase) heading.current?.focus();
  }, [prompt, phase, stop]);
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const abort = new AbortController();
    controller.current = abort;
    request(userId, abort.signal, params.get("id") || undefined)
      .then((data) => {
        if (abort.signal.aborted) return;
        if (data.session) setSession(data.session);
        else {
          setMenu(data as MenuData);
          setNotion(
            params.get("notion") ||
              (params.get("mode") === "erreurs" ? "all" : ""),
          );
        }
        setAi(!!data.aiConfigured);
      })
      .catch((err) => {
        if (!abort.signal.aborted)
          setError(
            err instanceof RequestError
              ? err.message
              : "Vérifie ta connexion et réessaie.",
          );
      })
      .finally(() => {
        if (!abort.signal.aborted) setBusy(false);
      });
    return () => controller.current?.abort();
  }, [userId]);

  async function load(id?: string, cmd?: OralCommand) {
    if (busy || stop) return;
    setBusy(true);
    setError("");
    const abort = new AbortController();
    controller.current = abort;
    try {
      const data = await request(userId, abort.signal, id, cmd);
      if (abort.signal.aborted) return;
      if (data.aiConfigured !== undefined) setAi(data.aiConfigured);
      if (!cmd || cmd.action === "start" || data.replayed) setDrafts({});
      else if (cmd.action === "answer" && cmd.kind !== "unknown")
        setDrafts((previous) => ({
          ...previous,
          [cmd.step]: { text: draft.trim(), excerpts: data.excerpts },
        }));
      if (cmd?.action !== "hint" && cmd?.action !== "rephrase") setDraft("");
      if (!data.session) {
        setMenu(data as MenuData);
        setNotion("");
        heading.current?.focus();
      }
      setSession(data.session);
      window.history.replaceState(
        null,
        "",
        base + (data.session ? "?id=" + data.session.id : ""),
      );
    } catch (err) {
      if (abort.signal.aborted) return;
      if (err instanceof RequestError) {
        if (err.status === 409)
          setError(
            "Vérifie la dernière étape enregistrée. Si une correction IA a été interrompue, tu peux aussi te corriger sans IA.",
          );
        else setError(err.message);
        if (
          cmd?.action === "answer" &&
          cmd.kind === "ai" &&
          [403, 503].includes(err.status)
        )
          setAi(false);
      } else
        setError(
          "Enregistrement non confirmé. Vérifie ta connexion puis recharge ta session.",
        );
    } finally {
      if (cmd?.action === "answer" && cmd.kind === "ai") refreshBalances();
      if (!abort.signal.aborted) setBusy(false);
    }
  }

  function edit(text: string) {
    const warning = stopNotice(text);
    if (warning) {
      setStop(warning);
      setDraft("");
      setDrafts({});
    } else setDraft(text);
  }

  function move(action: Moves) {
    if (!session) return;
    void load(undefined, {
      id: session.id,
      revision: session.revision,
      step: session.step,
      ...action,
    });
  }

  if (stop)
    return (
      <section className="panel stack" role="alert">
        <h1 ref={heading} tabIndex={-1}>
          Exercice interrompu
        </h1>
        <p>{stop.text}</p>
        {stop.emergency && (
          <a href="tel:112" className="primary">
            Appeler le 112
          </a>
        )}
        {stop.source && (
          <a href={stop.source.url}>Service Public · Numéros d’urgence</a>
        )}
      </section>
    );
  const label =
    session?.selection === "mistakes"
      ? "Mes erreurs"
      : session?.selection === "topic"
        ? "Entraînement libre"
        : "Série " + session?.numero;
  return (
    <div className="stack narrow">
      <header>
        <Link href="/app/entrainement" className="link">
          <ArrowLeft aria-hidden size={18} />
          Entraînement
        </Link>
        <h1 ref={heading} tabIndex={-1}>
          Oral du permis {session && "· " + label}
        </h1>
      </header>
      <fieldset
        className={"stack " + styles.controls}
        disabled={busy}
        aria-busy={busy}
      >
        {session ? (
          <section className="panel stack">
            {session.phase !== "done" && (
              <>
                <div className="row spread">
                  <span className="eyebrow">
                    {session.phase === "correction"
                      ? "Correction"
                      : session.mode === "exam"
                        ? "Examen blanc"
                        : "Révision"}{" "}
                    · {session.index + 1}/{session.total}
                  </span>
                  <strong>
                    {titles[session.step]}
                    {session.step === "verification" &&
                      (session.type === "VI" ? " intérieure" : " extérieure")}
                  </strong>
                </div>
                {session.total > 1 && (
                  <div className={styles.progress} aria-hidden>
                    {Array.from({ length: session.total }, (_, i) => (
                      <span key={i} data-active={i <= session.index} />
                    ))}
                  </div>
                )}
              </>
            )}
            {session.phase !== "done" && (
              <Interactive
                session={session.id}
                rev={session.revision}
                corrected={session.phase === "correction"}
                point={(zone) => {
                  edit("Bouchon " + zone);
                  move({ action: "answer", kind: "mental", zone });
                }}
              />
            )}
            {session.phase === "question" && (
              <Question
                key={session.step}
                session={session}
                ai={ai}
                onActivated={() => setAi(true)}
                draft={draft}
                edit={edit}
                move={move}
              />
            )}
            {session.correction && (
              <Correction
                key={session.step}
                session={session}
                card={session.correction}
                draft={drafts[session.step]}
                move={move}
              />
            )}
            {session.score && <Summary session={session} drafts={drafts} />}
          </section>
        ) : (
          menu && (
            <Menu
              menu={menu}
              notion={notion}
              start={(choice) =>
                void load(undefined, {
                  action: "start",
                  id: crypto.randomUUID(),
                  ...choice,
                })
              }
              resume={(id) => void load(id)}
            />
          )
        )}
        {error && (
          <div className="stack">
            <p role="alert">{error}</p>
            <button
              className="secondary"
              onClick={() => void load(session?.id)}
            >
              {session ? "Recharger la session" : "Retour aux séries"}
            </button>
          </div>
        )}
        {session && (
          <button
            className={session.phase === "done" ? "primary" : "link"}
            onClick={() => void load()}
          >
            {session.phase === "done"
              ? "Choisir un nouvel entraînement"
              : "Faire une pause"}
          </button>
        )}
      </fieldset>
      {busy && (
        <p role="status">
          {menu || session ? "Un instant…" : "Chargement de l’oral…"}
        </p>
      )}
    </div>
  );
}

export default function Oral() {
  const { userId, rights } = useStudent();
  if (!rights.exam)
    return (
      <div className="stack narrow">
        <h1>Oral du permis</h1>
        <p>Les séries sont disponibles avec les offres Pilote et Premium.</p>
        <Link href="/app/parametres" className="primary">
          Voir mon offre
        </Link>
        <Link href="/app/entrainement" className="link">
          Retour à l’entraînement
        </Link>
      </div>
    );
  return <OralPractice key={userId} userId={userId} />;
}
