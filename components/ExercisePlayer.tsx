"use client";
import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import Image from "next/image";
import dynamic from "next/dynamic";
import { type Exercise, skills } from "@/lib/catalog";
import { guestKey, guestLifetime } from "@/lib/guest";
import { type Answer } from "@/lib/model";
// Keep both video launchers in the first bundle for mobile gesture policies.
// Only a successful guest may need the install instructions.
const Install = dynamic(() => import("./Install").then((m) => m.Install));

function useMedia(revision: number, film = false) {
  const title = useRef<HTMLHeadingElement>(null);
  const clip = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = clip.current;
    const dialog = title.current?.closest("dialog");
    if (dialog) dialog.scrollTop = 0;
    title.current?.focus({ preventScroll: !!dialog });
    if (el && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      el.muted = !film;
      el.play().catch(() => {
        el.controls = true;
      });
    }
    return () => el?.pause();
  }, [revision, film]);
  return { title, clip };
}
const wideScreen = "(min-aspect-ratio: 1/1)";

// Mounted only when the visitor opens the presentation.
export function Presentation() {
  const { title, clip } = useMedia(0, true);
  const [wide, setWide] = useState(() => matchMedia(wideScreen).matches);
  const media = wide
    ? "/monmono/presentation/paysage"
    : "/monmono/presentation/site";
  const resume = useRef<{
    time: number;
    playing: boolean;
    rate: number;
  } | null>(null);

  useEffect(() => {
    const screen = matchMedia(wideScreen);
    function switchFormat(event: MediaQueryListEvent) {
      const video = clip.current;
      if (!video) return;
      // Keep the original position even if the screen rotates again while loading.
      resume.current ??= {
        time: video.currentTime,
        playing: !video.paused && !video.ended,
        rate: video.playbackRate,
      };
      setWide(event.matches);
    }
    screen.addEventListener("change", switchFormat);
    return () => screen.removeEventListener("change", switchFormat);
  }, [clip]);

  return (
    <>
      <h2 tabIndex={-1} ref={title} id="dialog-title">
        Découvre Mon Mono
      </h2>
      <video
        ref={clip}
        playsInline
        controls
        preload="metadata"
        poster={media + ".webp"}
        src={media + ".mp4"}
        aria-labelledby="dialog-title"
        onLoadedMetadata={({ currentTarget: video }) => {
          const saved = resume.current;
          if (!saved) return;
          resume.current = null;
          video.currentTime = saved.time;
          video.playbackRate = saved.rate;
          if (saved.playing)
            video.play().catch(() => {
              /* Native controls remain available. */
            });
        }}
      >
        <track
          src="/monmono/presentation/paco.fr.vtt"
          kind="captions"
          label="Français"
          srcLang="fr"
        />
      </video>
    </>
  );
}

