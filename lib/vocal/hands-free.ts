import { utterance } from "./utterance";
import type { Target, VoiceCard } from "./types";

// Resume in the user's click, before permissions or a network round-trip.
// The call owner also aborts this preparation on denial or late permission.
export async function prepareAudio(signal: AbortSignal) {
  signal.throwIfAborted();
  const audio = new AudioContext();
  signal.addEventListener("abort", () => void audio.close().catch(() => {}), {
    once: true,
  });
  await Promise.all([
    audio.resume(),
    audio.audioWorklet.addModule("/paco-microphone-v1.js"),
  ]);
  signal.throwIfAborted();
  if (audio.state !== "running" || audio.sampleRate < 16000)
    throw Error("AUDIO");
  return audio;
}

export type Exchange = { user: string; answer: string };
export type SpokenReply = Exchange & {
  audio: string;
  stop?: boolean;
  finish?: boolean;
  card?: VoiceCard;
};

export async function ask(
  session: { id: string; userId: string },
  target: Target,
  file: Blob,
  history: Exchange[],
  signal: AbortSignal,
): Promise<SpokenReply> {
  const form = new FormData();
  form.set("id", session.id);
  form.set("key", crypto.randomUUID());
  form.set("target", JSON.stringify(target));
  form.set("history", JSON.stringify(history));
  form.set("file", file, "parole.wav");
  const reply = await fetch("/api/voice/turn", {
    method: "POST",
    headers: { "x-student": session.userId },
    body: form,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
  });
  if (!reply.ok) throw Error("VOICE_TURN");
  const data = await reply.json();
  if (
    typeof data.user !== "string" ||
    typeof data.answer !== "string" ||
    typeof data.audio !== "string" ||
    data.audio.length > 2000000
  )
    throw Error("VOICE_TURN");
  return data;
}

// Receive only fully segmented utterances. Pause the input while waiting for
// the reply and during playback to avoid echo, overlapping turns and retries.
export function handsFree(
  audio: AudioContext,
  stream: MediaStream,
  signal: AbortSignal,
  onSpeech: (clip: Blob) => void,
  onVolume: (volume: number) => void,
  lost: () => void,
) {
  const mic = audio.createMediaStreamSource(stream);
  const processor = new AudioWorkletNode(audio, "paco-microphone", {
    channelCount: 1,
    channelCountMode: "explicit",
    numberOfOutputs: 0,
  });
  const detector = utterance();
  const speaker = audio.createAnalyser();
  speaker.fftSize = 512;
  const samples = new Float32Array(speaker.fftSize);
  speaker.connect(audio.destination);
  let epoch = 0,
    listening = false;
  let playback: AudioBufferSourceNode | undefined;
  let meter: ReturnType<typeof setInterval> | undefined;
  function listen(enabled: boolean) {
    if (signal.aborted) return;
    detector.reset();
    listening = enabled;
    processor.port.postMessage(enabled ? ++epoch : 0);
  }
  function interrupt() {
    clearInterval(meter);
    if (!playback) return;
    playback.onended = null;
    playback.stop();
    playback.disconnect();
    playback = undefined;
    onVolume(0);
  }
  async function play(
    base64: string,
    turn: AbortSignal,
    start: () => void,
    end: () => void,
  ) {
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const buffer = await audio.decodeAudioData(bytes.buffer);
    if (turn.aborted || signal.aborted) return;
    if (audio.state !== "running") throw Error("AUDIO");
    playback = audio.createBufferSource();
    playback.buffer = buffer;
    playback.connect(speaker);
    playback.onended = () => {
      interrupt();
      if (!turn.aborted && !signal.aborted) end();
    };
    playback.start();
    meter = setInterval(() => {
      speaker.getFloatTimeDomainData(samples);
      let energy = 0;
      for (const sample of samples) energy += sample * sample;
      onVolume(Math.min(1, Math.sqrt(energy / samples.length) * 7));
    }, 70);
    start();
  }
  signal.addEventListener(
    "abort",
    () => {
      interrupt();
      detector.reset();
      mic.disconnect();
      processor.port.close();
      processor.disconnect();
      speaker.disconnect();
    },
    { once: true },
  );
  audio.addEventListener(
    "statechange",
    () => {
      if (!signal.aborted && audio.state !== "running") lost();
    },
    { signal },
  );
  processor.onprocessorerror = lost;
  processor.port.onmessage = ({ data }) => {
    if (signal.aborted || !listening || data.epoch !== epoch || document.hidden)
      return;
    const clip = detector.push(data.frame);
    if (clip) {
      listen(false);
      onSpeech(clip);
    }
  };
  mic.connect(processor);
  return { listen, interrupt, play };
}
