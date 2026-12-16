"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, PlayCircle, RotateCcw } from "lucide-react";
import { useStudent } from "@/components/Student";
import { ReservedOption } from "@/components/PremiumInvite";
import { CallButton } from "@/components/vocal/CallButton";
import { skills } from "@/lib/catalog";
import {
  formats,
  feelings,
  nextVideo,
  relatedActivity,
  type Activity,
  type Feeling,
  type Player,
  type VideoCard,
  type StudentVideos,
  type VideoCommand,
} from "@/lib/videos";
import styles from "./videos.module.css";

const href = (v: VideoCard) => "/app/videos?id=" + v.id;
const target = (v: VideoCard) => ({ id: v.id, version: v.version });
const source = (v: VideoCard, part: string) =>
  "/api/videos?" + new URLSearchParams({ ...target(v), part });
const time = (ms: number) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");

async function command<T>(userId: string, body: VideoCommand): Promise<T> {
  const res = await fetch("/api/videos", {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json", "x-student": userId },
    body: JSON.stringify(body),
    keepalive: body.action === "watch",
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Limite atteinte. Réessaie un peu plus tard."
        : "La vidéo ou ta connexion est indisponible. Actualise la page.",
    );
  return res.json();
}

function useCatalogue(enabled = true) {
  const { userId } = useStudent();
  const [catalogue, set] = useState<StudentVideos | null>();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    command<StudentVideos>(userId, { action: "catalogue" })
      .then((rows) => {
        if (active) set(rows);
      })
      .catch(() => {
        if (active) set(null);
      });
    return () => {
      active = false;
    };
  }, [userId, enabled]);
  return catalogue;
}

export function LessonVideo() {
  const { rights, data } = useStudent();
  const catalogue = useCatalogue(
    rights.personalized && data.lessons.length > 0,
  );
  return catalogue?.videos.length ? (
    <Suggestion videos={catalogue.videos} />
  ) : null;
}

