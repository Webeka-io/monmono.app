import Image from "next/image";
import { BookmarkPlus, Check, ChevronDown, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useStudent } from "@/components/Student";
import { VoicePlayer } from "@/components/Voice";
import { today, frenchDate } from "@/lib/model";
import type { guard } from "@/lib/ai/safety";
import styles from "./chat.module.css";

export type Notice = NonNullable<ReturnType<typeof guard>>;
export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "pending" | "interrupted" | "complete";
  created_at?: string;
  uncertain?: boolean;
  local?: boolean;
  source?: Notice["source"];
  clip?: Blob;
};

export function Avatar() {
  return (
    <span className={styles.avatar} aria-hidden="true">
      <Image
        src="/monmono/paco-conseil.webp"
        unoptimized
        width={168}
        height={112}
        alt=""
      />
    </span>
  );
}

export function Sheet({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const panel = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = panel.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={styles.sheet}
      ref={panel}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="stack">
        <div className="row spread">
          <h2>{title}</h2>
          <button
            type="button"
            className={styles.icon}
            onClick={close}
            aria-label="Fermer"
          >
            <X size={21} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

const clock = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  hour: "2-digit",
  minute: "2-digit",
});

function day(stamp?: string) {
  return stamp && Number.isFinite(Date.parse(stamp))
    ? today(new Date(stamp))
    : null;
}

function Typing() {
  return (
    <span className={styles.typing} role="status" aria-label="Paco écrit">
      <span />
      <span />
      <span />
    </span>
  );
}

function ReplyVoice({ id }: { id: string }) {
  const { userId, replyAudio, setReplyAudio } = useStudent();
  const clip = replyAudio?.id === id ? replyAudio.clip : undefined;
  async function listen(signal: AbortSignal) {
    const response = await fetch("/api/voice/listen", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-student": userId },
      body: JSON.stringify({ id }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(45_000)]),
    });
    if (
      !response.ok ||
      !response.headers.get("content-type")?.startsWith("audio/")
    )
      throw new Error("vocal");
    const clip = await response.blob();
    if (signal.aborted || !clip.size) throw new Error("vocal");
    setReplyAudio({ id, clip });
    return clip;
  }
  return (
    <div className={styles.replyVoice}>
      <VoicePlayer
        label="Réécouter Paco"
        clip={clip}
        requestClip={listen}
        consentId={`voice-${id}`}
      />
      {!clip && (
        <small id={`voice-${id}`}>
          En écoutant, tu autorises l’envoi de cette réponse à ElevenLabs via
          Vercel AI Gateway.
        </small>
      )}
    </div>
  );
}

export function Bubble({
  message: m,
  previous,
  generating,
  voice,
  onReview,
  onRetry,
}: {
  message: ChatMessage;
  previous?: ChatMessage;
  generating?: boolean;
  voice?: boolean;
  onReview?: () => void;
  onRetry?: () => void;
}) {
  const mine = m.role === "user";
  const date = day(m.created_at);
  const typing = !mine && generating && m.status === "pending";
  return (
    <>
      {date && date !== day(previous?.created_at) && (
        <div className={styles.day}>
          {date === today() ? "Aujourd’hui" : frenchDate(date)}
        </div>
      )}
      <div className={styles.line} data-message={m.role}>
        {!mine && <Avatar />}
        <div className={styles.bubble}>
          <span className="tw:sr-only">{mine ? "Toi" : "Paco"}</span>
          {!mine && m.status === "complete" && voice && (
            <ReplyVoice id={m.id} />
          )}
          {mine && m.clip ? (
            <div className={styles.voice}>
              <VoicePlayer clip={m.clip} label="Réécouter mon vocal" />
              <details>
                <summary>
                  Transcription <ChevronDown size={14} aria-hidden />
                </summary>
                <p>{m.content}</p>
              </details>
            </div>
          ) : m.content ? (
            <p>{m.content}</p>
          ) : null}
          {m.source && (
            <a
              className="link"
              href={m.source.url}
              target="_blank"
              rel="noreferrer"
            >
              Fiche officielle · {m.source.id}
            </a>
          )}
          {typing && <Typing />}
          {!mine && !typing && m.status !== "complete" && (
            <div className={styles.interrupted}>
              {m.status === "interrupted"
                ? "Réponse interrompue."
                : "Réponse en attente."}
              {onRetry && (
                <button type="button" className="link" onClick={onRetry}>
                  {m.status === "interrupted" && !m.uncertain
                    ? "Préparer un nouvel envoi"
                    : "Reprendre"}
                </button>
              )}
            </div>
          )}
          {!typing && date && (
            <div className={styles.stamp}>
              <time dateTime={m.created_at}>
                {clock.format(new Date(m.created_at!))}
              </time>
              {mine && m.status === "complete" && !m.local && (
                <Check size={15} strokeWidth={2.5} aria-label="Envoyé" />
              )}
            </div>
          )}
        </div>
        {mine && onReview && (
          <button
            type="button"
            aria-label="Ajouter à mon suivi"
            title="Ajouter à mon suivi"
            className={styles.bookmark}
            onClick={onReview}
          >
            <BookmarkPlus size={17} aria-hidden />
          </button>
        )}
      </div>
    </>
  );
}
