"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { FilePenLine, Mic, Pause, Play, Square, Trash2, X } from "lucide-react";
import styles from "./Voice.module.css";
import {
  PacoBalance,
  exhaustedMessage,
  quotaReached,
  refreshBalances,
  type usePacoQuotas,
} from "./PacoBalance";
import { useStudent } from "@/components/Student";
import { acquireMicrophone } from "@/lib/ai/microphone";
import type { AudioLimits } from "@/lib/ai/audio";

type Capture = {
  recorder: MediaRecorder;
  stream: MediaStream;
  stopTimer: number;
  counter: number;
};

function close(capture: Capture | null) {
  if (!capture) return;
  const { recorder, stream, counter, stopTimer } = capture;
  recorder.onstop = recorder.onerror = recorder.ondataavailable = null;
  window.clearInterval(counter);
  window.clearTimeout(stopTimer);
  if (recorder.state !== "inactive") recorder.stop();
  stream.getTracks().forEach((track) => {
    track.onended = null;
    track.stop();
  });
}

let owner: AbortController | null = null;
type Dictation = {
  oral?: boolean;
  quotas: ReturnType<typeof usePacoQuotas>;
  onText: (text: string, clip?: Blob) => void;
  onActive?: (active: boolean) => void;
  chat?: boolean;
  hasDraft?: boolean;
};
export function Voice(props: Dictation) {
  const { data, userId } = useStudent();
  if (!data.profile.ai) return null;
  return <RecordVoice key={userId} {...props} userId={userId} />;
}

function useClip(clip?: Blob) {
  const playback = useRef<HTMLAudioElement>(null);
  const source = useRef<{ clip: Blob; url: string } | null>(null);
  const attach = useCallback((blob: Blob) => {
    const audio = playback.current;
    if (!audio || source.current?.clip === blob) return;
    if (source.current) URL.revokeObjectURL(source.current.url);
    const url = URL.createObjectURL(blob);
    source.current = { clip: blob, url };
    audio.src = url;
  }, []);
  useEffect(() => {
    // Recorded or already received audio can be inspected before playback.
    // Neither this effect nor the seek control requests a new clip.
    if (clip) attach(clip);
  }, [clip, attach]);
  useEffect(() => {
    const audio = playback.current;
    return () => {
      audio?.pause();
      audio?.removeAttribute("src");
      audio?.load();
      if (source.current) URL.revokeObjectURL(source.current.url);
      source.current = null;
    };
  }, []);
  function applySpeed(speed: number) {
    const audio = playback.current;
    if (!audio) return false;
    try {
      audio.playbackRate = speed;
      return audio.playbackRate === speed;
    } catch {
      return false;
    }
  }
  return { playback, attach, applySpeed };
}

type PlayerProps = { clip: Blob; label: string };

function NativeVoicePlayer({ clip, label }: PlayerProps) {
  const { playback } = useClip(clip);
  return (
    <audio
      controls
      controlsList="nodownload"
      aria-label={label}
      ref={playback}
      className="tw:block tw:w-full"
    />
  );
}

const silent = Array<number>(36).fill(0);
const durations = new WeakMap<Blob, number>();
const waveforms = new WeakMap<Blob, Promise<number[]>>();

// MediaRecorder WebM files can omit their duration. Decode locally once for
// the preview and the sent bubble, keeping only the levels and elapsed time.
function waveform(clip: Blob) {
  const cached = waveforms.get(clip);
  if (cached) return cached;
  const levels = clip
    .arrayBuffer()
    .then(async (bytes) => {
      const decoder = new OfflineAudioContext(1, 1, 16000);
      const audio = await decoder.decodeAudioData(bytes);
      durations.set(clip, audio.duration);
      const samples = audio.getChannelData(0);
      const span = samples.length / silent.length;
      const values = silent.map((_, i) => {
        let sum = 0;
        const end = Math.floor((i + 1) * span);
        for (let j = Math.floor(i * span); j < end; j++) sum += samples[j] ** 2;
        return Math.sqrt(sum / span);
      });
      const peak = Math.max(0.001, ...values);
      return values.map((value) => Math.sqrt(value / peak));
    })
    .catch(() => silent);
  waveforms.set(clip, levels);
  return levels;
}