function Suggestion({ videos }: { videos: VideoCard[] }) {
  const { data } = useStudent();
  const lesson = data.lessons
    .toSorted((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  const rec = nextVideo(videos, lesson);
  const read = videos.find((v) => v.id === "paco-app-13");
  const decide = videos.find((v) => v.id === "paco-app-14");
  if (!rec) return null;
  return (
    <section className="panel stack">
      <h2>Pour ma prochaine leçon</h2>
      {lesson?.skill === "giratoires" && read && decide ? (
        <>
          <p>Dans les giratoires, qu’est-ce qui te fait hésiter ?</p>
          <Link prefetch={false} href={href(read)} className="choice">
            <PlayCircle />
            Je repère mal les véhicules
          </Link>
          <Link prefetch={false} href={href(decide)} className="choice">
            <PlayCircle />
            Je les vois, mais j’hésite à m’engager
          </Link>
        </>
      ) : (
        <>
          <p>{rec.reason}</p>
          <Link className="secondary" prefetch={false} href={href(rec.top)}>
            <PlayCircle />
            {rec.top.title}
          </Link>
        </>
      )}
    </section>
  );
}

function VideoLink({ video: v }: { video: VideoCard }) {
  return (
    <Link className={styles.card} prefetch={false} href={href(v)}>
      <Image
        unoptimized
        src={
          v.format === "defi"
            ? "/monmono/paco-conseil.webp"
            : source(v, "poster")
        }
        width={68}
        height={98}
        alt=""
      />
      <span>
        <small>
          {formats[v.format]} · {v.group} · {time(v.duration)}
        </small>
        <strong>{v.title}</strong>
        {v.seen ? (
          <small>
            <CheckCircle2 size={15} /> Vu
          </small>
        ) : v.answered ? (
          <small>Correction à voir</small>
        ) : v.position > 0 ? (
          <progress
            aria-label="Progression"
            value={v.position}
            max={v.duration}
          />
        ) : null}
      </span>
    </Link>
  );
}

function Library({ videos, activities }: StudentVideos) {
  const [group, selectGroup] = useState(""),
    [format, selectFormat] = useState(""),
    [skill, selectSkill] = useState("");
  const shown = videos.filter(
    (v) =>
      (!format || v.format === format) &&
      (!group ||
        v.group === group ||
        (group === "EX" && v.format === "examen")) &&
      (!skill || v.skill === skill),
  );
  const resumed = videos
    .filter((v) => !v.seen && (v.position > 0 || v.answered))
    .sort((a, b) => b.updatedAt!.localeCompare(a.updatedAt!));
  const goals = videos.filter((v) => v.saved);
  return (
    <>
      {videos.length > 0 && (
        <>
          <p>
            {videos.filter((v) => v.seen).length} vues sur {videos.length}{" "}
            vidéos accessibles · {videos.filter((v) => v.answered).length} défis
            répondus
          </p>
          <Suggestion videos={videos} />
          {resumed.length > 0 && (
            <>
              <h2>Reprendre</h2>
              <div className={styles.grid}>
                {resumed.map((v) => (
                  <VideoLink key={v.id} video={v} />
                ))}
              </div>
            </>
          )}
          {goals.length > 0 && (
            <section className="panel stack">
              <h2>Mes objectifs retenus</h2>
              {goals.map((v) => (
                <Link key={v.id} href={href(v)}>
                  {v.goal}
                  {v.feeling && " · " + feelings[v.feeling]}
                </Link>
              ))}
            </section>
          )}
          <h2>Catalogue</h2>
          <div className={styles.filters}>
            <label>
              Compétence
              <select
                value={group}
                onChange={(e) => selectGroup(e.target.value)}
              >
                <option value="">Toutes</option>
                {["C1", "C2", "C3", "C4", "EX"].map((g) => (
                  <option key={g} value={g}>
                    {g === "EX" ? "Examen" : g}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Thème
              <select
                value={skill}
                onChange={(e) => selectSkill(e.target.value)}
              >
                <option value="">Tous</option>
                {[...new Set(videos.map((v) => v.skill))].map((s) => (
                  <option key={s} value={s}>
                    {skills[s]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Format
              <select
                value={format}
                onChange={(e) => selectFormat(e.target.value)}
              >
                <option value="">Tous</option>
                {Object.entries(formats).map(([id, f]) => (
                  <option key={id} value={id}>
                    {f}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className={styles.grid}>
            {shown.map((v) => (
              <VideoLink key={v.id} video={v} />
            ))}
          </div>
          {!shown.length && <p role="status">Aucune vidéo avec ces filtres.</p>}
        </>
      )}
      <ReservedOption context="video" />
      {activities.some((a) => a.id === "cycliste") && (
        <Link
          id="videos-gratuites"
          href="/app/entrainement/cycliste"
          className={styles.feature}
        >
          <Image
            src="/monmono/defi.jpg"
            width={94}
            height={144}
            alt=""
            unoptimized
          />
          <span>
            <small>Le défi de Paco</small>
            <strong>Qui passe en premier ?</strong>
            <span>
              <PlayCircle /> Rejouer la scène du cycliste
            </span>
          </span>
        </Link>
      )}
      <section className="panel stack">
        <h2>Mes exercices</h2>
        {!videos.length && (
          <p>
            Tu peux déjà t’entraîner avec ces activités. Les nouvelles vidéos
            accessibles à ton compte apparaîtront ici.
          </p>
        )}
        <div className="row">
          {activities
            .filter((a) => a.id !== "cycliste")
            .map((a) => (
              <Link key={a.id} href={"/app/entrainement/" + a.id}>
                {a.title}
              </Link>
            ))}
        </div>
      </section>
    </>
  );
}

function Watch({
  video: v,
  activities,
}: {
  video: VideoCard;
  activities: Activity[];
}) {
  const { userId } = useStudent();
  const [view, setView] = useState<Player>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, save] = useState(v.saved);
  const [feeling, feel] = useState(v.feeling);
  const [retry, reload] = useState(0);
  const [waiting, wait] = useState(false);
  const player = useRef<HTMLVideoElement>(null);
  const [passage, setPassage] = useState(0);
  const last = useRef(0);
  const pending = useRef(Promise.resolve());
  const activity = relatedActivity(activities, v);
  useEffect(() => {
    let active = true;
    command<Player>(userId, { action: "play", ...target(v) })
      .then((data) => {
        if (active) setView(data);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [userId, v]);
  function checkpoint(el: HTMLVideoElement, force = false) {
    if (!view || (el.paused && !el.currentTime)) return;
    const position = Math.min(view.duration, Math.round(el.currentTime * 1000));
    if (!force && Math.abs(position - last.current) < 5000) return;
    last.current = position;
    const body = {
      action: "watch",
      ...target(v),
      part: view.part,
      position,
      ended: el.ended,
    } as const;
    pending.current = pending.current
      .then(() => command<void>(userId, body))
      .catch(() => setError("Reprise non enregistrée. Vérifie ta connexion."));
  }
  useEffect(() => {
    const el = player.current;
    if (!view || !el) return;
    const savePosition = () => {
      if (document.hidden) checkpoint(el, true);
    };
    document.addEventListener("visibilitychange", savePosition);
    return () => {
      document.removeEventListener("visibilitychange", savePosition);
    };
  });
  async function submit(action: VideoCommand) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await pending.current;
      const next = await command<Player>(userId, action);
      if (action.action === "answer") {
        last.current = 0;
        setView(next);
      }
      if (action.action === "goal") save(true);
      if (action.action === "feeling") feel(action.feeling);
    } catch (e) {
      if (e instanceof Error) setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function play(position: number) {
    const el = player.current;
    if (!el) return;
    el.currentTime = position / 1000;
    void el.play().catch(() => {});
  }
  return (
    <>
      <div className={styles.playerHeading}>
        <Link
          href="/app/videos"
          onClick={() => {
            if (player.current) checkpoint(player.current, true);
          }}
        >
          <ArrowLeft size={17} /> Mes vidéos
        </Link>
        <span>À l’arrêt, hors conduite</span>
      </div>
      <h1 className={styles.videoTitle}>{v.title}</h1>
      {error && <p role="alert">{error}</p>}
      {!view && !error && <p role="status">Ouverture…</p>}
      {view && (
        <div className={styles.watch}>
          <div className="stack">
            <video
              key={view.part + retry}
              ref={player}
              src={source(v, view.part)}
              controls
              playsInline
              preload="metadata"
              aria-label={v.title}
              onLoadedMetadata={(e) => {
                e.currentTarget.currentTime = view.position / 1000;
              }}
              onPlaying={(e) => {
                if (!last.current) checkpoint(e.currentTarget, true);
              }}
              onTimeUpdate={(e) => checkpoint(e.currentTarget)}
              onPause={(e) => checkpoint(e.currentTarget, true)}
              onEnded={(e) => {
                checkpoint(e.currentTarget, true);
                wait(true);
              }}
              onError={() =>
                setError(
                  "Lecture interrompue. Renouvelle le lien pour continuer.",
                )
              }
              autoPlay={view.part === "correction" && waiting}
            >
              <track
                kind="captions"
                src={
                  "data:text/vtt;charset=utf-8," + encodeURIComponent(view.vtt)
                }
                srcLang="fr"
                label="Français"
                default
              />
            </video>
            <div className="row">
              <button className="link" onClick={() => play(0)}>
                <RotateCcw size={16} /> Rejouer
              </button>
              {error && (
                <button
                  className="link"
                  onClick={() => {
                    setError("");
                    reload((x) => x + 1);
                  }}
                >
                  Renouveler le lien
                </button>
              )}
            </div>
          </div>
          <div className="stack">
            {view.part !== "question" && !error && (
              <CallButton
                label="Poser une question à Paco"
                target={{
                  mode: "video",
                  ...target(v),
                  part: view.part,
                  ms: passage,
                }}
                onOpen={() => {
                  const el = player.current;
                  el?.pause();
                  setPassage(
                    Math.min(
                      view.duration - 1,
                      Math.floor((el?.currentTime ?? 0) * 1000),
                    ),
                  );
                }}
              />
            )}
            {view.challenge && (
              <section className="panel stack">
                <h2>{view.challenge.question}</h2>
                <p role="status">
                  {waiting
                    ? "Prends ton temps. La scène attend ton choix."
                    : "Observe la scène puis choisis ta réponse."}
                </p>
                {view.challenge.choices.map((label, choice) => (
                  <button
                    key={choice}
                    disabled={busy}
                    className="choice"
                    onClick={() => {
                      player.current?.pause();
                      wait(true);
                      void submit({ action: "answer", ...target(v), choice });
                    }}
                  >
                    {label}
                  </button>
                ))}
              </section>
            )}
            {view.result && (
              <section aria-live="polite" className="panel stack">
                <h2>
                  {view.result.correct
                    ? "Bonne réponse !"
                    : "Reprenons ensemble"}
                </h2>
                <p>Ton choix · {view.result.choice}</p>
                <p>{view.result.feedback}</p>
                {!view.result.correct && (
                  <p>
                    <b>Le bon réflexe</b> · {view.result.answer}
                  </p>
                )}
              </section>
            )}
            {view.chapters.length > 0 && (
              <div className="stack">
                <h2>Chapitres</h2>
                {view.chapters.map((c) => (
                  <button
                    className="choice"
                    key={c.ms}
                    onClick={() => play(c.ms)}
                  >
                    {time(c.ms)} · {c.title}
                  </button>
                ))}
              </div>
            )}
            <details>
              <summary>Lire la transcription</summary>
              <p>{view.transcript}</p>
            </details>
            {view.sources?.length ? (
              <details>
                <summary>Consulter les sources</summary>
                {view.sources.map((s) => (
                  <p key={s.url + s.article}>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {s.article}
                    </a>
                  </p>
                ))}
              </details>
            ) : null}
            {view.goal && (
              <section className="panel stack">
                <h2>Pour ma prochaine leçon</h2>
                <p>{view.goal}</p>
                {saved ? (
                  <p role="status">
                    <CheckCircle2 /> Objectif retenu
                  </p>
                ) : (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => submit({ action: "goal", ...target(v) })}
                  >
                    Retenir cet objectif
                  </button>
                )}
                {activity && (
                  <Link href={"/app/entrainement/" + activity.id}>
                    M’entraîner · {activity.title}
                  </Link>
                )}
                <details>
                  <summary>Après ma leçon de conduite</summary>
                  <p>Comment l’as-tu vécu au volant ?</p>
                  {(Object.keys(feelings) as Feeling[]).map((f) => (
                    <button
                      className="choice"
                      key={f}
                      disabled={busy}
                      aria-pressed={feeling === f}
                      onClick={() =>
                        submit({ action: "feeling", ...target(v), feeling: f })
                      }
                    >
                      {feelings[f]}
                    </button>
                  ))}
                </details>
              </section>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default function Videos({
  id,
  version,
}: {
  id?: string;
  version?: string;
}) {
  const catalogue = useCatalogue();
  const video = catalogue?.videos.find((v) =>
    version ? v.version === version : v.id === id,
  );
  if (video && catalogue)
    return <Watch video={video} activities={catalogue.activities} />;
  return (
    <>
      <h1>Mes vidéos</h1>
      <p>À regarder à l’arrêt, hors conduite.</p>
      {catalogue === undefined ? (
        <p role="status">Chargement…</p>
      ) : !catalogue ? (
        <p role="alert">
          Catalogue indisponible.{" "}
          <Link href="/app/entrainement">Revenir aux activités</Link>
        </p>
      ) : (
        <>
          {(id || version) && (
            <p role="alert">
              Cette vidéo n’est plus disponible pour ton compte.
            </p>
          )}
          <Library {...catalogue} />
        </>
      )}
    </>
  );
}
