"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarCheck, Check, Send } from "lucide-react";
import { useStudent } from "@/components/Student";
import { CallButton } from "@/components/vocal/CallButton";
import {
  PacoBalance,
  aiReady,
  quotaReached,
  refreshBalances,
  usePacoQuotas,
} from "@/components/PacoBalance";
import { ActivatePaco } from "@/components/PacoConsent";
import { Voice, VoicePlayer } from "@/components/Voice";
import { frenchDate, today, type Note } from "@/lib/model";
import {
  observedPoint,
  previousSuccess,
  lessonReminder,
} from "@/lib/v2/coaching";
import { activeGoal, detectSkill, priority } from "@/lib/coach";
import { skills, skillList, type Skill } from "@/lib/catalog";
import { type ChatEvent, guard } from "@/lib/ai/safety";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "pending" | "interrupted" | "complete";
  uncertain?: boolean;
  clip?: Blob;
};
type Turn = { id: string; text: string; clip?: Blob };
type Notice = NonNullable<ReturnType<typeof guard>>;
const maxQuestion = 1200;

export default function PacoPage() {
  const { userId } = useStudent();
  return (
    <div className="stack narrow">
      <div className="row">
        <span className="tw:size-[72px] tw:overflow-hidden tw:rounded-full tw:border-3 tw:border-solid tw:border-(--orange) tw:bg-(--cyan)">
          <Image
            src="/monmono/paco-conseil.webp"
            unoptimized
            width={168}
            height={112}
            alt=""
            className="tw:block tw:h-auto tw:origin-top tw:scale-[2.4]"
          />
        </span>
        <div>
          <span className="eyebrow">Mon coach IA</span>
          <h1>Parle à Paco</h1>
        </div>
      </div>
      <div className="row">
        <Link href="/app/debrief" className="secondary">
          Faire mon débrief <ArrowRight size={16} />
        </Link>
        <a href="#preparation" className="link">
          Préparer ma leçon
        </a>
      </div>
      <Conversation key={userId} />
      <Preparation />
    </div>
  );
}

function Preparation() {
  const { data, save, userId, attempts, plan } = useStudent();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(false);
  const goal = activeGoal(data);
  const previous = previousSuccess(data);
  const reminder = lessonReminder(data, today());
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const date = data.profile.nextLesson;
  const next = plan === "free" ? goal : priority(data, attempts, today());
  return (
    <section id="preparation" className="panel stack tw:scroll-mt-24">
      <div className="row">
        <CalendarCheck aria-hidden />
        <h2>Préparer ma leçon</h2>
      </div>
      <p>{next?.goal || "Choisis une situation à revoir avec ton moniteur."}</p>
      {plan !== "free" && next && (
        <>
          {date && date >= today() && (
            <small className="muted">
              {reminder || "Leçon du " + frenchDate(date)}
            </small>
          )}
          <div className="quote">
            <b>Le point à observer</b>
            <p>{observedPoint(next.skill)}</p>
          </div>
          {previous && (
            <div>
              <b>Ta réussite du {frenchDate(previous.date)}</b>
              <p>{previous.text}</p>
            </div>
          )}
        </>
      )}
      <span className="eyebrow">À demander au moniteur</span>
      <strong>
        {next?.question ||
          "Que puis-je observer à la prochaine leçon pour repérer mes progrès ?"}
      </strong>
      {plan !== "free" && date && date >= today() && (
        <label>
          <input
            type="checkbox"
            checked={optimistic ?? data.lessonReminder === date}
            disabled={pending}
            onChange={async (e) => {
              setOptimistic(e.target.checked);
              setPending(true);
              setError(
                !(await save({
                  ...data,
                  lessonReminder: e.target.checked ? date : undefined,
                })),
              );
              setOptimistic(null);
              setPending(false);
            }}
          />
          Me le rappeler sur l’accueil la veille et le jour de la leçon
        </label>
      )}
      {data.prepared && (
        <p role="status">
          <Check size={16} /> Préparation notée le {frenchDate(data.prepared)}.
        </p>
      )}
      {plan !== "free" && data.prepared !== today() && (
        <button
          className="secondary"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setError(
              !(await save(
                { ...data, prepared: today() },
                "preparation",
                goal?.id || userId,
              )),
            );
            setPending(false);
          }}
        >
          J’ai préparé ma leçon
        </button>
      )}
      {error && <p role="alert">Préparation non enregistrée. Réessaie.</p>}
    </section>
  );
}