function clock(seconds: number) {
  return (
    Math.floor(seconds / 60) +
    ":" +
    String(Math.floor(seconds % 60)).padStart(2, "0")
  );
}

function pauseOthers(except?: HTMLAudioElement) {
  for (const player of document.querySelectorAll<HTMLAudioElement>(
    "audio[data-vocal]",
  ))
    if (player !== except && !player.paused) player.pause();
}

function Bars({ levels, played = 0 }: { levels: number[]; played?: number }) {
  return (
    <span className={styles.bars} aria-hidden>
      {levels.map((level, index) => (
        <span
          key={index}
          style={{
            height: 3 + Math.round(21 * level),
            opacity: index < played * levels.length ? 1 : 0.46,
          }}
        />
      ))}
    </span>
  );
}

type Playback = {
  clip?: Blob;
  label: string;
  requestClip?: (signal: AbortSignal) => Promise<Blob>;
  consentId?: string;
  onUnavailable?: () => void;
};

// A pending fetch may complete after a tap on a different bubble. Attach the
// file, but let only the most recent explicit tap start playback.
let playbackIntent = 0;
const speeds = [1, 1.5, 2];
export function VoicePlayer({
  clip,
  label,
  requestClip,
  consentId,
  onUnavailable,
}: Playback) {
  const { playback, attach, applySpeed } = useClip(clip);
  const request = useRef<AbortController | null>(null);
  const validated = useRef(false);
  const isReply = !!requestClip;
  useEffect(() => {
    if (!isReply) return;
    const audio = playback.current;
    function leave() {
      ++playbackIntent;
      validated.current = false;
      audio?.pause();
    }
    function check() {
      if (document.hidden) leave();
    }
    window.addEventListener("blur", leave);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.removeEventListener("blur", leave);
      document.removeEventListener("visibilitychange", check);
    };
  }, [isReply, playback]);
  const [loading, setLoading] = useState(false);
  const [levels, setLevels] = useState(silent);
  const [duration, setDuration] = useState(
    () => (clip && durations.get(clip)) || 0,
  );
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [canSpeed, setCanSpeed] = useState(true);
  useEffect(() => {
    return () => {
      request.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!clip) return;
    let current = true;
    void waveform(clip).then((values) => {
      if (!current) return;
      setLevels(values);
      const measured = durations.get(clip);
      if (measured) setDuration(measured);
    });
    return () => {
      current = false;
    };
  }, [clip]);

  async function toggle() {
    const audio = playback.current;
    if (!audio || request.current || owner || document.hidden) return;
    const intent = ++playbackIntent;
    if (!audio.paused) return audio.pause();
    pauseOthers(audio);
    setFailed(false);
    // Pause/resume, seeking and Safari's second gesture always use the ready
    // file. A new play, including one from a session cache, rechecks rights.
    if (requestClip && !validated.current) {
      const controller = new AbortController();
      request.current = controller;
      setLoading(true);
      try {
        const source = await requestClip(controller.signal);
        if (controller.signal.aborted) return;
        attach(source);
        validated.current = intent === playbackIntent && !document.hidden;
      } catch {
        if (!controller.signal.aborted) onUnavailable?.();
        return;
      } finally {
        request.current = null;
        if (!controller.signal.aborted) setLoading(false);
      }
    } else if (clip) attach(clip);
    if (intent !== playbackIntent || document.hidden || owner || !audio.src)
      return;
    try {
      if (canSpeed && speed !== 1 && !applySpeed(speed)) setCanSpeed(false);
      await audio.play();
    } catch (error) {
      if (!audio.isConnected || intent !== playbackIntent) return;
      if (
        error instanceof DOMException &&
        error.name === "NotSupportedError" &&
        onUnavailable
      )
        onUnavailable();
      else setFailed(true);
    }
  }
  function changeSpeed() {
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    if (applySpeed(next)) setSpeed(next);
    else setCanSpeed(false);
  }
  const action = playing ? "Mettre en pause" : !clip ? "Écouter Paco" : label;
  const played = duration ? Math.min(1, position / duration) : 0;
  const total = duration ? clock(Math.max(1, Math.round(duration))) : "–:––";
  const rate = String(speed).replace(".", ",");
  return (
    <div className={styles.player} data-reply={!!requestClip}>
      <audio
        hidden
        data-vocal=""
        ref={playback}
        preload="metadata"
        onError={() => onUnavailable?.()}
        onDurationChange={({ currentTarget }) => {
          if (
            Number.isFinite(currentTarget.duration) &&
            currentTarget.duration > 0
          )
            setDuration(currentTarget.duration);
        }}
        onPlay={({ currentTarget }) => {
          pauseOthers(currentTarget);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          validated.current = false;
          setPlaying(false);
          setPosition(0);
        }}
        onTimeUpdate={({ currentTarget }) =>
          setPosition(currentTarget.ended ? 0 : currentTarget.currentTime)
        }
      />
      <button
        type="button"
        className={clip && !loading ? styles.play : styles.listen}
        aria-label={action}
        aria-describedby={!clip ? consentId : undefined}
        title={action}
        disabled={loading}
        onClick={toggle}
      >
        {playing ? (
          <Pause aria-hidden size={17} fill="currentColor" />
        ) : (
          <Play
            className={styles.playIcon}
            aria-hidden
            size={17}
            fill="currentColor"
          />
        )}
        {(!clip || loading) && (
          <span role="status">
            {loading ? "Préparation du vocal…" : "Écouter"}
          </span>
        )}
      </button>
      {!clip || loading ? (
        <span className={styles.neutral} aria-hidden />
      ) : (
        <>
          <div className={styles.track}>
            {levels === silent ? (
              <span className={styles.neutral} aria-hidden />
            ) : (
              <Bars levels={levels} played={played} />
            )}
            <span
              className={styles.cursor}
              aria-hidden
              style={{ left: played * 100 + "%" }}
            />
            <span className={styles.time} aria-hidden>
              {position > 0 ? clock(position) + " / " : ""}
              {total}
            </span>
            <input
              className={styles.seek}
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(duration, position)}
              disabled={!duration}
              aria-label="Position du vocal"
              aria-valuetext={clock(position) + " sur " + total}
              onChange={(e) => {
                const audio = playback.current;
                if (!audio) return;
                audio.currentTime = e.currentTarget.valueAsNumber;
                setPosition(audio.currentTime);
              }}
            />
          </div>
          {requestClip && canSpeed && (
            <button
              type="button"
              className={styles.speed}
              onClick={changeSpeed}
              aria-label={`Changer la vitesse de lecture, actuellement ${rate} fois`}
            >
              {rate}×
            </button>
          )}
        </>
      )}
      {failed && (
        <span className={styles.alert} role="alert">
          {requestClip
            ? "Vocal prêt. Appuie à nouveau pour l’écouter."
            : "Lecture impossible. Réessaie."}
        </span>
      )}
    </div>
  );
}