export function Film() {
  const { title, clip } = useMedia(0, true);
  return (
    <>
      <h2 tabIndex={-1} ref={title} className="hidden-title" id="dialog-title">
        Tu passes ? Le défi de Paco
      </h2>
      <video
        ref={clip}
        playsInline
        controls
        preload="metadata"
        poster="/monmono/poster.jpg"
        aria-label="Le défi de Paco sur la priorité au cycliste"
        src="/monmono/reel.mp4"
      >
        <track
          src="/monmono/reel.vtt"
          kind="captions"
          label="Français"
          srcLang="fr"
        />
      </video>
      <p className="caution">
        Les{" "}
        <a
          href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000041765693"
          target="_blank"
          rel="noreferrer"
        >
          135 €
        </a>{" "}
        correspondent au forfait dans ce cas précis. Le texte ne mentionne pas
        de retrait de points. Voir{" "}
        <a
          href="https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000039278135"
          target="_blank"
          rel="noreferrer"
        >
          Légifrance
        </a>
        .
      </p>
    </>
  );
}
type Props = {
  exercise: Exercise;
  afterCorrection?: (answer: Answer) => React.ReactNode;
  open?: (page: "film" | "examen" | "chiffre") => void;
  connected?: boolean;
  onAnswer?: (answer: Answer) => Promise<boolean>;
};
export function ExercisePlayer({
  exercise: x,
  open,
  connected,
  onAnswer,
  afterCorrection,
}: Props) {
  const [result, setResult] = useState<Answer | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const replay = useRef(0);
  const { title, clip } = useMedia(result ? 1 : 0);
  const bike = x.id === "cycliste";
  const card = x.type === "card";
  const correct = result?.choice === x.answer;
  const source = x.source && (
    <a
      className="source"
      href={x.source.url}
      target="_blank"
      rel="noopener noreferrer"
    >
      {x.source.title}
    </a>
  );
  async function submit(choice: number) {
    const answer = {
      id: crypto.randomUUID(),
      exercise_id: x.id,
      version: x.version,
      choice,
    };
    setError("");
    setResult(answer);
    if (onAnswer) await store(answer);
  }
  async function store(answer: Answer) {
    setSaving(true);
    try {
      if (!(await onAnswer!(answer))) throw Error();
      setError("");
    } catch {
      setError("Résultat non enregistré. Vérifie ta connexion.");
    } finally {
      setSaving(false);
    }
  }
  function keep() {
    try {
      localStorage.setItem(
        guestKey,
        JSON.stringify({ ...result, expires: Date.now() + guestLifetime }),
      );
      // Leave the advertising SDK document before opening the private space.
      location.assign(new URL("/api/session?result=1", location.origin));
    } catch {
      setError(
        "Le stockage du navigateur est bloqué. Autorise-le pour conserver ton résultat.",
      );
    }
  }
  return (
    <>
      <div className="eyebrow">
        {bike
          ? "Le défi de Paco"
          : card
            ? "À l’examen"
            : x.id === "chiffre"
              ? "Le chiffre"
              : skills[x.skill]}
      </div>
      <h2 ref={title} id="dialog-title" tabIndex={-1}>
        {result ? (correct ? "Bien joué !" : "Minute, je balise !") : x.title}
      </h2>
      {result ? (
        <>
          <div className={"result " + (correct ? "" : "missed")}>
            <Image
              sizes="160px"
              width={120}
              height={140}
              alt=""
              src={
                "/monmono/paco-" + (correct ? "complice" : "volant") + ".webp"
              }
            />
            <b>{x.correction}</b>
          </div>
          <p>{x.explanation}</p>
          {source}
          {onAnswer && !saving && !error && afterCorrection?.(result)}
          <div className="modal-actions">
            {open && (
              <button
                className="primary outline"
                onClick={() => open(bike ? "film" : "examen")}
              >
                {bike ? "Voir la correction vidéo" : "Découvrir l’épreuve"}
              </button>
            )}
            <button
              className="textbtn"
              disabled={saving}
              onClick={() => {
                setResult(null);
                setError("");
              }}
            >
              Rejouer
            </button>
            {open && (
              <button className="textbtn" onClick={keep}>
                Garder mon résultat avec Paco
              </button>
            )}
          </div>
          {correct && !onAnswer && connected === false && <Install guest />}
          {onAnswer && (
            <p role="status">
              {saving ? (
                "Enregistrement…"
              ) : error ? (
                <button className="link" onClick={() => store(result)}>
                  Réessayer l’enregistrement
                </button>
              ) : (
                "Résultat théorique enregistré. Ton bilan de conduite reste inchangé."
              )}
            </p>
          )}
        </>
      ) : card ? (
        <>
          <p>{x.question}</p>
          <ul className="exam-tips">
            <li>{x.correction}</li>
            {x.explanation.split(/ (?=Deux questions\.)/).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
          {source}
          {open && (
            <div className="modal-actions">
              <button
                onClick={() => open("chiffre")}
                className="primary outline"
              >
                Tester mes connaissances
              </button>
            </div>
          )}
        </>
      ) : (
        <>
          <p>{x.question}</p>
          {x.video && (
            <div className="scene-wrap">
              <video
                ref={clip}
                playsInline
                muted
                preload="none"
                poster={x.video.poster}
                src={x.video.src}
                aria-label={
                  bike
                    ? "Vue du dessus. Le cycliste remonte à droite de la voiture sur la piste qui traverse la rue où elle va tourner."
                    : x.title
                }
                onTimeUpdate={(e) => {
                  if (e.currentTarget.currentTime >= x.video!.pauseAt)
                    e.currentTarget.pause();
                }}
              >
                {x.video.captions && (
                  <track
                    kind="captions"
                    src={x.video.captions}
                    srcLang="fr"
                    label="Français"
                  />
                )}
              </video>
              <button
                className="replay"
                aria-label="Revoir la scène"
                title="Revoir la scène"
                onClick={() => {
                  const el = clip.current!;
                  const attempt = ++replay.current;
                  const manual = () => {
                    el.controls = true;
                  };
                  el.currentTime = 0;
                  el.play().then(() => {
                    // WebKit can report "playing" after a seek yet never
                    // advance from zero. Only retry a stalled, visible replay.
                    window.setTimeout(() => {
                      if (
                        attempt !== replay.current ||
                        clip.current !== el ||
                        document.hidden ||
                        el.paused ||
                        el.seeking ||
                        el.ended ||
                        el.currentTime !== 0 ||
                        el.readyState < HTMLMediaElement.HAVE_FUTURE_DATA
                      )
                        return;
                      el.load();
                      el.play().catch(manual);
                    }, 1200);
                  }, manual);
                }}
              >
                <RotateCcw />
              </button>
            </div>
          )}
          {x.choices.map((choice, i) => (
            <button key={i} className="choice" onClick={() => submit(i)}>
              <span className="letter">{String.fromCharCode(65 + i)}</span>
              {choice}
            </button>
          ))}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  );
}

/** Clips indépendants. La fin de lecture ne modifie jamais la tentative. */
let voiceRequested = false;
export function StepFilm({
  src,
  point,
}: {
  src: string;
  point?: (zone: number) => void;
}) {
  const clip = useRef<HTMLVideoElement>(null);
  const [failed, fail] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const [portrait, setPortrait] = useState(false);
  const [quiet, setQuiet] = useState(true);
  const [ended, end] = useState(false);
  // One short private clip at a time. WebKit can stall when reopening
  // a session-bound URL after changing its requested byte range.
  useEffect(() => {
    const player = clip.current;
    if (!player) return;
    const abort = new AbortController();
    let local: string | undefined;
    fetch(src + "mp4", { cache: "no-store", signal: abort.signal })
      .then(async (response) => {
        if (!response.ok) throw Error("media");
        const blob = await response.blob();
        if (abort.signal.aborted) return;
        local = URL.createObjectURL(blob);
        player.src = local;
        player.muted = !voiceRequested;
        if (
          !matchMedia("(prefers-reduced-motion: reduce)").matches &&
          !document.hidden
        )
          void player.play().catch(() => {
            if (abort.signal.aborted) return;
            player.muted = true;
            void player.play().catch(() => {
              player.controls = true;
            });
          });
      })
      .catch(() => {
        if (!abort.signal.aborted) fail(true);
      });
    const pause = () => {
      if (document.hidden) player.pause();
    };
    document.addEventListener("visibilitychange", pause);
    return () => {
      abort.abort();
      document.removeEventListener("visibilitychange", pause);
      player.pause();
      player.removeAttribute("src");
      player.load();
      if (local) URL.revokeObjectURL(local);
    };
  }, [src]);
  if (failed)
    return <small>Vidéo indisponible. Continue avec la question.</small>;
  return (
    <div>
      <div
        style={{
          position: "relative",
          aspectRatio: portrait ? "9 / 16" : "16 / 9",
          width: portrait ? "min(100%, max(205px, 30svh))" : "100%",
          marginInline: "auto",
        }}
      >
        <video
          playsInline
          muted
          controls={!ended}
          aria-label="Scène avec Paco"
          onLoadedMetadata={(event) => {
            const { videoWidth, videoHeight } = event.currentTarget;
            const vertical = videoWidth === 1080 && videoHeight === 1920;
            setPortrait(vertical);
            setSpoken(vertical || videoWidth === 768);
            setQuiet(event.currentTarget.muted);
          }}
          onVolumeChange={(event) => setQuiet(event.currentTarget.muted)}
          ref={clip}
          style={{
            width: "100%",
            height: "100%",
            borderRadius: 14,
            display: "block",
          }}
          data-source={src + "mp4"}
          onError={() => fail(true)}
          onEnded={() => end(true)}
          onPlay={(event) => {
            end(false);
            document.querySelectorAll("video,audio").forEach((el) => {
              if (el !== event.currentTarget) (el as HTMLMediaElement).pause();
            });
          }}
        >
          <track
            kind="captions"
            label="Français"
            srcLang="fr"
            src={src + "vtt"}
          />
        </video>
        {point &&
          ended &&
          (portrait
            ? [
                [46.9, 44.6],
                [79.4, 41.6],
                [19.5, 43.9],
              ]
            : [
                [164, 121],
                [342, 206],
                [152, 232],
              ].map(([x, y]) => [
                x / (spoken ? 7.68 : 5.76),
                spoken ? (y + 22) / 4.32 : y / 3.24,
              ])
          ).map(([x, y], i) => (
            <button
              type="button"
              aria-label={"Bouchon " + (i + 1)}
              key={i}
              style={{
                position: "absolute",
                left: x + "%",
                top: y + "%",
                transform: "translate(-50%,-50%)",
                width: 44,
                height: 44,
                borderRadius: 24,
                border: "2px solid white",
                background: "transparent",
              }}
              onClick={() => point(i + 1)}
            />
          ))}
      </div>
      {spoken && (
        <button
          type="button"
          className="link"
          style={{ fontSize: 14, marginRight: 14, minHeight: 44 }}
          onClick={() => {
            const v = clip.current;
            if (!v) return;
            voiceRequested = v.muted;
            v.muted = !voiceRequested;
            if (voiceRequested) {
              v.currentTime = 0;
              void v.play().catch(() => {
                v.controls = true;
              });
            }
          }}
        >
          {quiet ? "Écouter Paco" : "Couper le son"}
        </button>
      )}
      <button
        type="button"
        className="link"
        style={{ fontSize: 14, minHeight: 44 }}
        onClick={() => {
          if (clip.current) {
            clip.current.currentTime = 0;
            void clip.current.play().catch(() => fail(true));
          }
        }}
      >
        <RotateCcw size={16} /> Revoir le moment
      </button>
    </div>
  );
}
