"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import type { VoiceConversation } from "@elevenlabs/react";
import type { VoiceCard, VoiceContext, Target } from "./types";
import { ask, handsFree, type Exchange } from "./hands-free";
import type { VoiceNotice } from "./guard";
import { stopNotice } from "../ai/stop";
import { transcript, type CallTurn } from "./turns";
import { opening, simulation } from "./mock";

export type { CallTurn };
export type CallState =
  "connecting" | "listening" | "thinking" | "speaking" | "lost" | "ended";
export type CallEvent =
  | { type: "state"; state: CallState }
  | { type: "connected" }
  | { type: "stop"; notice: NonNullable<ReturnType<typeof stopNotice>> }
  | { type: "finished"; message: string }
  | { type: "unavailable" }
  | { type: "turn"; turn: CallTurn }
  | { type: "card"; card: VoiceCard }
  | { type: "volume"; value: number }
  | { type: "muted"; value: boolean };
export type CallSettings = {
  mock: boolean;
  stream: MediaStream;
  mode: string;
  greeting?: string;
  token?: string;
  direct?: {
    audio: AudioContext;
    target: Target;
    confirm(): Promise<boolean>;
  };
  context?: VoiceContext;
  seconds: number;
  userId: string;
  id: string;
};
export type CallHandle = {
  start(settings: CallSettings): void;
  interrupt(): void;
  mute(muted: boolean): void;
  input(text: string): void;
  conclude(): void;
  end(): void;
};
type Send = (event: CallEvent) => void;

function release(stream: MediaStream) {
  for (const track of stream.getTracks()) track.stop();
}
export async function prepareMicrophone(signal: AbortSignal) {
  if (
    signal.aborted ||
    document.hidden ||
    !navigator.mediaDevices?.getUserMedia
  )
    throw Error("MIC_UNAVAILABLE");
  const stream = await navigator.mediaDevices.getUserMedia({
    video: false,
    audio: {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });
  if (
    signal.aborted ||
    document.hidden ||
    !stream.getTracks().some((t) => t.readyState !== "ended")
  ) {
    release(stream);
    throw Error("MIC_CANCELLED");
  }
  signal.addEventListener("abort", () => release(stream), { once: true });
  return stream;
}

async function guard(
  options: CallSettings,
  text: string,
  signal: AbortSignal,
): Promise<VoiceNotice | null> {
  const response = await fetch("/api/voice/session", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
    headers: {
      "content-type": "application/json",
      "x-student": options.userId,
    },
    body: JSON.stringify({ action: "guard", id: options.id, text }),
  });
  if (!response.ok) throw Error();
  const data = await response.json();
  if (data.guard !== null && typeof data.guard?.text !== "string")
    throw Error();
  return data.guard;
}

