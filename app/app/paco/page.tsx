"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, CalendarCheck, Check, Send } from "lucide-react";
import { useStudent } from "@/components/Student";
import { Voice, VoicePlayer } from "@/components/Voice";
import { frenchDate, today, type Note } from "@/lib/model";
import { activeGoal, detectSkill, priority } from "@/lib/coach";
import { skills, skillList, type Skill } from "@/lib/catalog";
import type { ChatEvent, guard } from "@/lib/ai/safety";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  status: "pending" | "interrupted" | "complete";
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
  const next = plan === "free" ? goal : priority(data, attempts, today());
  return (
    <section id="preparation" className="panel stack tw:scroll-mt-24">
      <div className="row">
        <CalendarCheck aria-hidden />
        <h2>Préparer ma leçon</h2>
      </div>
      <p>{next?.goal || "Choisis une situation à revoir avec ton moniteur."}</p>
      <span className="eyebrow">À demander au moniteur</span>
      <strong>
        {next?.question ||
          "Que puis-je observer à la prochaine leçon pour repérer mes progrès ?"}
      </strong>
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
  const { data, userId } = useStudent();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [voiceActive, setVoiceActive] = useState(false);
  const questionInput = useRef<HTMLTextAreaElement>(null);
  const [retry, setRetry] = useState<Turn | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<Notice | null>(null);
  const [note, setNote] = useState<Turn | null>(null);
  const reviewText = useRef<HTMLTextAreaElement>(null);
  const [saved, setSaved] = useState(false);
  const last = useRef<HTMLDivElement>(null);
  const sending = useRef<AbortController | null>(null);
  const enabled = configured && data.profile.ai;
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

  function handleTranscript(transcript: string, clip?: Blob) {
    const text = [draft.trim(), transcript].filter(Boolean).join("\n");
    if (clip && text.length <= maxQuestion) {
      void ask({ id: crypto.randomUUID(), text, clip });
      return;
    }
    // Let the student shorten a long transcript without paying for a second one.
    setDraft(text);
    setRetry(null);
    setError("");
    setNotice(null);
    requestAnimationFrame(() => questionInput.current?.focus());
  }

  async function ask(turn: Turn) {
    if (sending.current || !turn.text.trim() || turn.text.length > maxQuestion)
      return;
    const { id, text } = turn;
    const controller = new AbortController();
    sending.current = controller;
    setPending(true);
    setRetry(turn);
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
        { id, role: "assistant", status, content: answer },
      ]);
    }
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, text, conversationId: userId }),
        signal: controller.signal,
      });
      if (response.headers.get("content-type")?.includes("application/json")) {
        const result = await response.json();
        if (!response.ok) {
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
        "Échange interrompu. Chaque réponse commencée compte dans ta limite du jour, même si tu réessaies.",
      );
    } finally {
      sending.current = null;
      setPending(false);
    }
  }

  return (
    <section className="panel stack">
      <h2>Notre discussion</h2>
      {!data.profile.ai ? (
        <p>
          Les échanges IA sont désactivés. Tu peux{" "}
          <Link className="link" href="/app/parametres">
            modifier tes préférences
          </Link>{" "}
          ou avancer sans IA.
        </p>
      ) : configured === false ? (
        <p role="status">
          La conversation IA est indisponible. Tu peux préparer ta leçon ou{" "}
          <Link href="/app/debrief" className="link">
            faire un bilan manuel
          </Link>
          .
        </p>
      ) : configured === null && !error ? (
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
                enabled && !pending && !stop && !draft && !voiceActive
                  ? () => {
                      const question = messages.find(
                        (q) => q.id === m.id && q.role === "user",
                      );
                      if (question)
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
      {enabled && !stop && (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (voiceActive) return;
            const text = draft.trim();
            void ask(
              retry?.text === text ? retry : { id: crypto.randomUUID(), text },
            );
          }}
        >
          {voiceActive && !draft.trim() ? (
            <strong>Ton message vocal</strong>
          ) : (
            <label>
              Ta question
              <textarea
                ref={questionInput}
                disabled={pending}
                readOnly={voiceActive}
                rows={3}
                value={draft}
                maxLength={maxQuestion}
                onChange={(event) => setDraft(event.target.value)}
                placeholder="Comment préparer ma leçon ?"
              />
            </label>
          )}
          <small className="muted">
            À l’arrêt uniquement. Évite les noms et coordonnées. Vérifie les
            réponses de Paco avec ton moniteur.
          </small>
          {!pending && (
            <Voice
              onText={handleTranscript}
              chat={{
                hasDraft: !!draft.trim(),
                onActiveChange: setVoiceActive,
                onSend: handleTranscript,
              }}
            />
          )}
          {draft.length > maxQuestion && (
            <p role="alert">Raccourcis ta question à 1 200 caractères.</p>
          )}
          {!voiceActive && (
            <button
              className="primary"
              type="submit"
              disabled={pending || !draft.trim() || draft.length > maxQuestion}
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
              Reprendre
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
