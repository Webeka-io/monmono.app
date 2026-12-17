import { useState, useRef, useEffect, useEffectEvent } from "react";
import { exhausted } from "@/lib/billing/invites";
import { prepareAudio } from "@/lib/vocal/hands-free";
import { stopNotice } from "@/lib/ai/stop";
import type {
  Target,
  VoiceCard,
  VoiceInfo,
  VoiceStart,
} from "@/lib/vocal/types";
import {
  prepareMicrophone,
  type CallHandle,
  type CallEvent,
} from "@/lib/vocal/client";

type State = Extract<CallEvent, { type: "state" }>["state"];
type Turn = Extract<CallEvent, { type: "turn" }>["turn"];
type Run = {
  gate: AbortController;
  seconds: number;
  stream?: MediaStream;
  id?: string;
  connected?: number;
  deadline?: number;
  concluding?: boolean;
  timer?: number;
  ping?: number;
  timeout?: number;
  media: CallHandle;
};

const offline =
  "Connexion interrompue. Vérifie ton réseau ou continue à l’écrit.";
class Denied extends Error {}

async function request<T>(
  user: string,
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const reply = await fetch("/api/voice/session", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    keepalive: body.action === "finish",
    headers: { "Content-Type": "application/json", "x-student": user },
    body: JSON.stringify(body),
    signal,
  });
  const result = await reply.json();
  if (!reply.ok)
    throw new Denied(result.message || "L’appel est indisponible.");
  return result;
}

