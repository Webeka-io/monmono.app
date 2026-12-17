"use client";

import { Dictate } from "@/components/Dictate";
import Link from "next/link";
import { z } from "zod";
import { useSearchParams } from "next/navigation";
import { useNavigationReads } from "@/components/NavigationReads";
import { useJournal } from "@/components/useJournal";
import { summary } from "@/lib/journal/presentation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowDown, EllipsisVertical, Mic, Send, Smile, X } from "lucide-react";
import { useStudent } from "@/components/Student";
import { CallButton } from "@/components/vocal/CallButton";
import {
  PacoBalance,
  aiReady,
  exhaustedMessage,
  quotaReached,
  refreshBalances,
  usePacoQuotas,
} from "@/components/PacoBalance";
import { ActivatePaco } from "@/components/PacoConsent";
import { Voice } from "@/components/Voice";
import { frenchDate, today, type Note } from "@/lib/model";
import type { ReplyVoices } from "@/lib/reply-types";
import { pastLessonToConfirm } from "@/lib/journal/priority";
import { suiviPath } from "@/lib/journal/paths";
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
import type { ChatEvent } from "@/lib/ai/safety";
import { voiceGuard } from "@/lib/vocal/guard";
import { checkSession } from "@/lib/student-session";

type Turn = {
  id: string;
  text: string;
  clip?: Blob;
  intent?: string;
  goalId?: string;
  date?: string;
  localOnly?: true;
};
const maxQuestion = 1200;
const reviewDay = z.iso.date();

export default function PacoPage() {
  const { userId } = useStudent();
  return <Conversation key={userId} />;
}

