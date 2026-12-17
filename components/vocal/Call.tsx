import { useState, useRef, useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { offer } from "@/lib/billing/offer";
import { parisTime } from "@/lib/billing/presentation";
import { useRouter } from "next/navigation";
import Image from "next/image";
import {
  AudioLines,
  Captions,
  Check,
  ExternalLink,
  Hand,
  LockKeyhole,
  MessageCircle,
  Mic,
  MicOff,
  NotebookPen,
  ParkingCircle,
  PencilLine,
  Phone,
  PhoneOff,
  Send,
  Timer,
  X,
} from "lucide-react";

import { useStudent } from "@/components/Student";
import { CallTransport } from "@/lib/vocal/client";
import type { Target, VoiceCard, VoiceInfo } from "@/lib/vocal/types";
import type { CallProps } from "./CallButton";
import VoiceReview from "./VoiceReview";
import { useCall } from "./useCall";
import ui from "./call.module.css";

type Session = ReturnType<typeof useCall>[2];
type Actions = { write: (text?: string) => void; close: () => void };
const modes = {
  question: "Poser une question",
  debrief: "Débriefer ma leçon",
  exam: "M’entraîner à l’oral",
  exercise: "Revoir ma correction",
  video: "Parler de la vidéo",
};
const used = {
  question: "ta boîte de vitesses",
  debrief: "ta boîte de vitesses et ton objectif en cours s’il existe",
  exam: "ta boîte de vitesses et trois questions d’examen vérifiées",
  exercise: "le thème et la correction de ton exercice",
  video: "le thème et le passage que tu viens de regarder",
};
const states = {
  ready: "Appeler Paco",
  connecting: "Connexion",
  speaking: "Paco parle",
  listening: "Je t’écoute",
  thinking: "Paco réfléchit",
  lost: "Connexion perdue",
  ended: "Appel terminé",
};
function clock(seconds: number) {
  const pair = (value: number) => String(value).padStart(2, "0");
  return pair(Math.floor(seconds / 60)) + ":" + pair(seconds % 60);
}
function Portrait() {
  return (
    <Image
      src="/monmono/paco-complice.webp"
      unoptimized
      loading="eager"
      width={1122}
      height={1402}
      alt=""
    />
  );
}

function Credit({ info }: { info: VoiceInfo }) {
  return (
    <section className={ui.credit} aria-label="Temps disponible">
      <div>
        <span className={ui.kicker}>
          <Timer size={15} /> Ton solde vocal
        </span>
        <strong>
          {Math.floor(info.remaining / 60)} min{" "}
          {String(info.remaining % 60).padStart(2, "0")} s
        </strong>
        <p>{info.label}</p>
        {info.remaining > 0 &&
          info.remaining * 5 <=
            (info.limit ??
              (info.plan === "free" ? offer.free : offer.premium)) && (
            <small>Tu as utilisé au moins 80 % du temps d’appel.</small>
          )}
        {info.renewal && (
          <small>Solde jusqu’au {parisTime(info.renewal)} (Paris)</small>
        )}
      </div>
      <Portrait />
    </section>
  );
}

function Prepare({
  call,
  choose,
  target,
  write,
  close,
}: Actions & {
  call: Session;
  target: Target;
  choose?: (mode: "question" | "debrief") => void;
}) {
  const { info, issue, accepted, consent, stationary, confirm } = call;
  const available =
    !!info?.available && call.ai && info.ai && info.maxSeconds > 0;
  return (
    <>
      <header className={ui.head}>
        <h2>Appeler Paco</h2>
        <button className={ui.close} onClick={close} aria-label="Fermer">
          <X />
        </button>
      </header>
      <div className={ui.scroll}>
        {issue && (
          <p role="alert" className={ui.notice}>
            {issue}
          </p>
        )}
        {info ? (
          <Credit info={info} />
        ) : (
          !issue && <p role="status">Vérification de ton solde…</p>
        )}
        {choose ? (
          <div
            className={ui.modes}
            role="group"
            aria-label="Choisir le mode de l’appel"
          >
            {(["question", "debrief"] as const).map((mode) => (
              <button
                key={mode}
                aria-pressed={mode === target.mode}
                onClick={() => {
                  if (target.mode !== mode) consent(false);
                  choose(mode);
                }}
              >
                {mode === "question" ? <MessageCircle /> : <NotebookPen />}{" "}
                {modes[mode]}
                {mode === target.mode && <Check size={18} />}
              </button>
            ))}
          </div>
        ) : (
          <p className={ui.selected}>
            <AudioLines size={21} />
            {modes[target.mode]}
          </p>
        )}
        {info?.mode === "mock" && (
          <p className={ui.mock}>Simulation locale · Aucun appel réel</p>
        )}
        {info?.message && (
          <p role="status" className={ui.notice}>
            {info.message}
          </p>
        )}

        {info && !info.ai && (
          <a className={ui.link} href="/app/parametres">
            Modifier mes préférences IA
          </a>
        )}
        {available && (
          <>
            {(info.maxSeconds < info.remaining || info.maxSeconds <= 90) && (
              <p className={ui.notice}>
                Cet appel est limité à {clock(info.maxSeconds)}. Commence par
                ton point le plus important.
              </p>
            )}
            <div className={ui.warning}>
              <ParkingCircle size={23} />
              Utilise Paco uniquement quand tu es stationné en sécurité
            </div>
            <div className={ui.privacy}>
              <p>
                <b>Paco est une IA.</b>{" "}
                {info.mode === "mock" ? "En mode réel, " : ""}Vercel AI Gateway
                transmet ta voix à OpenAI pour la transcription. Si nécessaire,
                OpenAI prépare la réponse avec {used[target.mode]} et jusqu’à
                trois échanges récents. ElevenLabs reçoit seulement la réponse
                de Paco à lire. Évite les noms et coordonnées.
              </p>
              <details>
                <summary>
                  <LockKeyhole size={15} /> Mes données vocales
                </summary>
                <p>
                  Mon Mono conserve la durée de l’appel. L’audio et la
                  transcription complète ne sont pas enregistrés dans ton suivi.
                  La conservation chez Vercel, OpenAI et ElevenLabs dépend de
                  leurs réglages. Tu peux retirer ton accord dans les
                  paramètres.
                </p>
                <a
                  href="/confidentialite#paco-vocal"
                  target="_blank"
                  rel="noreferrer"
                >
                  Lire la notice <ExternalLink size={14} />
                </a>
              </details>
            </div>
            <div className={ui.checks}>
              <label>
                <input
                  type="checkbox"
                  checked={accepted}
                  onChange={(e) => consent(e.target.checked)}
                />
                J’accepte le traitement vocal par Vercel, OpenAI et ElevenLabs.
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={stationary}
                  onChange={(e) => confirm(e.target.checked)}
                />
                Je confirme que je ne conduis pas.
              </label>
            </div>
          </>
        )}
      </div>
      <footer className={ui.foot}>
        {available && (
          <button
            className={ui.start}
            disabled={!accepted || !stationary}
            onClick={() => void call.start(target)}
          >
            <Phone size={20} /> Démarrer l’appel
          </button>
        )}
        <button className={ui.text} onClick={() => write()}>
          <PencilLine size={17} /> Continuer à l’écrit
        </button>
      </footer>
    </>
  );
}

function Transcript({ turns }: { turns: Session["turns"] }) {
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = log.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [turns]);
  return (
    <div
      ref={log}
      className={ui.log}
      role="log"
      tabIndex={0}
      aria-label="Transcription de l’appel"
    >
      {!turns.length && <p>Les répliques apparaîtront ici.</p>}
      {turns.map((t) => (
        <p key={t.role + t.id} className={t.role === "agent" ? ui.paco : ui.me}>
          <b>{t.role === "agent" ? "Paco" : "Moi"}</b>{" "}
          {t.interrupted ? <em>Réplique interrompue</em> : t.text}
        </p>
      ))}
    </div>
  );
}