function RecordingMeter({ stream }: { stream: MediaStream }) {
  const [levels, setLevels] = useState(silent);
  useEffect(() => {
    let context: AudioContext | undefined;
    let timer: number | undefined;
    try {
      context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      timer = window.setInterval(() => {
        analyser.getByteTimeDomainData(samples);
        let peak = 0;
        for (const sample of samples)
          peak = Math.max(peak, Math.abs(sample - 128));
        setLevels((previous) => [...previous.slice(1), Math.sqrt(peak / 128)]);
      }, 90);
    } catch {
      // The timer and recording controls still work without Web Audio.
    }
    return () => {
      window.clearInterval(timer);
      void context?.close();
    };
  }, [stream]);
  return <Bars levels={levels} played={1} />;
}

function RecordVoice({
  oral,
  hasDraft,
  quotas,
  onText,
  onActive,
  chat,
  userId,
}: Dictation & { userId: string }) {
  const exhausted =
    quotaReached(quotas?.transcribe) || quotas?.transcribe.configured !== true;
  // No probing of an unavailable provider in the chat. The quota refresh
  // enables the same capability request if dictation becomes available.
  const skipLimits = !!chat && quotas?.transcribe.configured === false;
  const [limits, setLimits] = useState<AudioLimits | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [recording, setRecording] = useState<MediaStream | null>(null);
  const [reload, setReload] = useState(0);
  const asking = useRef<AbortController | null>(null);
  const compact = !!chat;
  const descriptionId = useId();
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; id: string } | null>(null);
  const capture = useRef<Capture | null>(null);
  const controller = useRef<AbortController | null>(null);
  const transcription = useRef<AbortController | null>(null);
  const active = pending || !!recording || !!clip;
  useEffect(() => {
    onActive?.(active);
    return () => onActive?.(false);
  }, [active, onActive]);

  useEffect(() => {
    if (!compact || !error || active) return;
    const timer = window.setTimeout(() => setError(""), 5000);
    return () => window.clearTimeout(timer);
  }, [active, compact, error]);

  useEffect(() => {
    if (skipLimits) return;
    const api = new AbortController();
    fetch("/api/transcribe", {
      headers: { "x-student": userId },
      signal: api.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const next = await response.json();
        if (!api.signal.aborted) setLimits(next);
      })
      .catch(() => {
        if (!api.signal.aborted && !compact)
          setError("Transcription indisponible. Tu peux écrire ton récit.");
      });
    return () => api.abort();
  }, [userId, compact, reload, skipLimits]);

  useEffect(() => {
    const api = new AbortController();
    controller.current = api;
    const cancel = () => {
      if (asking.current) finish();
      transcription.current?.abort();
      transcription.current = null;
      setPending(false);
      setClip(null);
    };
    const visibility = () => {
      if (document.hidden) cancel();
    };
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("pagehide", cancel);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pagehide", cancel);
      if (owner === asking.current) owner = null;
      asking.current?.abort();
      asking.current = null;
      api.abort();
      close(capture.current);
    };
  }, [userId, compact, reload]);

  function finish() {
    if (owner === asking.current) owner = null;
    asking.current?.abort();
    asking.current = null;
    close(capture.current);
    capture.current = null;
    setPending(false);
    setRecording(null);
    setSeconds(0);
  }

  async function record() {
    if (exhausted || !limits || pending || recording) return;
    if (owner || document.hidden)
      return setError("Une autre écoute est en cours.");
    document
      .querySelectorAll<HTMLMediaElement>("video,audio")
      .forEach((el) => el.pause());
    window.speechSynthesis?.cancel();
    setError("");
    setPending(true);
    ++playbackIntent;
    if (chat) pauseOthers();
    const request = new AbortController();
    owner = asking.current = request;
    const signal = controller.current?.signal;
    let stream: MediaStream | undefined;
    try {
      const permission = await acquireMicrophone(
        navigator.mediaDevices,
        window.MediaRecorder,
      );
      if (request.signal.aborted || signal?.aborted) {
        if (permission.ok)
          permission.stream.getTracks().forEach((track) => track.stop());
        return;
      }
      if (!permission.ok) {
        finish();
        setError(permission.message);
        return;
      }
      const { mimeType } = permission;
      stream = permission.stream;
      const recorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 64000,
      });
      const parts: Blob[] = [];
      let size = 0;
      const start = Date.now();
      const stopTimer = window.setTimeout(
        () => {
          if (recorder.state === "recording") recorder.stop();
        },
        limits.seconds * 1000 - 200,
      );
      const counter = window.setInterval(
        () => setSeconds(Math.floor((Date.now() - start) / 1000)),
        250,
      );
      capture.current = { recorder, stream, counter, stopTimer };
      const interrupted = () => {
        if (capture.current?.recorder !== recorder) return;
        finish();
        setError("Enregistrement interrompu. Réessaie ou écris ton récit.");
      };
      recorder.onerror = interrupted;
      for (const track of stream.getAudioTracks()) {
        if (track.readyState !== "live") return interrupted();
        track.onended = interrupted;
      }
      recorder.ondataavailable = ({ data }) => {
        size += data.size;
        if (size > limits.bytes) {
          finish();
          setError("Ce vocal est trop volumineux. Fais un essai plus court.");
        } else {
          if (data.size) parts.push(data);
          if (size === limits.bytes && recorder.state === "recording")
            recorder.stop();
        }
      };
      recorder.onstop = () => {
        if (
          !stream?.getAudioTracks().some((track) => track.readyState === "live")
        )
          return interrupted();
        finish();
        if (parts.length) {
          const blob = new Blob(parts, { type: recorder.mimeType });
          durations.set(blob, (Date.now() - start) / 1000);
          setClip({ blob, id: crypto.randomUUID() });
        } else setError("Aucun son enregistré. Réessaie ou écris ton récit.");
      };
      recorder.start(250);
      setPending(false);
      setRecording(stream);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      if (request.signal.aborted || signal?.aborted) return;
      finish();
      setError(
        "Micro inaccessible. Vérifie ton autorisation ou écris ton récit.",
      );
    }
  }

  async function transcribe() {
    if (
      exhausted ||
      !clip ||
      pending ||
      transcription.current ||
      !controller.current
    )
      return;
    setPending(true);
    setError("");
    ++playbackIntent;
    if (chat) pauseOthers();
    const form = new FormData();
    form.set("audio", clip.blob, "vocal");
    const request = new AbortController();
    transcription.current = request;
    const signal = AbortSignal.any([controller.current.signal, request.signal]);
    try {
      const res = await fetch("/api/transcribe", {
        method: "POST",
        headers: { "x-student": userId, "x-paco-request": clip.id },
        body: form,
        signal,
      });
      const reply = await res.json();
      if (signal.aborted) return;
      if (res.ok && typeof reply.text === "string" && reply.text.trim()) {
        onText(reply.text.trim(), chat ? clip.blob : undefined);
        setClip(null);
      } else {
        // Restore an existing draft immediately. Otherwise keep the recording
        // and its id for an explicit retry, or let the student discard it.
        if (chat && hasDraft) setClip(null);
        setError(
          reply.error ||
            "Transcription indisponible. Tu peux écrire ton récit.",
        );
      }
    } catch {
      if (!signal.aborted) {
        if (chat && hasDraft) setClip(null);
        setError("Transcription interrompue. Réessaie ou écris ton récit.");
      }
    } finally {
      form.delete("audio");
      if (transcription.current === request) {
        transcription.current = null;
        if (!signal.aborted) {
          refreshBalances();
          setPending(false);
        }
      }
    }
  }

  function stop() {
    const recorder = capture.current?.recorder;
    if (recorder?.state === "recording") recorder.stop();
  }

  function discard() {
    transcription.current?.abort();
    transcription.current = null;
    setPending(false);
    setClip(null);
    setError("");
    if (pending) refreshBalances();
  }

  if (chat) {
    const unavailable = exhausted || !limits;
    const reason =
      quotas?.transcribe.configured && quotaReached(quotas.transcribe)
        ? exhaustedMessage(quotas.transcribe)
        : "Transcription indisponible. Tu peux écrire à Paco.";
    const cancelLabel = pending
      ? "Annuler et effacer"
      : "Effacer et recommencer";
    if (!active)
      return (
        <div className={styles.slot}>
          <button
            type="button"
            className={styles.microphone}
            title={
              unavailable
                ? reason
                : oral
                  ? "Répondre à Paco"
                  : "Enregistrer un vocal"
            }
            aria-label={
              unavailable
                ? "Vocal indisponible"
                : oral
                  ? "Répondre à Paco"
                  : "Enregistrer un vocal"
            }
            aria-describedby={unavailable ? undefined : descriptionId}
            onClick={() => {
              if (unavailable) {
                setError(reason);
                refreshBalances();
                if (!limits) setReload((n) => n + 1);
              } else void record();
            }}
          >
            <Mic size={22} strokeWidth={2.25} aria-hidden />
          </button>
          {!unavailable && (
            <span hidden id={descriptionId}>
              À l’arrêt uniquement. OpenAI transcrit le vocal via Vercel AI
              Gateway. La transcription utilise une dictée et la réponse de Paco
              une question.
            </span>
          )}
          {error && (
            <span className={styles.alert} role="alert">
              {error}
            </span>
          )}
        </div>
      );
    return (
      <div className={styles.composer}>
        {clip ? (
          <>
            <button
              type="button"
              className={styles.tool}
              title={cancelLabel}
              aria-label={cancelLabel}
              onClick={discard}
            >
              <Trash2 size={20} aria-hidden />
            </button>
            {pending ? (
              <span className={styles.progress} role="status">
                Transcription…
              </span>
            ) : (
              <>
                <VoicePlayer clip={clip.blob} label="Écouter mon vocal" />
                <button
                  type="button"
                  className={styles.transcribe}
                  title="Transcrire et relire avant l’envoi"
                  aria-label="Transcrire et relire avant l’envoi"
                  disabled={exhausted}
                  onClick={() => transcribe()}
                >
                  <FilePenLine size={17} aria-hidden /> Transcrire
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className={styles.tool}
              aria-label="Annuler"
              title="Annuler"
              onClick={finish}
            >
              <X size={22} aria-hidden />
            </button>
            {recording ? (
              <>
                <span
                  className={styles.timer}
                  role="timer"
                  aria-label="Enregistrement"
                >
                  {clock(seconds)}
                </span>
                <RecordingMeter stream={recording} />
                <button
                  type="button"
                  className={styles.stop}
                  aria-label="Arrêter"
                  title="Arrêter"
                  onClick={stop}
                >
                  <Square size={17} fill="currentColor" aria-hidden />
                </button>
              </>
            ) : (
              <span className={styles.progress} role="status">
                Accès au micro…
              </span>
            )}
          </>
        )}
        {(error || exhausted) && (
          <span className={styles.alert} role="alert">
            {error || reason}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      {quotas && (limits || exhausted) && (
        <PacoBalance quotas={quotas} resource="transcribe" />
      )}
      {limits && (
        <>
          {!exhausted && !recording && !clip && (
            <>
              <p className="muted tw:text-sm">
                À l’arrêt uniquement. Enregistre jusqu’à {limits.seconds} s (
                {(limits.bytes / 1e6).toLocaleString("fr-FR")} Mo). À ta
                demande, OpenAI transcrit ton vocal en français via Vercel AI
                Gateway. Les prestataires ont leurs propres règles de
                conservation. Mon Mono ne garde pas le son. Tu pourras corriger
                le texte.
              </p>
              <button
                type="button"
                className="secondary"
                disabled={pending}
                onClick={record}
              >
                <Mic size={18} />
                {pending
                  ? "Autorisation…"
                  : oral
                    ? "Répondre à Paco"
                    : "Enregistrer un vocal"}
              </button>
            </>
          )}
          {recording && (
            <div className="row">
              <span className="tw:font-bold tw:text-red-800" role="timer">
                ● Enregistrement · {seconds} s
              </span>
              <button type="button" className="primary" onClick={stop}>
                <Square size={16} /> Arrêter
              </button>
              <button type="button" className="secondary" onClick={finish}>
                Annuler
              </button>
            </div>
          )}
          {clip && (
            <>
              <NativeVoicePlayer clip={clip.blob} label="Écouter mon vocal" />
              <small>
                La transcription utilise une dictée. Une question ou une analyse
                demandée ensuite se décompte séparément. Tes minutes d’appel
                restent intactes.
              </small>
              {pending && <span role="status">Transcription…</span>}
              <div className="row">
                <button
                  type="button"
                  className="secondary"
                  disabled={pending || exhausted}
                  onClick={() => transcribe()}
                >
                  Transcrire avec OpenAI
                </button>
                <button type="button" className="secondary" onClick={discard}>
                  <Trash2 size={16} />{" "}
                  {pending ? "Annuler et effacer" : "Effacer et recommencer"}
                </button>
              </div>
            </>
          )}
        </>
      )}
      {error && !exhausted && <p role="alert">{error}</p>}
    </div>
  );
}