export function useCall(user: string, ai: boolean) {
  const [info, setInfo] = useState<VoiceInfo>();
  const [spent, setSpent] = useState(false);
  const [state, setState] = useState<State | "ready">("ready");
  const [issue, warn] = useState("");
  const [accepted, consent] = useState(false);
  const [stationary, confirm] = useState(false);
  const [muted, mute] = useState(false);
  const [elapsed, time] = useState(0);
  const [left, remaining] = useState(0);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [cards, show] = useState<VoiceCard[]>([]);
  const [stop, alert] = useState<ReturnType<typeof stopNotice>>(null);
  const ref = useRef<CallHandle>(null);
  const wave = useRef<HTMLDivElement>(null);
  const current = useRef<Run | null>(null);
  const live = state !== "ready" && state !== "ended" && state !== "lost";

  function finish(id: string, check = false) {
    // Only the server accounts for connected seconds. Never send local timers or audio.
    void request<{ ok: true }>(user, { action: "finish", id })
      .then(async (result) => {
        if (!check || !result.ok || document.hidden) return;
        const settled = await request<VoiceInfo>(user, { action: "read" });
        if (!current.current && exhausted(settled)) setSpent(true);
      })
      .catch(() => {});
  }

  function end(reason = "", next: "ended" | "lost" | "ready" = "ended") {
    const run = current.current;
    if (!run) return;
    current.current = null;
    if (run.connected !== undefined) {
      const seconds = Math.min(
        run.seconds,
        Math.floor((performance.now() - run.connected) / 1000),
      );
      time(seconds);
      if (seconds === run.seconds && !reason)
        reason = "Le temps de cet appel est écoulé.";
    }
    run.gate.abort();
    clearInterval(run.timer);
    clearTimeout(run.ping);
    clearTimeout(run.timeout);
    run.stream?.getTracks().forEach((track) => track.stop());
    if (run.id)
      finish(
        run.id,
        next === "ended" &&
          run.connected !== undefined &&
          info?.plan === "free",
      );
    run.media.end();
    setState(next);
    warn(reason);
  }

  async function heartbeat(run: Run, action: "connect" | "heartbeat") {
    if (current.current !== run) return;
    try {
      const result = await request<{ ok: true; seconds: number }>(
        user,
        { action, id: run.id },
        AbortSignal.any([run.gate.signal, AbortSignal.timeout(7000)]),
      );
      if (current.current !== run) return;
      if (!result.ok || !Number.isFinite(result.seconds)) throw Error();
      run.deadline = Math.min(
        run.deadline!,
        performance.now() + result.seconds * 1000,
      );
      if (result.seconds <= 0) {
        remaining(0);
        end("Le temps de cet appel est écoulé.");
      } else {
        run.ping = window.setTimeout(
          () => void heartbeat(run, "heartbeat"),
          5000,
        );
      }
    } catch (e) {
      if (current.current === run)
        end(
          e instanceof Denied ? e.message : offline,
          e instanceof Denied ? "ended" : "lost",
        );
    }
  }

  async function connected(run: Run) {
    if (run.connected !== undefined || !run.id || current.current !== run)
      return false;
    clearTimeout(run.timeout);
    run.connected = performance.now();
    const began = run.connected;
    run.deadline = began + run.seconds * 1000;
    const confirmation = heartbeat(run, "connect");
    const tick = () => {
      if (current.current !== run) return;
      const now = performance.now();
      time(Math.min(run.seconds, Math.floor((now - began) / 1000)));
      const n = Math.max(0, Math.ceil((run.deadline! - now) / 1000));
      remaining(n);
      if (n === 0) end("Le temps de cet appel est écoulé.");
      else if (n <= 30 && !run.concluding) {
        run.concluding = true;
        run.media.conclude();
      }
    };
    run.timer = window.setInterval(tick, 200);
    tick();
    await confirmation;
    return current.current === run;
  }

  function event(e: CallEvent) {
    const run = current.current;
    if (!run) return;
    switch (e.type) {
      case "connected":
        void connected(run);
        break;
      case "stop":
        alert(e.notice);
        end();
        break;
      case "finished":
        end(e.message);
        break;
      case "unavailable":
        end(
          "Paco ne peut pas répondre à l’oral pour le moment. Tu peux reprendre à l’écrit.",
        );
        break;
      case "state":
        if (e.state === "lost") end(offline, "lost");
        else if (e.state === "ended") end();
        else setState(e.state);
        break;
      case "muted":
        mute(e.value);
        break;
      case "volume":
        wave.current?.style.setProperty(
          "--level",
          String(Math.max(0, Math.min(e.value, 1))),
        );
        break;
      case "card":
        show((list) =>
          list.some(
            (c) => c.question === e.card.question && c.answer === e.card.answer,
          )
            ? list
            : [...list, e.card],
        );
        break;
      case "turn": {
        if (e.turn.role === "user") {
          const notice = stopNotice(e.turn.text);
          if (notice) {
            alert(notice);
            end();
            return;
          }
        }
        // A corrected final event stays at its original place in the exchange.
        setTurns((list) => {
          const match = (t: Turn) =>
            t.id === e.turn.id && t.role === e.turn.role;
          return list.some(match)
            ? list.map((t) => (match(t) ? e.turn : t))
            : [...list, e.turn];
        });
        break;
      }
    }
  }

  async function start(target: Target) {
    if (
      !ref.current ||
      current.current ||
      !ai ||
      !accepted ||
      !stationary ||
      !info?.available ||
      state !== "ready"
    )
      return;
    if (!navigator.onLine || document.hidden) {
      warn(offline);
      return;
    }
    const run: Run = {
      gate: new AbortController(),
      media: ref.current,
      seconds: 0,
    };
    current.current = run;
    warn("");
    setState("connecting");
    mute(false);
    remaining(info.maxSeconds);
    run.timeout = window.setTimeout(
      () =>
        end(
          "La connexion prend trop de temps. Réessaie ou continue à l’écrit.",
          "ready",
        ),
      45000,
    );
    try {
      // Called in the click itself. A rejected or cancelled microphone request never opens a session.
      const [stream, audio] = await Promise.all([
        prepareMicrophone(run.gate.signal),
        info.mode === "mock" ? undefined : prepareAudio(run.gate.signal),
      ]);
      if (current.current !== run) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      run.stream = stream;
      if (!stream.getAudioTracks().some((t) => t.readyState === "live"))
        throw Error();
      // Keep reading a late reply even if the dialog closed, to release any reservation.
      const data = await request<VoiceStart>(user, {
        action: "start",
        target,
        key: crypto.randomUUID(),
        consent: true,
        stationary: true,
      });
      if (current.current !== run) {
        finish(data.id);
        return;
      }
      run.id = data.id;
      if (
        !Number.isInteger(data.seconds) ||
        data.seconds <= 0 ||
        data.seconds !== info.maxSeconds ||
        data.mode !== info.mode
      ) {
        end(
          "Les conditions de l’appel ont changé. Rouvre la préparation pour vérifier ton solde.",
          "ready",
        );
        return;
      }
      run.seconds = data.seconds;
      remaining(data.seconds);
      run.media.start({
        mock: data.mode === "mock",
        mode: target.mode,
        stream,
        context: data.context,
        token: data.token,
        direct:
          audio && !data.token
            ? { audio, target, confirm: () => connected(run) }
            : undefined,
        seconds: data.seconds,
        userId: user,
        id: data.id,
      });
    } catch (e) {
      if (current.current !== run) return;
      end(
        e instanceof Denied
          ? e.message
          : !run.stream
            ? "Micro inaccessible. Vérifie l’autorisation du navigateur ou continue à l’écrit."
            : "L’appel n’a pas pu démarrer. Vérifie ta connexion ou continue à l’écrit.",
        "ready",
      );
    }
  }

  const shutdown = useEffectEvent((reason: string, lost = false) =>
    end(reason, lost ? "lost" : "ended"),
  );
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    request<VoiceInfo>(user, { action: "read" }, signal)
      .then((i) => {
        if (!signal.aborted) setInfo(i);
      })
      .catch((e) => {
        if (!signal.aborted)
          warn(
            e instanceof Denied
              ? e.message
              : "Solde indisponible. Tu peux continuer à l’écrit.",
          );
      });
    const hide = () =>
      shutdown("L’appel s’est arrêté quand tu as quitté l’écran.");
    const revoke = () => {
      shutdown("L’autorisation vocale a été retirée.");
      consent(false);
      confirm(false);
      setInfo(undefined);
      warn("L’autorisation vocale a été retirée.");
    };
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) hide();
      },
      { signal },
    );
    document.addEventListener("freeze", hide, { signal });
    window.addEventListener("pagehide", hide, { signal });
    window.addEventListener("popstate", hide, { signal });
    window.addEventListener("offline", () => shutdown(offline, true), {
      signal,
    });
    window.addEventListener("paco-vocal-revoke", revoke, { signal });
    return () => {
      controller.abort();
      shutdown("");
    };
  }, [user]);
  useEffect(() => {
    if (!ai) shutdown("Les échanges avec l’IA ont été désactivés.");
  }, [ai]);
  return [
    ref,
    wave,
    {
      accepted,
      consent,
      stationary,
      confirm,
      ai,
      interrupt: () => ref.current?.interrupt(),
      input: (value: string) => ref.current?.input(value),
      toggleMute: () => ref.current?.mute(!muted),
      info,
      state,
      live,
      issue,
      start,
      end,
      event,
      muted,
      elapsed,
      left,
      turns,
      cards,
      stop,
      spent,
    },
  ] as const;
}
