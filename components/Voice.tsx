"use client";

import { useEffect, useRef, useState } from "react";
import { Mic, Square, Trash2 } from "lucide-react";
import {
  PacoBalance,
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

type Dictation = {
  quotas: ReturnType<typeof usePacoQuotas>;
  onText: (text: string) => void;
  onActive?: (active: boolean) => void;
};
export function Voice({ onText, onActive, quotas }: Dictation) {
  const { data, userId } = useStudent();
  if (!data.profile.ai) return null;
  return (
    <RecordVoice
      key={userId}
      quotas={quotas}
      onText={onText}
      onActive={onActive}
      userId={userId}
    />
  );
}

function RecordVoice({
  quotas,
  onText,
  onActive,
  userId,
}: Dictation & { userId: string }) {
  const exhausted =
    quotaReached(quotas?.transcribe) || quotas?.transcribe.configured !== true;
  const [limits, setLimits] = useState<AudioLimits | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<{ blob: Blob; id: string } | null>(null);
  const playback = useRef<HTMLAudioElement>(null);
  const capture = useRef<Capture | null>(null);
  const controller = useRef<AbortController | null>(null);
  const transcription = useRef<AbortController | null>(null);
  useEffect(() => {
    onActive?.(pending || recording || !!clip);
    return () => onActive?.(false);
  }, [pending, recording, clip, onActive]);

  useEffect(() => {
    const api = new AbortController();
    controller.current = api;
    fetch("/api/transcribe", {
      headers: { "x-student": userId },
      signal: api.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        setLimits(await response.json());
      })
      .catch(() => {
        if (!api.signal.aborted)
          setError("Transcription indisponible. Tu peux écrire ton récit.");
      });
    return () => {
      api.abort();
      close(capture.current);
    };
  }, [userId]);

  useEffect(() => {
    if (!clip || !playback.current) return;
    const url = URL.createObjectURL(clip.blob);
    // The audio element only receives the object URL for its own clip.
    const player = playback.current;
    player.src = url;
    return () => {
      player.pause();
      player.removeAttribute("src");
      player.load();
      URL.revokeObjectURL(url);
    };
  }, [clip]);

  function finish() {
    close(capture.current);
    capture.current = null;
    setPending(false);
    setRecording(false);
    setSeconds(0);
  }

  async function record() {
    if (exhausted || !limits || pending || recording) return;
    setError("");
    setPending(true);
    const signal = controller.current?.signal;
    let stream: MediaStream | undefined;
    try {
      const permission = await acquireMicrophone(
        navigator.mediaDevices,
        window.MediaRecorder,
      );
      if (!permission.ok) {
        finish();
        setError(permission.message);
        return;
      }
      const { mimeType } = permission;
      stream = permission.stream;
      if (signal?.aborted) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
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
        if (parts.length)
          setClip({
            blob: new Blob(parts, { type: recorder.mimeType }),
            id: crypto.randomUUID(),
          });
        else setError("Aucun son enregistré. Réessaie ou écris ton récit.");
      };
      recorder.start(250);
      setPending(false);
      setRecording(true);
    } catch {
      stream?.getTracks().forEach((track) => track.stop());
      finish();
      setError(
        "Micro inaccessible. Vérifie ton autorisation ou écris ton récit.",
      );
    }
  }

  async function send() {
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
        onText(reply.text);
        setClip(null);
      } else setError(reply.error || "Transcription indisponible.");
    } catch {
      if (!signal.aborted)
        setError("Transcription interrompue. Réessaie ou écris ton récit.");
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
                Gateway. Mon Mono ne garde pas le son. Les prestataires ont
                leurs propres règles de conservation. Tu pourras corriger le
                texte.
              </p>
              <button
                type="button"
                className="secondary"
                disabled={pending}
                onClick={record}
              >
                <Mic size={18} />
                {pending ? "Autorisation…" : "Enregistrer un vocal"}
              </button>
            </>
          )}
          {recording && (
            <div className="row">
              <span className="tw:font-bold tw:text-red-800" role="timer">
                ● Enregistrement · {seconds} s
              </span>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  const recorder = capture.current?.recorder;
                  if (recorder?.state === "recording") recorder.stop();
                }}
              >
                <Square size={16} /> Arrêter
              </button>
              <button type="button" className="secondary" onClick={finish}>
                Annuler
              </button>
            </div>
          )}
          {clip && (
            <>
              <audio
                controls
                aria-label="Écouter mon vocal"
                ref={playback}
                className="tw:w-full"
              />
              <small>
                La transcription utilise une dictée. Une question ou une analyse
                demandée ensuite se décompte séparément. Tes minutes d’appel
                restent intactes.
              </small>
              <div className="row">
                <button
                  type="button"
                  className="secondary"
                  disabled={pending || exhausted}
                  onClick={send}
                >
                  {pending ? "Transcription…" : "Transcrire avec OpenAI"}
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    transcription.current?.abort();
                    transcription.current = null;
                    setPending(false);
                    setClip(null);
                    setError("");
                    if (pending) refreshBalances();
                  }}
                >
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