function Cards({ cards }: { cards: VoiceCard[] }) {
  return cards.map((card, i) => (
    <section key={i} className={ui.card}>
      <strong>{card.question}</strong>
      <p>{card.answer}</p>
      {card.url.startsWith("https://") && (
        <a href={card.url} target="_blank" rel="noreferrer">
          {card.source} <ExternalLink size={14} />
        </a>
      )}
    </section>
  ));
}

function Simulation({ call }: { call: Session }) {
  const [value, set] = useState("");
  const off = call.muted || call.state === "connecting";
  return (
    <form
      className={ui.sim}
      onSubmit={(e) => {
        e.preventDefault();
        if (!value.trim() || off) return;
        call.input(value.trim());
        set("");
      }}
    >
      <label htmlFor="paco-test-input">Parole simulée</label>
      <div>
        <input
          id="paco-test-input"
          autoComplete="off"
          disabled={off}
          value={value}
          maxLength={1200}
          onChange={(e) => set(e.target.value)}
          placeholder="Saisis une réplique…"
        />
        <button
          disabled={off || !value.trim()}
          aria-label="Envoyer la réplique"
        >
          <Send size={18} />
        </button>
      </div>
    </form>
  );
}

function Live({
  call,
  target,
  wave,
}: {
  call: Session;
  target: Target;
  wave: React.Ref<HTMLDivElement>;
}) {
  const [log, toggle] = useState(false);
  const { state, muted, turns, cards } = call;
  const speaking = state === "speaking",
    connecting = state === "connecting";
  const status = muted && state === "listening" ? "Micro coupé" : states[state];
  const last = turns.findLast((t) => t.role === "agent" && !t.interrupted);
  return (
    <>
      <header className={ui.activeHead}>
        <div>
          <span className={ui.kicker}>
            {call.info?.mode === "mock" ? "Simulation locale" : "Paco · IA"}
          </span>
          <b>{modes[target.mode]}</b>
        </div>
        <div role="timer" className={ui.timer}>
          <span>Durée {clock(call.elapsed)}</span>
          <b>Reste {clock(call.left)}</b>
        </div>
      </header>
      <div className={ui.scroll}>
        <div className={ui.stage} data-small={log || cards.length > 0}>
          <div className={ui.portrait}>
            <Portrait />
          </div>
          <div
            ref={wave}
            className={ui.wave}
            data-active={speaking}
            aria-hidden="true"
          >
            {[8, 16, 24, 12, 22, 32, 14, 28, 21, 12, 18, 8].map((h, i) => (
              <i
                key={i}
                style={{ height: h, animationDelay: -i * 0.19 + "s" }}
              />
            ))}
          </div>
          <h2 aria-live="polite">{status}</h2>
          {muted && state !== "listening" && <b>Micro coupé</b>}
          {call.info?.mode !== "mock" && !muted && state === "listening" && (
            <p>Parle jusqu’à 15 secondes, puis fais une pause.</p>
          )}
          {call.left > 0 && call.left <= 30 && (
            <p role="status">Moins de 30 secondes. On termine ensemble.</p>
          )}
        </div>
        <div className={ui.tools}>
          <button aria-pressed={log} onClick={() => toggle(!log)}>
            <Captions size={18} />
            {log ? "Masquer" : "Afficher"} la transcription
          </button>
          {speaking && (
            <button onClick={() => call.interrupt()}>
              <Hand size={17} />
              Interrompre Paco
            </button>
          )}
        </div>
        {log ? (
          <Transcript turns={turns} />
        ) : (
          last && (
            <p className={ui.paco} aria-live="polite">
              {last.text}
            </p>
          )
        )}
        {call.info?.mode === "mock" && <Simulation call={call} />}
        {!!cards.length && (
          <div aria-live="polite">
            <Cards cards={cards.slice(-1)} />
          </div>
        )}
      </div>
      <footer className={ui.controls}>
        <button disabled={connecting} onClick={() => call.toggleMute()}>
          <span>{muted ? <MicOff /> : <Mic />}</span>
          {muted ? "Rouvrir" : "Couper"} le micro
        </button>
        <button className={ui.hangup} onClick={() => call.end()}>
          <span>
            <PhoneOff />
          </span>
          Raccrocher
        </button>
        <button
          onClick={() =>
            call.end("Micro coupé. Tu peux reprendre ton échange à l’écrit.")
          }
        >
          <span>
            <PencilLine />
          </span>
          Passer à l’écrit
        </button>
      </footer>
    </>
  );
}