function Conversation() {
  const { data, userId, voiceEnabled } = useStudent();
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
  const empty = quotaReached(quotas?.chat);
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
        if (!request.signal.aborted)
          setError(
            "Fil indisponible. Recharge la page ou continue avec un débrief manuel.",
          );
      });
    return () => {
      request.abort();
      sending.current?.abort();
    };
  }, [userId]);

  useEffect(() => {
    if (last.current && messages.length)
      last.current.scrollTop = last.current.scrollHeight;
  }, [messages]);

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
      empty ||
      sending.current ||
      !turn.text.trim() ||
      turn.text.length > maxQuestion
    )
      return;
    const { id, text } = turn;
    // Suspend interaction even if the device has gone offline. The server
    // repeats this check for every client before contacting a provider.
    const caution = guard(text);
    if (caution?.stop || caution?.rejected) {
      setNotice(caution);
      return;
    }
    const controller = new AbortController();
    sending.current = controller;
    setPending(true);
    setRetry(turn);
    setNewRequest(false);
    setDraft(text);
    setError("");
    setNotice(null);
    let answer = "";
    function render(status: ChatMessage["status"]) {
      setMessages((previous) => [
        ...previous.filter((m) => m.id !== id),
        {
          id,
          role: "user",
          status: "complete",
          content: text,
          clip: turn.clip,
        },
        {
          id,
          role: "assistant",
          status,
          content: answer,
          uncertain: status === "interrupted",
        },
      ]);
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
          setNotice(result.notice);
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
        render("pending");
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
      render("interrupted");
      setError(
        "Échange interrompu. Si une réponse a commencé, elle reste décomptée. Ton texte est conservé ici.",
      );
    } finally {
      sending.current = null;
      refreshBalances();
      setPending(false);
    }
  }

  return (
    <section className="panel stack">
      <h2>Notre discussion</h2>
      {voiceEnabled && !stop && !pending && !dictating && (
        <div className="row">
          <button
            type="button"
            className="link"
            onClick={() => writing.current?.focus()}
          >
            Écrire
          </button>
          <CallButton
            label="Appeler"
            target={{ mode: "question" }}
            onText={(summary) => {
              if (summary)
                setDraft((previous) =>
                  [previous, summary].filter(Boolean).join("\n"),
                );
              requestAnimationFrame(() => writing.current?.focus());
            }}
          />
        </div>
      )}
      {configured && !data.profile.ai && aiReady(quotas?.chat) ? (
        <ActivatePaco
          onActivated={() =>
            requestAnimationFrame(() => writing.current?.focus())
          }
        />
      ) : configured === false ||
        quotas?.chat.configured === false ||
        quotas === null ? (
        <p role="status">
          La conversation IA est indisponible. Tu peux préparer ta leçon ou{" "}
          <Link href="/app/debrief" className="link">
            faire un bilan manuel
          </Link>
          .
        </p>
      ) : (configured === null || quotas === undefined) && !error ? (
        <p role="status">Chargement du fil…</p>
      ) : null}
      {!!messages.length && (
        <div
          ref={last}
          className="stack tw:max-h-[46dvh] tw:overflow-y-auto tw:p-1"
          role="log"
          tabIndex={0}
          aria-label="Messages récents"
        >
          {messages.map((m) => (
            <PacoMessage
              key={m.id + m.role}
              message={m}
              onReview={
                stop ? undefined : () => review({ id: m.id, text: m.content })
              }
              onRetry={
                enabled && !empty && !pending && !stop && !draft && !dictating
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
        </div>
      )}
      {notice && (
        <p role="status">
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
      {!enabled && !stop && (
        <label>
          Préparer ma question à l’écrit
          <textarea
            ref={writing}
            rows={3}
            value={draft}
            maxLength={maxQuestion}
            onChange={(e) => setDraft(e.target.value)}
          />
          <small>Ce texte reste sur cette page, sans envoi.</small>
          {draft.length > maxQuestion && (
            <span role="alert">Raccourcis ta question à 1 200 caractères.</span>
          )}
        </label>
      )}
      {enabled && !stop && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (dictating) return;
            const text = draft.trim();
            void ask(
              retry?.text === text ? retry : { id: crypto.randomUUID(), text },
            );
          }}
        >
          <PacoBalance quotas={quotas} resource="chat" />
          {newRequest && (
            <p role="status">
              La réponse a été interrompue. Si elle avait commencé, elle reste
              décomptée. Un nouvel envoi utilisera une autre question.
            </p>
          )}
          {empty && (
            <p>
              Ton texte reste ici. Tu peux toujours préparer ta leçon ou
              consulter les réponses sans IA.
            </p>
          )}
          <label>
            Ta question
            <textarea
              ref={writing}
              disabled={pending}
              readOnly={dictating}
              rows={3}
              value={draft}
              maxLength={maxQuestion}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Comment aborder ma prochaine leçon ?"
            />
          </label>
          <small className="muted">
            Une réponse de Paco utilise une question. À l’arrêt uniquement.
            Évite les noms et coordonnées. Paco peut se tromper. Vérifie avec
            ton moniteur.
          </small>
          {!pending && !empty && (
            <Voice
              quotas={quotas}
              onActive={setDictating}
              onText={handleTranscript}
              chat={{
                hasDraft: !!draft.trim(),
                onSend: handleTranscript,
              }}
            />
          )}
          {draft.length > maxQuestion && (
            <p role="alert">Raccourcis ta question à 1 200 caractères.</p>
          )}
          {!dictating && (
            <button
              className="primary"
              type="submit"
              disabled={
                empty || pending || !draft.trim() || draft.length > maxQuestion
              }
            >
              <Send size={16} />
              {pending
                ? "Paco réfléchit…"
                : retry?.text === draft.trim()
                  ? "Réessayer"
                  : "Envoyer à Paco"}
            </button>
          )}
        </form>
      )}
      {error && <p role="alert">{error}</p>}
      {!stop && (
        <details>
          <summary>Réponses sans IA</summary>
          <div className="stack">
            {[
              "Combien de points pour les questions ?",
              "Combien pour réussir le permis ?",
              "Combien d’heures ai-je déclaré ?",
            ].map((q) => (
              <button
                type="button"
                className="link"
                key={q}
                disabled={pending}
                onClick={() => setNotice(guard(q, undefined, Date.now(), data))}
              >
                {q}
              </button>
            ))}
          </div>
        </details>
      )}
      {note && !stop && (
        <ReviewNote
          key={note.id}
          inputRef={reviewText}
          note={note}
          close={(ok) => {
            setSaved(ok);
            setNote(null);
          }}
        />
      )}
      {saved && (
        <p role="status">
          Élément ajouté à{" "}
          <Link href="/app/suivi" className="link">
            mon suivi
          </Link>
          .
        </p>
      )}
    </section>
  );
}

function PacoMessage({
  message: m,
  onReview,
  onRetry,
}: {
  message: ChatMessage;
  onReview?: () => void;
  onRetry?: () => void;
}) {
  const mine = m.role === "user";
  return (
    <div className={mine ? "quote tw:ml-8" : "tw:mr-8 tw:p-2"}>
      <span className="eyebrow">
        {mine ? (m.clip ? "Moi · Vocal" : "Moi") : "Paco · IA"}
      </span>
      {mine && m.clip && (
        <div className="tw:my-2">
          <VoicePlayer clip={m.clip} label="Réécouter mon vocal" />
        </div>
      )}
      <p className="tw:whitespace-pre-wrap tw:break-words">{m.content}</p>
      {mine && onReview && (
        <button className="link" onClick={onReview}>
          Ajouter à mon suivi
        </button>
      )}
      {!mine && m.status !== "complete" && (
        <p className="muted">
          {m.status === "interrupted"
            ? "Réponse interrompue."
            : "Réponse en attente."}
          {onRetry && (
            <button className="link" onClick={onRetry}>
              {m.status === "interrupted" && !m.uncertain
                ? "Préparer un nouvel envoi"
                : "Reprendre"}
            </button>
          )}
        </p>
      )}
    </div>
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
