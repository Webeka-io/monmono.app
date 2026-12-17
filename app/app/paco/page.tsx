"use client";

import { Dictate } from "@/components/Dictate";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { EllipsisVertical, Mic, Send, Smile, X } from "lucide-react";
import { useStudent } from "@/components/Student";
import { CallButton } from "@/components/vocal/CallButton";
import {
  PacoBalance,
  exhaustedMessage,
  quotaReached,
  refreshBalances,
  usePacoQuotas,
} from "@/components/PacoBalance";
import { ActivatePaco } from "@/components/PacoConsent";
import { Voice } from "@/components/Voice";
import { today, type Note } from "@/lib/model";
import { detectSkill } from "@/lib/coach";
import { localReply } from "./local-reply";
import {
  Avatar,
  Bubble,
  Sheet,
  type ChatMessage,
  type Notice,
} from "./Messages";
import styles from "./chat.module.css";
import { skills, skillList, type Skill } from "@/lib/catalog";
import { type ChatEvent, guard } from "@/lib/ai/safety";

type Turn = { id: string; text: string; clip?: Blob };
const maxQuestion = 1200;

export default function PacoPage() {
  const { userId } = useStudent();
  return <Conversation key={userId} />;
}

function Conversation() {
  const { data, userId, voiceEnabled } = useStudent();
  const [info, setInfo] = useState(false);
  const [emojis, setEmojis] = useState(false);
  const follow = useRef(true);
  const [dictating, setDictating] = useState(false);
  const writing = useRef<HTMLTextAreaElement>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [retry, setRetry] = useState<Turn | null>(null);
  const [newRequest, setNewRequest] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [note, setNote] = useState<Turn | null>(null);
  const reviewText = useRef<HTMLTextAreaElement>(null);
  const [saved, setSaved] = useState(false);
  const last = useRef<HTMLDivElement>(null);
  const sending = useRef<AbortController | null>(null);
  const quotas = usePacoQuotas(userId);
  const enabled =
    configured && data.profile.ai && quotas?.chat.configured === true;
  const empty = enabled && quotaReached(quotas?.chat);
  const waiting = (configured === null && !error) || quotas === undefined;
  const needsConsent =
    configured && !data.profile.ai && quotas?.chat.configured === true;
  const ready = !!enabled && !empty;
  const stop = !!notice?.stop;

  useEffect(() => {
    const request = new AbortController();
    fetch("/api/chat", {
      headers: { "x-student": userId },
      signal: request.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const history = await response.json();
        if (history.conversationId !== userId) throw new Error();
        if (!request.signal.aborted) {
          setMessages(history.messages);
          setConfigured(history.configured);
        }
      })
      .catch(() => {
        if (!request.signal.aborted) {
          setConfigured(false);
          setError("Historique indisponible. Recharge la page pour réessayer.");
        }
      });
    return () => {
      request.abort();
      sending.current?.abort();
    };
  }, [userId]);

  // Keep the thread in place when the student scrolls back during a reply.
  useLayoutEffect(() => {
    const field = writing.current;
    if (field) {
      field.style.height = "auto";
      field.style.height = field.scrollHeight + "px";
    }
    const log = last.current;
    if (log && follow.current) log.scrollTop = log.scrollHeight;
  }, [messages, draft, pending, dictating, emojis, error, saved, notice]);

  useEffect(() => {
    const log = last.current;
    if (!log) return;
    const observer = new ResizeObserver(() => {
      if (follow.current) log.scrollTop = log.scrollHeight;
    });
    observer.observe(log);
    // Mobile keyboards often shrink only the visual viewport, not 100dvh.
    const viewport = window.visualViewport;
    const shell = log.closest<HTMLElement>(".paco-shell");
    function resize() {
      if (!shell || !viewport) return;
      if (viewport.scale === 1 && viewport.height < window.innerHeight - 80) {
        shell.style.setProperty("--chat-height", viewport.height + "px");
        shell.style.setProperty("--chat-top", viewport.offsetTop + "px");
      } else {
        shell.style.removeProperty("--chat-height");
        shell.style.removeProperty("--chat-top");
      }
    }
    resize();
    viewport?.addEventListener("resize", resize);
    viewport?.addEventListener("scroll", resize);
    return () => {
      observer.disconnect();
      viewport?.removeEventListener("resize", resize);
      viewport?.removeEventListener("scroll", resize);
      shell?.style.removeProperty("--chat-height");
      shell?.style.removeProperty("--chat-top");
    };
  }, []);

  function review(turn: Turn) {
    setNote(turn);
    setSaved(false);
    requestAnimationFrame(() => reviewText.current?.focus());
  }

  // Only an interruption confirmed by the server can become a *new*
  // question. A lost connection alone must keep the original request id.
  function prepareAgain(text: string) {
    setRetry(null);
    setDraft(text);
    setError("");
    setNewRequest(true);
    requestAnimationFrame(() => writing.current?.focus());
  }

  function handleTranscript(transcript: string, clip?: Blob) {
    const text = [draft.trim(), transcript].filter(Boolean).join("\n");
    setDraft(text);
    setRetry(null);
    setError("");
    setNotice(null);
    setNewRequest(false);
    if (clip && text.length <= maxQuestion) {
      void ask({ id: crypto.randomUUID(), text, clip });
      return;
    }
    // Let the student shorten a long transcript without paying for a second one.
    requestAnimationFrame(() => writing.current?.focus());
  }

  async function ask(turn: Turn) {
    if (
      waiting ||
      empty ||
      stop ||
      sending.current ||
      !turn.text.trim() ||
      turn.text.length > maxQuestion
    )
      return;
    const { id, text } = turn;
    // Suspend interaction even if the device has gone offline. The server
    // repeats this check for every client before contacting a provider.
    setEmojis(false);
    setSaved(false);
    follow.current = true;
    const caution = guard(text);
    if (caution?.stop || caution?.rejected) {
      setNotice(caution);
      return;
    }
    const stamp = new Date().toISOString();
    const controller = new AbortController();
    sending.current = controller;
    setPending(true);
    setRetry(turn);
    setNewRequest(false);
    setDraft("");
    setError("");
    setNotice(null);
    let answer = "";
    const previousTurn = messages.filter((m) => m.id === id);
    function restore() {
      setMessages((previous) => [
        ...previous.filter((m) => m.id !== id),
        ...previousTurn,
      ]);
      setDraft(text);
    }
    function render(status: ChatMessage["status"], source?: Notice["source"]) {
      const content = answer;
      setMessages((previous) => [
        ...previous.filter((m) => m.id !== id),
        {
          id,
          role: "user",
          status: status === "pending" ? "pending" : "complete",
          content: text,
          clip: turn.clip,
          local: !enabled,
          created_at:
            previousTurn.find((m) => m.role === "user")?.created_at ?? stamp,
        },
        {
          id,
          role: "assistant",
          status,
          content,
          source,
          created_at: stamp,
          uncertain: status === "interrupted",
        },
      ]);
    }
    render("pending");
    if (!enabled) {
      // Keep local messages on this page. The short pause separates the two
      // bubbles, and never queues a request for when connectivity returns.
      const reply = localReply(text, data);
      await new Promise((resolve) => setTimeout(resolve, 520));
      if (controller.signal.aborted) return;
      answer = reply.text;
      render("complete", reply.source);
      sending.current = null;
      setRetry(null);
      setPending(false);
      return;
    }
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-student": userId },
        body: JSON.stringify({ id, text, conversationId: userId }),
        signal: controller.signal,
      });
      if (response.headers.get("content-type")?.includes("application/json")) {
        const result = await response.json();
        if (!response.ok) {
          restore();
          if (response.status === 409 && result.code === "duplicate") {
            const check = await fetch("/api/chat", {
              headers: { "x-student": userId },
              cache: "no-store",
              signal: controller.signal,
            });
            if (check.ok) {
              const history = await check.json();
              const confirmed =
                history.conversationId === userId &&
                history.messages?.some(
                  (m: ChatMessage) =>
                    m.id === id &&
                    m.role === "assistant" &&
                    m.status === "interrupted",
                );
              if (confirmed) {
                prepareAgain(text);
                return;
              }
            }
          }
          setError(result.error || "Envoi impossible. Réessaie plus tard.");
          return;
        }
        if (result.notice) {
          if (result.notice.stop || result.notice.rejected) {
            restore();
            setNotice(result.notice);
          } else {
            answer = result.notice.text;
            render("complete", result.notice.source);
            setRetry(null);
          }
          return;
        }
        if (!result.answer) throw new Error();
        answer = result.answer;
      } else {
        if (!response.ok || !response.body) throw new Error();
        const reader = response.body
          .pipeThrough(new TextDecoderStream())
          .getReader();
        let buffer = "";
        let done = false;
        while (!done) {
          const chunk = await reader.read();
          if (chunk.done) throw new Error();
          buffer += chunk.value;
          const lines = buffer.split("\n");
          buffer = lines.pop()!;
          for (const line of lines) {
            const event: ChatEvent = JSON.parse(line);
            if ("error" in event) throw new Error();
            if ("done" in event) done = true;
            if ("delta" in event) {
              answer += event.delta;
              render("pending");
            }
          }
        }
      }
      render("complete");
      setDraft("");
      setRetry(null);
    } catch {
      if (controller.signal.aborted) return;
      render("interrupted");
      setDraft(text);
      setError(
        "Échange interrompu. Si une réponse a commencé, elle reste décomptée. Ton texte est conservé ici.",
      );
    } finally {
      sending.current = null;
      refreshBalances();
      setPending(false);
    }
  }

  function send() {
    if (dictating || pending || draft.length > maxQuestion) return;
    const text = draft.trim();
    void ask(retry?.text === text ? retry : { id: crypto.randomUUID(), text });
  }

  const presence = waiting
    ? "Connexion…"
    : ready
      ? "Coach IA · En ligne"
      : empty
        ? "Limite atteinte"
        : "Mode limité";
  const sendingNow = draft.trim().length > 0;
  const microphone = ready && !pending && !stop;
  const hint = quotas?.chat.warning || quotas?.transcribe.warning;
  const lastMessage = messages.at(-1);
  return (
    <section className={styles.chat} aria-label="Conversation avec Paco">
      <header className={styles.header}>
        <div className={styles.toolbar}>
          <Avatar />
          <div className={styles.identity}>
            <h1>Paco</h1>
            <span data-online={ready}>{presence}</span>
          </div>
          {voiceEnabled && !stop && !pending && !dictating && (
            <CallButton
              label="Appeler"
              className={styles.call}
              target={{ mode: "question" }}
              onText={(summary) => {
                if (summary)
                  setDraft((previous) =>
                    [previous, summary].filter(Boolean).join("\n"),
                  );
                requestAnimationFrame(() => writing.current?.focus());
              }}
            />
          )}
          <button
            type="button"
            className={styles.icon}
            data-warning={!!hint}
            aria-label="Infos de la conversation"
            aria-haspopup="dialog"
            onClick={() => setInfo(true)}
          >
            <EllipsisVertical size={23} aria-hidden />
          </button>
        </div>
      </header>

      <div
        className={styles.log}
        ref={last}
        role="log"
        tabIndex={0}
        aria-label="Messages récents"
        aria-relevant="additions text"
        onScroll={(e) => {
          const el = e.currentTarget;
          follow.current =
            el.scrollHeight - el.scrollTop - el.clientHeight < 48;
        }}
      >
        <div className={styles.thread}>
          {!waiting && messages.length === 0 && !error && (
            <Bubble
              message={{
                id: "welcome",
                role: "assistant",
                status: "complete",
                content: ready
                  ? "Salut ! 👋 Comment s’est passée ta dernière leçon ?"
                  : "Salut ! 👋 Tu veux qu’on regarde tes heures de conduite ou les points à l’examen ?",
              }}
            />
          )}
          {messages.map((m, i) => (
            <Bubble
              key={m.id + m.role}
              message={m}
              previous={messages[i - 1]}
              generating={pending && m === lastMessage}
              onReview={
                stop || m.status === "pending"
                  ? undefined
                  : () => review({ id: m.id, text: m.content })
              }
              onRetry={
                ready && !pending && !stop && !draft && !dictating
                  ? () => {
                      const question = messages.find(
                        (q) => q.id === m.id && q.role === "user",
                      );
                      if (!question) return;
                      if (m.status === "interrupted" && !m.uncertain)
                        prepareAgain(question.content);
                      else
                        void ask({
                          id: m.id,
                          text: question.content,
                          clip: question.clip,
                        });
                    }
                  : undefined
              }
            />
          ))}
          {notice && (
            <p className={styles.feedback} role="status">
              {notice.text}
              {notice.source && (
                <>
                  {" "}
                  <a
                    href={notice.source.url}
                    className="link"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Fiche officielle · {notice.source.id}
                  </a>
                </>
              )}
            </p>
          )}
          {saved && (
            <p className={styles.feedback} role="status">
              Élément ajouté à{" "}
              <Link href="/app/suivi" className="link">
                mon suivi
              </Link>
              .
            </p>
          )}
        </div>
      </div>
      {!stop && (
        <footer className={styles.footer}>
          <div className={styles.controls}>
            {error && <p role="alert">{error}</p>}
            {empty && quotas && (
              <p role="status">{exhaustedMessage(quotas.chat)}</p>
            )}
            {newRequest && (
              <p role="status">
                La réponse a été interrompue. Un nouvel envoi utilisera une
                autre question.
              </p>
            )}
            {draft.length > maxQuestion && (
              <p role="alert">Raccourcis ton message à 1 200 caractères.</p>
            )}
            {emojis && !dictating && (
              <div className={styles.emojis} role="group" aria-label="Émojis">
                {[
                  "🙂",
                  "😅",
                  "😂",
                  "🥳",
                  "😬",
                  "😎",
                  "👍",
                  "👏",
                  "💪",
                  "🙏",
                  "🚗",
                  "🚦",
                ].map((emoji) => (
                  <button
                    type="button"
                    key={emoji}
                    disabled={draft.length + emoji.length > maxQuestion}
                    onClick={() => {
                      const field = writing.current!;
                      const pos = field.selectionStart;
                      setDraft(
                        draft.slice(0, pos) +
                          emoji +
                          draft.slice(field.selectionEnd),
                      );
                      setEmojis(false);
                      requestAnimationFrame(() => {
                        field.focus();
                        field.setSelectionRange(
                          pos + emoji.length,
                          pos + emoji.length,
                        );
                      });
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}
            <form
              className={styles.composer}
              data-recording={dictating}
              onSubmit={(e) => {
                e.preventDefault();
                send();
              }}
            >
              <div className={styles.field}>
                <button
                  className={styles.icon}
                  type="button"
                  aria-label="Émojis"
                  aria-expanded={emojis}
                  disabled={pending || waiting}
                  onClick={() => setEmojis(!emojis)}
                >
                  {emojis ? (
                    <X size={21} aria-hidden />
                  ) : (
                    <Smile size={23} aria-hidden />
                  )}
                </button>
                <textarea
                  ref={writing}
                  aria-label="Message"
                  placeholder="Message"
                  autoComplete="off"
                  rows={1}
                  maxLength={maxQuestion}
                  value={draft}
                  enterKeyHint="send"
                  disabled={waiting}
                  readOnly={pending || dictating}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      send();
                    }
                  }}
                  onFocus={() => setEmojis(false)}
                  onChange={(event) => setDraft(event.target.value)}
                />
              </div>
              {microphone ? (
                <Voice
                  quotas={quotas}
                  onActive={setDictating}
                  onText={handleTranscript}
                  chat={{ hasDraft: !!draft.trim(), onSend: handleTranscript }}
                />
              ) : (
                <button
                  className={styles.mic}
                  type="button"
                  aria-label="Disponibilité des vocaux"
                  disabled={waiting || pending}
                  aria-haspopup="dialog"
                  onClick={() => setInfo(true)}
                >
                  <Mic size={22} aria-hidden />
                </button>
              )}
              {sendingNow && !dictating && (
                <button
                  className={styles.send}
                  type="submit"
                  aria-label={
                    retry?.text === draft.trim()
                      ? "Réessayer"
                      : "Envoyer à Paco"
                  }
                  disabled={
                    !!empty || waiting || pending || draft.length > maxQuestion
                  }
                >
                  <Send size={21} aria-hidden />
                </button>
              )}
            </form>
          </div>
        </footer>
      )}
      {info && (
        <Sheet title="Paco · Coach IA" close={() => setInfo(false)}>
          {needsConsent ? (
            <ActivatePaco onActivated={() => setInfo(false)} />
          ) : !enabled ? (
            <p>
              Le chat IA et les vocaux sont indisponibles pour le moment. En
              mode limité, Paco peut retrouver les dates et les heures que tu as
              renseignées et répondre à certaines questions sur le permis. Ces
              échanges restent sur cette page.
            </p>
          ) : null}
          {enabled && (
            <>
              <p>
                Chaque réponse de Paco utilise une question. Un vocal utilise
                aussi une dictée. Tu peux écouter le son sur cette page. Seul le
                texte reste dans ton historique.
              </p>
              <PacoBalance quotas={quotas} resource="chat" />
              <PacoBalance quotas={quotas} resource="transcribe" />
            </>
          )}
          <p>
            Écris à l’arrêt, en sécurité. Évite les noms et coordonnées. Vérifie
            les conseils de Paco avec ton moniteur.
          </p>
          <Link className="link" href="/app/parametres">
            Paramètres de Paco
          </Link>
          <Link className="link" href="/confidentialite">
            Confidentialité
          </Link>
        </Sheet>
      )}
      {note && !stop && (
        <Sheet title="Ajouter à mon suivi" close={() => setNote(null)}>
          <ReviewNote
            key={note.id}
            inputRef={reviewText}
            note={note}
            close={(ok) => {
              setSaved(ok);
              setNote(null);
              follow.current = true;
            }}
          />
        </Sheet>
      )}
    </section>
  );
}

const kinds: Record<Note["kind"], string> = {
  feeling: "Mon ressenti",
  difficulty: "Ma difficulté",
  success: "Ma réussite",
  feedback: "Remarque du moniteur que je rapporte",
  goal: "Mon objectif",
};

function ReviewNote({
  inputRef,
  note,
  close,
}: {
  inputRef: React.Ref<HTMLTextAreaElement>;
  note: Turn;
  close: (ok: boolean) => void;
}) {
  const { data, save } = useStudent();
  const gearbox = data.profile.gearbox;
  const existing = data.notes.find((n) => n.id === note.id);
  const [text, setText] = useState(existing?.text ?? note.text);
  const [skill, setSkill] = useState<Skill | null>(() =>
    existing ? existing.skill : detectSkill(note.text, gearbox),
  );
  const [kind, setKind] = useState<Note["kind"]>(existing?.kind ?? "feeling");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  return (
    <div className="stack">
      <>
        <label>
          Ce que je veux retenir
          <textarea
            ref={inputRef}
            rows={3}
            maxLength={2000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <Dictate value={text} change={setText} />
      </>
      <label>
        Catégorie
        <select
          value={kind}
          onChange={(e) => setKind(e.target.value as Note["kind"])}
        >
          {Object.entries(kinds).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Thème
        <select
          value={skill || ""}
          onChange={(e) => setSkill((e.target.value || null) as Skill | null)}
        >
          <option value="">Sans thème</option>
          {skillList(gearbox).map((id) => (
            <option key={id} value={id}>
              {skills[id]}
            </option>
          ))}
        </select>
      </label>
      {kind === "goal" && !skill && (
        <small>Choisis un thème pour ton objectif.</small>
      )}
      {error && (
        <p role="alert">Ajout impossible. Ton texte est conservé ici.</p>
      )}
      <div className="row">
        <button
          className="secondary"
          disabled={pending || !text.trim() || (kind === "goal" && !skill)}
          onClick={async () => {
            setPending(true);
            const item: Note = {
              id: note.id,
              date: existing?.date || today(),
              kind,
              skill,
              text: text.trim(),
              origin: "chat",
            };
            if (
              await save({
                ...data,
                notes: [...data.notes.filter((n) => n.id !== note.id), item],
              })
            )
              close(true);
            else {
              setError(true);
              setPending(false);
            }
          }}
        >
          {existing ? "Mettre à jour" : "Confirmer l’ajout"}
        </button>
        <button
          className="link"
          disabled={pending}
          onClick={() => close(false)}
        >
          Annuler
        </button>
      </div>
    </div>
  );
}