function Summary({
  lines,
  onText,
}: {
  lines: string[];
  onText?: (text: string) => void;
}) {
  // Extract only first/last learner points, never an unfinished answer or
  // a suggestion from the coach. Editing this local recap changes no lesson.
  const [recap, edit] = useState(() =>
    Array.from(new Set([lines[0], lines.at(-1)])).join("\n"),
  );
  return (
    <section className={ui.summary}>
      <label htmlFor="vocal-recap">Ce que je veux retenir</label>
      <p>
        Les premiers et derniers points de ta question, avec tes mots.
        Corrige-les si besoin.
      </p>
      <textarea
        id="vocal-recap"
        rows={4}
        value={recap}
        onChange={(e) => edit(e.target.value)}
      />
      {onText && (
        <button
          className={ui.start}
          disabled={!recap.trim()}
          onClick={() => onText(recap.trim())}
        >
          Ajouter à mon brouillon
        </button>
      )}
    </section>
  );
}

function Result({
  call,
  target,
  close,
  write,
  review,
  canAppend,
}: Actions & {
  call: Session;
  target: Target;
  review: (lines: string[]) => void;
  canAppend: boolean;
}) {
  const [edits, set] = useState(() =>
    call.turns
      .filter((t) => t.role === "user" && !t.interrupted)
      .map((t) => t.text),
  );
  const [summary, see] = useState(false);
  const lines = edits.map((t) => t.trim()).filter(Boolean);
  const guided = target.mode === "debrief";
  const canReview = guided && lines.length > 0;
  return (
    <>
      <header className={ui.head}>
        <h2>{states[call.state]}</h2>
        <button className={ui.close} onClick={close} aria-label="Fermer">
          <X />
        </button>
      </header>
      <div className={ui.scroll}>
        <p className={ui.selected}>
          <MicOff size={20} />
          Micro coupé · Durée {clock(call.elapsed)}
        </p>
        {call.issue && (
          <p role="status" className={ui.notice}>
            {call.issue}
          </p>
        )}
        {call.stop ? (
          <div role="alert" className={ui.notice}>
            {call.stop.text}
            {call.stop.source && (
              <p>
                <a target="_blank" rel="noreferrer" href={call.stop.source.url}>
                  Source officielle
                </a>
              </p>
            )}
          </div>
        ) : (
          <>
            {guided && edits.length > 0 ? (
              <>
                <div>
                  <h3>Vérifie tes mots</h3>
                  <p>
                    Corrige ou efface une phrase. Seuls tes propos serviront à
                    préparer ton bilan. Rien n’est encore enregistré.
                  </p>
                </div>
                {edits.map((text, i) => (
                  <label className={ui.phrase} key={i}>
                    Ma phrase {i + 1}
                    <textarea
                      rows={2}
                      value={text}
                      onChange={(e) =>
                        set(
                          edits.map((old, j) =>
                            j === i ? e.target.value : old,
                          ),
                        )
                      }
                    />
                  </label>
                ))}
              </>
            ) : !lines.length ? (
              <p>Aucune phrase à reprendre. Tu peux continuer à l’écrit.</p>
            ) : (
              <p>
                Rien n’a été ajouté à ton suivi. Tu peux relire l’échange avant
                de revenir à l’écrit.
              </p>
            )}
            {!guided &&
              !!lines.length &&
              (summary ? (
                <Summary lines={lines} onText={canAppend ? write : undefined} />
              ) : (
                <button className={ui.start} onClick={() => see(true)}>
                  Voir la synthèse
                </button>
              ))}
            {call.turns.length > 0 && (
              <details>
                <summary>Relire la transcription</summary>
                <Transcript turns={call.turns} />
              </details>
            )}
            <Cards cards={call.cards} />
            {call.spent &&
              call.state === "ended" &&
              (target.mode === "question" || target.mode === "debrief") && (
                <button
                  className="secondary"
                  onClick={() => (canReview ? review(lines) : write())}
                >
                  Continuer par écrit
                </button>
              )}
          </>
        )}
      </div>
      <footer className={ui.foot}>
        {!call.stop && (
          <>
            {guided && (
              <button
                className={ui.start}
                disabled={!canReview}
                onClick={() => review(lines)}
              >
                <NotebookPen size={19} /> Relire mon bilan
              </button>
            )}
            <button
              className={ui.text}
              onClick={() => (canReview ? review(lines) : write())}
            >
              Continuer à l’écrit
            </button>
          </>
        )}
        <button className={ui.text} onClick={close}>
          {guided && !call.stop ? "Abandonner" : "Fermer l’appel"}
        </button>
      </footer>
    </>
  );
}