// Un objet par appel. Aucun marqueur de conversation ou contenu dans le stockage Web.
export function beginCall(options: CallSettings, send: Send) {
  const { mock, mode, seconds, stream, context = {} } = options;
  const abort = new AbortController();
  const { signal } = abort;
  const tracks = stream.getTracks();
  let active = false,
    muted = false,
    serial = 0,
    sequence = 0;
  let real: VoiceConversation | undefined;
  let media: ReturnType<typeof handsFree> | undefined;
  const history: Exchange[] = [];
  let pending: AbortController | undefined;
  let phase: CallState = "connecting";
  let deadline: ReturnType<typeof setTimeout>;
  let animation: ReturnType<typeof setInterval> | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const emit = (event: CallEvent) => {
    if (!signal.aborted) send(event);
  };
  const state = (next: CallState) => {
    phase = next;
    emit({ type: "state", state: next });
  };
  const lines = transcript((turn) => emit({ type: "turn", turn }));
  const card = (card: VoiceCard) => emit({ type: "card", card });
  const reply = simulation(mode, context, card);
  function close(reason: "lost" | "ended" = "ended") {
    if (signal.aborted) return;
    abort.abort();
    pending?.abort();
    history.length = 0;
    clearTimeout(deadline);
    clearTimeout(timer);
    clearInterval(animation);
    release(stream);
    if (real) void real.endSession().catch(() => {});
    send({ type: "state", state: reason });
  }
  function lost() {
    close("lost");
  }
  const controls: Omit<CallHandle, "start"> = {
    end: () => close(),
    mute(value) {
      if (signal.aborted || !active) return;
      muted = value;
      for (const track of tracks) track.enabled = !value;
      real?.setMicMuted(value);
      media?.listen(!value && phase === "listening");
      emit({ type: "muted", value });
    },
    interrupt() {
      if (signal.aborted || !active) return;
      pending?.abort();
      serial++;
      clearTimeout(timer);
      if (phase === "speaking" || phase === "thinking") {
        lines.interrupt();
        media?.interrupt();
        media?.listen(!muted);
        real?.setVolume({ volume: 0 });
        real?.sendUserActivity();
        emit({ type: "volume", value: 0 });
        state("listening");
      }
    },
    input(raw) {
      const text = raw.trim();
      if (
        signal.aborted ||
        !mock ||
        !active ||
        muted ||
        !text ||
        text.length > 1200
      )
        return;
      controls.interrupt();
      if (/^\[(?:bruit|silence)\]$/i.test(text)) {
        if (/bruit/i.test(text))
          speak("Je n’ai pas bien entendu. Tu peux répéter au calme ?");
        return;
      }
      lines.message({ message: text, role: "user", event_id: ++sequence });
      if (signal.aborted) return;
      const notice = stopNotice(text);
      if (notice) {
        close();
        return;
      }
      state("thinking");
      const key = serial;
      pending = new AbortController();
      void guard(options, text, pending.signal)
        .then((result) => {
          if (signal.aborted || key !== serial) return;
          if (result?.stop) {
            close();
            return;
          }
          timer = setTimeout(() => speak(reply(text, result)), 300);
        })
        .catch(() => {
          if (!signal.aborted && key === serial) lost();
        });
    },
    conclude() {
      if (signal.aborted || !active) return;
      const prompt =
        "On termine ici. Note une question à poser à ton moniteur avant la prochaine leçon.";
      if (mock) {
        if (phase === "listening") speak(prompt);
      } else
        real?.sendContextualUpdate(
          "Il reste au plus 30 secondes. Conclus en une phrase sans relancer.",
        );
    },
  };
  function speak(text: string) {
    if (signal.aborted) return;
    state("speaking");
    lines.message({ message: text, role: "agent", event_id: ++sequence });
    emit({ type: "volume", value: 0.65 });
    timer = setTimeout(
      () => {
        lines.completed();
        emit({ type: "volume", value: 0 });
        state("listening");
      },
      Math.min(6000, Math.max(2600, text.length * 45)),
    );
  }
  function connected() {
    if (signal.aborted || active) return;
    active = true;
    clearTimeout(deadline);
    deadline = setTimeout(() => close(), seconds * 1000);
    emit({ type: "connected" });
    state("listening");
  }
  state("connecting");
  if (
    !Number.isSafeInteger(seconds) ||
    seconds <= 0 ||
    document.hidden ||
    !tracks.length ||
    tracks.some((t) => t.readyState === "ended")
  ) {
    lost();
    return controls;
  }
  deadline = setTimeout(lost, 20000);
  window.addEventListener("offline", lost, { signal });
  window.addEventListener("pagehide", () => close(), { signal });
  window.addEventListener("paco-vocal-revoke", () => close(), { signal });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) close();
    },
    { signal },
  );
  if (mock) {
    if (
      !["localhost", "127.0.0.1"].includes(location.hostname) ||
      options.token
    ) {
      lost();
      return controls;
    }
    for (const track of tracks)
      track.addEventListener?.("ended", lost, { signal });
    timer = setTimeout(() => {
      connected();
      if (signal.aborted) return;
      if (mode === "exercise" && context.cards?.[0]) card(context.cards[0]);
      speak(options.greeting ?? opening(mode, context));
    }, 250);
  } else if (options.direct) {
    for (const track of tracks)
      track.addEventListener("ended", lost, { signal });
    void connectDirect().catch(lost);
  } else void connectReal().catch(lost);
  return controls;

  async function connectDirect() {
    const direct = options.direct!;
    if (
      options.token ||
      direct.target.mode !== mode ||
      direct.audio.state !== "running"
    )
      throw Error();
    let nextTurn = 0;
    media = handsFree(
      direct.audio,
      stream,
      signal,
      (clip) => {
        pending = new AbortController();
        const turn = pending.signal;
        state("thinking");
        // Avoid hitting the server's 3-second throttle after a quick
        // interruption or an unrecognised utterance. Never retry a turn.
        timer = setTimeout(
          () => {
            if (signal.aborted || turn.aborted) return;
            nextTurn = performance.now() + 3400;
            void respond(clip, direct.target, turn).catch(() => {
              if (signal.aborted || turn.aborted) return;
              emit({ type: "unavailable" });
              close();
            });
          },
          Math.max(0, nextTurn - performance.now()),
        );
      },
      (value) => emit({ type: "volume", value }),
      lost,
    );
    if (!(await direct.confirm()) || signal.aborted) return lost();
    connected();
    if (mode === "exercise" && context.cards?.[0]) card(context.cards[0]);
    // The opening question appears on screen without a billable voice request.
    lines.message({
      message: opening(mode, context),
      role: "agent",
      event_id: ++sequence,
    });
    lines.completed();
    media.listen(!muted);
  }

  async function respond(clip: Blob, target: Target, turn: AbortSignal) {
    const {
      user,
      answer,
      audio,
      stop,
      finish,
      card: source,
    } = await ask(options, target, clip, history, turn);
    if (signal.aborted || turn.aborted) return;
    const notice = stopNotice(user);
    if (stop || notice) {
      emit({ type: "stop", notice: notice ?? { stop: true, text: answer } });
      close();
      return;
    }
    if (finish) {
      emit({ type: "finished", message: answer });
      close();
      return;
    }
    const resume = () => {
      lines.completed();
      state("listening");
      media?.listen(!muted);
    };
    if (!user && !answer && !audio) {
      lines.message({
        message: "Je n’ai pas bien entendu. Tu peux répéter ?",
        role: "agent",
        event_id: ++sequence,
      });
      resume();
      return;
    }
    if (!user) throw Error();
    lines.message({ message: user, role: "user", event_id: ++sequence });
    if (source) card(source);
    if (!answer || !audio) throw Error();
    await media!.play(
      audio,
      turn,
      () => {
        state("speaking");
        lines.message({ message: answer, role: "agent", event_id: ++sequence });
      },
      () => {
        // Do not feed an interrupted suggestion back to the coach as spoken.
        history.push({
          user: user.slice(0, 600),
          answer: answer.slice(0, 400),
        });
        if (history.length > 3) history.shift();
        resume();
      },
    );
  }

  async function connectReal() {
    if (!options.token || !window.RTCPeerConnection) throw Error();
    // Le SDK ne prend pas de MediaStream préexistant. Libérer le précontrôle
    // avant sa capture WebRTC et conserver uniquement le périphérique choisi.
    const inputDeviceId = tracks[0].getSettings().deviceId;
    release(stream);
    const { Conversation } = await import("@elevenlabs/react");
    if (signal.aborted) return;
    const call = await Conversation.startSession({
      conversationToken: options.token,
      connectionType: "webrtc",
      textOnly: false,
      inputDeviceId,
      useWakeLock: false,
      stripAudioTags: true,
      dynamicVariables: {
        mode,
        context: JSON.stringify({
          gearbox: context.gearbox,
          goal: context.goal,
          topic: context.topic,
          passage: context.passage,
          questions: context.cards?.map((c) => c.question),
        }),
        seconds,
      },
      onConnect: connected,
      onDisconnect: ({ reason }) =>
        close(reason === "error" ? "lost" : "ended"),
      onError: lost,
      onGuardrailTriggered: () => close(),
      onModeChange: ({ mode: next }) => {
        if (!active || signal.aborted) return;
        if (next === "speaking") real?.setVolume({ volume: 1 });
        else lines.completed();
        state(next);
      },
      onInterruption: () => {
        lines.interrupt();
        state("listening");
      },
      onAgentResponseCorrection: lines.correction,
      onMessage: (message) => {
        if (signal.aborted) return;
        lines.message(message);
        if (message.role === "user") {
          if (stopNotice(message.message)) close();
          else state("thinking");
        }
      },
    });
    if (signal.aborted) {
      await call.endSession();
      return;
    }
    real = call;
    if (muted) call.setMicMuted(true);
    animation = setInterval(() => {
      emit({
        type: "volume",
        value: Math.max(0, Math.min(1, call.getOutputVolume())),
      });
    }, 80);
  }
}

export function CallTransport({
  ref,
  onEvent,
}: {
  ref: Ref<CallHandle>;
  onEvent: Send;
}) {
  const active = useRef<ReturnType<typeof beginCall> | null>(null);
  const listener = useRef(onEvent);
  useEffect(() => {
    listener.current = onEvent;
  }, [onEvent]);
  useEffect(
    () => () => {
      active.current?.end();
      active.current = null;
    },
    [],
  );
  useImperativeHandle(
    ref,
    () => ({
      start(options) {
        active.current?.end();
        active.current = beginCall(options, (event) => listener.current(event));
      },
      mute: (value) => active.current?.mute(value),
      interrupt: () => active.current?.interrupt(),
      input: (text) => active.current?.input(text),
      conclude: () => active.current?.conclude(),
      end: () => active.current?.end(),
    }),
    [],
  );
  return null;
}