function Conversation() {
  const { data, userId, voiceEnabled, clearReplyAudio } = useStudent();
  const search = useSearchParams();
  const [legacyPreparation, setLegacyPreparation] = useState(false);
  const [started, setStarted] = useState(false);
  const requested =
    search.get("intent") || (legacyPreparation ? "preparer" : "");
  const intent =
    !started &&
    ["raconter", "preparer", "commencer", "revoir", "bilan"].includes(requested)
      ? requested
      : undefined;
  const day = search.get("date") || "";
  const date =
    intent === "revoir" && day >= "0001-01-01" && day <= today()
      ? reviewDay.safeParse(day).data
      : undefined;
  const reads = useNavigationReads();
  const journal = useJournal(userId, date);
  const [changing, setChanging] = useState(false);
  const [voices, setVoices] = useState<ReplyVoices>({});
  const historyVersion = useRef(0);
  const [away, setAway] = useState(false);
  const [recorded, setRecorded] = useState<Blob>();
  const [pendingText, setPendingText] = useState<boolean>();
  const wantsText = pendingText ?? journal.preferences.written_only;
  const allowVoice =
    data.profile.ai &&
    !wantsText &&
    !changing &&
    journal.initialized &&
    !journal.error;
  // Never reuse a previous account's URL or inject a target from the query string.
  const goal = journal.activeGoal?.goal;
  const goalId =
    (intent === "preparer" || intent === "bilan") &&
    journal.activeGoal?.id === search.get("goalId")
      ? journal.activeGoal?.id
      : undefined;
  function introduction() {
    if (intent === "commencer")
      return "Pour ta première leçon, tu peux demander au moniteur de te montrer comment t’installer et régler tes rétroviseurs. Qu’aimerais-tu savoir avant de commencer ?";
    if (intent === "revoir") {
      const target = journal.days.find((item) => item.date === date);
      return target
        ? `${summary(target).title} · ${frenchDate(target.date)}\nSur quel moment veux-tu revenir ?`
        : "Quelle situation veux-tu qu’on reprenne ensemble ?";
    }
    if (intent === "bilan")
      return goal
        ? `Ton objectif · ${goal}\nJe t’écoute.`
        : "Sur quel moment de ta leçon veux-tu faire le point ?";
    const past = pastLessonToConfirm(data, journal.days[0], today());
    if (past) {
      const question = `La leçon prévue le ${frenchDate(past)} a-t-elle eu lieu ?`;
      return goal ? `Ton objectif · ${goal}\n${question}` : question;
    }
    if (intent === "preparer")
      return goal
        ? `Ton objectif · ${goal}\nQu’aimerais-tu revoir avant la leçon ?`
        : "Que voudrais-tu travailler avec ton moniteur à ta prochaine leçon ?";
    return "Comment s’est passée ta dernière leçon ?";
  }
  async function changePreferences(patch: Partial<typeof journal.preferences>) {
    if (changing) return;
    setChanging(true);
    setPendingText(patch.written_only);
    try {
      if ((await journal.updatePreferences(patch)) && patch.written_only) {
        clearReplyAudio();
        setVoices({});
      }
    } finally {
      setChanging(false);
      setPendingText(undefined);
    }
  }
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
  const [limited, setLimited] = useState(false);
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
  const waiting =
    !journal.initialized ||
    (configured === null && !error) ||
    quotas === undefined;
  const needsConsent = !data.profile.ai;
  const ready = !!enabled && !empty;
  const stop = !!notice?.stop;
  const firstQuota = messages.find(
    (m) => m.role === "assistant" && voices[m.id] === "quota",
  )?.id;

  useEffect(() => {
    const request = new AbortController();
    function checkHash() {
      setLegacyPreparation(location.hash === "#preparation");
    }
    checkHash();
    window.addEventListener("hashchange", checkHash, {
      signal: request.signal,
    });
    const signal = request.signal;
    let mountedHistory = false;
    async function readHistory() {
      if (sending.current) return;
      const version = ++historyVersion.current;
      try {
        const queued = await reads?.take("/api/chat", userId);
        if (signal.aborted || version !== historyVersion.current) return;
        const response =
          queued ??
          (await fetch("/api/chat", {
            headers: { "x-student": userId },
            signal,
            cache: "no-store",
          }));
        if (signal.aborted || version !== historyVersion.current) return;
        if (!response.ok) {
          checkSession(response);
          throw new Error();
        }
        const history: {
          conversationId: string;
          messages: ChatMessage[];
          configured: boolean;
          voices?: ReplyVoices;
        } = await response.json();
        if (signal.aborted || version !== historyVersion.current) return;
        if (history.conversationId !== userId) throw new Error();
        // Keep only authorized session blobs. Private clips are owned by their
        // bubble and released as soon as the corresponding turn disappears.
        const offers = history.voices ?? {};
        clearReplyAudio(
          new Set(
            Object.keys(offers).filter(
              (id) => offers[id] === "cached" || offers[id] === "session",
            ),
          ),
        );
        setVoices(offers);
        setConfigured(history.configured);
        const firstRead = !mountedHistory;
        mountedHistory = true;
        setMessages((current) => {
          if (firstRead) return history.messages;
          // Do not discard a local dictation, unsaved exchange or interrupted
          // response while updating access after a tab/account change.
          const local = new Set(
            current.filter((m) => m.local || m.uncertain).map((m) => m.id),
          );
          const saved = history.messages
            .filter((m) => !local.has(m.id))
            .map((m) => {
              const clip =
                m.role === "user"
                  ? current.find(
                      (prev) =>
                        prev.role === "user" &&
                        prev.id === m.id &&
                        prev.content === m.content,
                    )?.clip
                  : undefined;
              return clip ? { ...m, clip } : m;
            });
          return [...saved, ...current.filter((m) => local.has(m.id))];
        });
      } catch {
        if (signal.aborted || version !== historyVersion.current) return;
        if (!mountedHistory) {
          setConfigured(false);
          setError("Historique indisponible. Recharge la page pour réessayer.");
        }
      }
    }
    void readHistory();
    document.addEventListener(
      "visibilitychange",
      () => {
        if (!document.hidden) void readHistory();
      },
      { signal },
    );
    window.addEventListener("focus", readHistory, { signal });
    window.addEventListener(
      "paco-access-change",
      () => {
        setVoices({});
        void readHistory();
      },
      { signal },
    );
    return () => {
      request.abort();
      sending.current?.abort();
    };
  }, [userId, clearReplyAudio, reads]);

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
    if (log.firstElementChild) observer.observe(log.firstElementChild);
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
    setRecorded(undefined);
    requestAnimationFrame(() => writing.current?.focus());
  }

  function handleTranscript(transcript: string, clip?: Blob) {
    const text = [draft.trim(), transcript].filter(Boolean).join("\n");
    setDraft(text);
    setRetry(null);
    setError("");
    setNotice(null);
    setNewRequest(false);
    setRecorded(clip);
    // Only the explicit send action uses the edited transcript.
    requestAnimationFrame(() => writing.current?.focus());
  }

  async function ask(turn: Turn) {
    if (
      waiting ||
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
    const caution = voiceGuard(text);
    if (caution?.stop || caution?.rejected) {
      setNotice(caution);
      return;
    }
    if (data.profile.ai && !navigator.onLine) {
      setError(
        "Hors connexion. Ton message reste ici. Réessaie une fois en ligne.",
      );
      return;
    }
    setStarted(true);
    setRecorded(undefined);
    const stamp = new Date().toISOString();
    const controller = new AbortController();
    ++historyVersion.current;
    sending.current = controller;
    setPending(true);
    setLimited(false);
    const localOnly = !ready || turn.localOnly ? true : undefined;
    setRetry({ ...turn, localOnly });
    setNewRequest(false);
    setDraft("");
    setError("");
    setNotice(null);
    let answer = "";
    let voice: ReplyVoices[string] | undefined;
    const previousTurn = messages.filter((m) => m.id === id);
    function restore() {
      setMessages((previous) => [
        ...previous.filter((m) => m.id !== id),
        ...previousTurn,
      ]);
      setDraft(text);
      setRecorded(turn.clip);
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
          local: needsConsent || status === "interrupted",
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
    if (needsConsent) {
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
        body: JSON.stringify({
          id,
          text,
          conversationId: userId,
          localOnly,
          vocal: turn.clip ? true : undefined,
          intent: turn.intent,
          goalId: turn.goalId,
          date: turn.date,
        }),
        signal: controller.signal,
      });
      if (response.headers.get("content-type")?.includes("application/json")) {
        const result = await response.json();
        if (!response.ok) {
          restore();
          if (response.status === 429 && result.code === "quota") {
            // An older server may answer before the balance refresh. Only
            // retry this turn with an explicit tap, without another debit.
            setRetry({ ...turn, localOnly: true });
            setLimited(true);
          }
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
        if (result.limited) setLimited(true);
        answer = result.answer;
        voice = result.voice;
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
            if ("done" in event) {
              done = true;
              voice = event.voice;
            }
            // Keep the three dots while the server validates the final format.
            if ("delta" in event) answer += event.delta;
          }
        }
      }
      render("complete");
      if (voice) {
        const decision = voice;
        setVoices((prev) => ({ ...prev, [id]: decision }));
      }
      setDraft("");
      setRetry(null);
    } catch {
      if (controller.signal.aborted) return;
      render("interrupted");
      setDraft(text);
      setRecorded(turn.clip);
      setError(
        "Échange interrompu. Si une réponse a commencé, elle reste décomptée. Ton texte est conservé ici.",
      );
    } finally {
      sending.current = null;
      if (!controller.signal.aborted) {
        journal.refresh();
        journal.notifyOthers();
      }
      refreshBalances();
      setPending(false);
    }
  }

  function send() {
    if (dictating || changing || pending || draft.length > maxQuestion) return;
    const text = draft.trim();
    void ask(
      retry?.text === text
        ? retry
        : {
            id: crypto.randomUUID(),
            text,
            clip: recorded,
            intent,
            date,
            goalId,
          },
    );
  }

  const presence = waiting
    ? "Coach IA · Connexion…"
    : ready
      ? "Coach IA · En ligne"
      : empty
        ? "Coach IA · Limite atteinte"
        : "Coach IA · Mode limité";
  const sendingNow = draft.trim().length > 0;
  const microphone = data.profile.ai && !waiting && !pending && !stop;
  const introductionVisible =
    !waiting &&
    journal.initialized &&
    !started &&
    !error &&
    !stop &&
    (!!intent || !messages.length);
  const showConsent =
    introductionVisible && (needsConsent || !journal.preferences.journal);
  const optIn = (
    <div className={styles.optIn}>
      <p>
        Avec ton accord, Paco prépare des bilans modifiables et un objectif à
        partir de tes prochains récits. Si tu écoutes une réponse vocale, Paco
        la garde pour que tu puisses la réécouter sur tes appareils.
      </p>
      <button
        className="link"
        disabled={changing || !!journal.loading}
        onClick={() => changePreferences({ journal: true })}
      >
        Activer mes bilans
      </button>
      {journal.error && <p role="alert">{journal.error}</p>}
    </div>
  );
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
          setAway(!follow.current);
        }}
      >
        <div className={styles.thread}>
          {journal.initialized &&
            messages.map((m, i) => (
              <Bubble
                key={m.id + m.role}
                message={m}
                previous={messages[i - 1]}
                generating={pending && m === lastMessage}
                voice={!stop && allowVoice ? voices[m.id] : undefined}
                showQuota={!stop && allowVoice && m.id === firstQuota}
                onQuota={() =>
                  setVoices((prev) => ({ ...prev, [m.id]: "quota" }))
                }
                onReview={
                  stop || m.status === "pending" || m.local
                    ? undefined
                    : () => review({ id: m.id, text: m.content })
                }
                onRetry={
                  !needsConsent && !pending && !stop && !draft && !dictating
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
          {introductionVisible && (
            <Bubble
              message={{
                id: "welcome",
                role: "assistant",
                status: "complete",
                content: introduction(),
              }}
            />
          )}
          {showConsent &&
            (needsConsent ? (
              <div className={styles.optIn}>
                <p>
                  Sans ton accord, les échanges restent sur cette page, en mode
                  limité.
                </p>
                <button className="link" onClick={() => setInfo(true)}>
                  Activer l’aide IA de Paco
                </button>
              </div>
            ) : (
              optIn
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
              <Link
                prefetch={false}
                onNavigate={() => reads?.navigate("/app/progression")}
                href={suiviPath}
                className="link"
              >
                mon suivi
              </Link>
              .
            </p>
          )}
        </div>
      </div>
      {!stop && (
        <footer className={styles.footer}>
          {away && (
            <button
              className={styles.jump}
              type="button"
              aria-label="Aller au dernier message"
              onClick={() => {
                follow.current = true;
                setAway(false);
                if (last.current)
                  last.current.scrollTop = last.current.scrollHeight;
              }}
            >
              <ArrowDown size={20} aria-hidden />
            </button>
          )}
          <div className={styles.controls}>
            {error && <p role="alert">{error}</p>}
            {needsConsent && !showConsent && (
              <p>
                Sans accord, ce message reste sur cette page.{" "}
                <button className="link" onClick={() => setInfo(true)}>
                  Activer l’aide IA de Paco
                </button>
              </p>
            )}
            {(empty || limited) && (
              <p role="status">
                Limite de réponses IA atteinte. Tu peux continuer en mode
                limité, sans utiliser de question.
              </p>
            )}
            {newRequest && ready && (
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
                  onChange={(event) => {
                    setDraft(event.target.value);
                    if (!event.target.value.trim()) setRecorded(undefined);
                  }}
                />
              </div>
              {microphone ? (
                <Voice
                  quotas={quotas}
                  hasDraft={!!draft}
                  onActive={setDictating}
                  onText={handleTranscript}
                  chat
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
                    changing || waiting || pending || draft.length > maxQuestion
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
            <ActivatePaco initiallyOpen onActivated={() => setInfo(false)} />
          ) : !enabled ? (
            <p>
              Paco répond en mode limité, sans utiliser de question IA. Une
              transcription de ta voix utilise une dictée.
            </p>
          ) : null}
          {!needsConsent && quotas?.replyAudio === false && (
            <p>
              Paco répond par écrit pour le moment.
              {aiReady(quotas.transcribe) &&
                " Tu peux toujours dicter tes messages."}
            </p>
          )}
          <label>
            <input
              type="checkbox"
              checked={wantsText}
              disabled={changing || journal.loading || pending}
              onChange={(e) =>
                changePreferences({ written_only: e.currentTarget.checked })
              }
            />{" "}
            Réponses écrites uniquement
          </label>
          <small>
            Activer cette option efface les vocaux de Paco enregistrés et
            désactive les appels.
            {quotas?.replyAudio !== false && (
              <>
                {" "}
                Tu peux toujours dicter tes messages si la transcription est
                disponible. Quand Paco propose un vocal, tu peux lire le texte
                gratuitement. Seule la première écoute utilise ton solde de
                vocaux, sans décompter de minute d’appel. En mode session,
                l’audio disparaît au rechargement.
              </>
            )}
          </small>
          {!needsConsent && !journal.preferences.journal
            ? optIn
            : journal.error && <p role="alert">{journal.error}</p>}
          {voiceEnabled && allowVoice && !stop && !pending && !dictating && (
            <CallButton
              onText={(summary) => {
                setInfo(false);
                if (summary)
                  setDraft((previous) =>
                    [previous, summary].filter(Boolean).join("\n"),
                  );
                requestAnimationFrame(() => writing.current?.focus());
              }}
            />
          )}

          {enabled && (
            <>
              {empty && quotas && (
                <p role="status">{exhaustedMessage(quotas.chat)}</p>
              )}
              <p>
                Une réponse IA utilise une question et chaque transcription de
                ta voix utilise une dictée. Seul le texte de ta dictée reste
                dans ton historique.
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