function Frame({
  children,
  escape,
  step,
}: {
  children: ReactNode;
  escape: () => void;
  step: string;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = modal.current!;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.showModal();
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
    };
  }, []);
  useEffect(() => {
    modal.current?.focus({ preventScroll: true });
  }, [step]);
  return createPortal(
    <dialog
      className={ui.frame}
      ref={modal}
      aria-label="Appeler Paco"
      onCancel={(e) => {
        e.preventDefault();
        escape();
      }}
    >
      {children}
    </dialog>,
    document.body,
  );
}

export default function Call({
  close,
  target,
  draft,
  onText,
}: CallProps & { close: () => void }) {
  const { userId, data } = useStudent();
  const router = useRouter();
  const [mode, pick] = useState<"question" | "debrief">("question");
  const [review, check] = useState<string[]>();
  const [media, wave, call] = useCall(userId, data.profile.ai);
  const subject = target ?? { mode };
  const step = review ? "review" : call.live ? "live" : call.state;
  function write(text?: string) {
    close();
    if (onText) onText(text);
    else router.push(subject.mode === "debrief" ? "/app/debrief" : "/app/paco");
  }
  return (
    <Frame escape={() => (call.live ? call.end() : close())} step={step}>
      <CallTransport ref={media} onEvent={call.event} />
      {review ? (
        <div className="student">
          <div className={ui.review + " stack"}>
            <h2>Relire mon bilan</h2>
            <VoiceReview lines={review} draft={draft} onClose={close} />
          </div>
        </div>
      ) : call.state === "ready" ? (
        <Prepare
          call={call}
          target={subject}
          choose={target ? undefined : pick}
          close={close}
          write={write}
        />
      ) : call.live ? (
        <Live call={call} wave={wave} target={subject} />
      ) : (
        <Result
          call={call}
          target={subject}
          close={close}
          write={write}
          review={check}
          canAppend={!!onText}
        />
      )}
    </Frame>
  );
}
