"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  catalogueUrl,
  selection,
  groups,
  progress,
  byTheme,
  unfinished,
  type Selection,
} from "./selection";
import {
  type LucideIcon,
  Armchair,
  Car,
  Settings2,
  Route,
  Eye,
  ScanEye,
  Gauge,
  Signpost,
  Merge,
  Milestone,
  SquareParking,
  Compass,
  Heart,
  Flag,
  Bookmark,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  PlayCircle,
  RotateCcw,
} from "lucide-react";
import { useStudent } from "@/components/Student";
import { ReservedOption } from "@/components/PremiumInvite";
import { CallButton } from "@/components/vocal/CallButton";
import { skills, type Skill } from "@/lib/catalog";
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
import { command, useCatalogue } from "./useCatalogue";

const href = (v: VideoCard) => "/app/videos?id=" + v.id;
const target = (v: VideoCard) => ({ id: v.id, version: v.version });
const source = (v: VideoCard, part: string) =>
  "/api/videos?" + new URLSearchParams({ ...target(v), part });
const time = (ms: number) =>
  Math.floor(ms / 60000) +
  ":" +
  String(Math.floor(ms / 1000) % 60).padStart(2, "0");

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

function VideoLink({
  video: v,
  filters,
}: {
  video: VideoCard;
  filters: Selection;
}) {
  return (
    <Link
      className={styles.card}
      prefetch={false}
      href={catalogueUrl(filters, v.id)}
    >
      <span className={styles.poster}>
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
        <span>{time(v.duration)}</span>
      </span>
      <span className={styles.info}>
        <small>
          {formats[v.format]} · {v.group}
        </small>
        <strong>{v.title}</strong>
        {v.seen ? (
          <small>
            <CheckCircle2 size={15} /> Vu
          </small>
        ) : v.answered ? (
          <small>Correction à voir</small>
        ) : v.position > 0 ? (
          <>
            <small>Reprendre à {time(v.position)}</small>
            <progress
              aria-label="Progression"
              value={v.position}
              max={v.duration}
            />
          </>
        ) : null}
        {v.saved && v.goal && (
          <small>
            <Bookmark size={14} /> {v.goal}
            {v.feeling && " · " + feelings[v.feeling]}
          </small>
        )}
      </span>
      <PlayCircle className={styles.play} size={23} aria-hidden />
    </Link>
  );
}
const icons: Record<Skill, LucideIcon> = {
  installation: Armchair,
  commandes: Car,
  embrayage: Settings2,
  trajectoire: Route,
  controles: Eye,
  anticipation: ScanEye,
  allure: Gauge,
  priorites: Signpost,
  giratoires: RotateCcw,
  insertion: Merge,
  voies: Milestone,
  manoeuvres: SquareParking,
  autonomie: Compass,
  stress: Heart,
  examen: Flag,
};

function Browser({
  videos,
  filters,
}: {
  videos: VideoCard[];
  filters: Selection;
}) {
  const sections = byTheme(videos, filters);
  const visible = sections.flatMap((s) => s.cards);
  const topics = byTheme(videos, {});
  const active = Object.keys(filters).length > 0;
  const latest = videos
    .filter(unfinished)
    .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""))[0];
  function change(key: keyof Selection, value: string) {
    const params = new URLSearchParams(window.location.search);
    params.set(key, value);
    window.history.replaceState(null, "", catalogueUrl(selection(params)));
  }
  function reset() {
    window.history.replaceState(null, "", catalogueUrl());
  }
  return (
    <>
      <section className={styles.explore} aria-labelledby="browse-topics">
        <div className={styles.sectionTitle}>
          <h2 id="browse-topics" tabIndex={-1}>
            Par thème
          </h2>
          <span role="status">
            {visible.length} vidéo{visible.length !== 1 ? "s" : ""}
          </span>
        </div>
        <div className={styles.filters}>
          <label>
            Thème
            <select
              value={filters.theme ?? ""}
              onChange={(e) => change("theme", e.target.value)}
            >
              <option value="">Tous les thèmes</option>
              {filters.theme &&
                !topics.some((t) => t.skill === filters.theme) && (
                  <option value={filters.theme}>{skills[filters.theme]}</option>
                )}
              {topics.map(({ skill, cards }) => (
                <option key={skill} value={skill}>
                  {skills[skill]} ({cards.length})
                </option>
              ))}
            </select>
          </label>
          <label>
            Format
            <select
              value={filters.format ?? ""}
              onChange={(e) => change("format", e.target.value)}
            >
              <option value="">Tous</option>
              {Object.entries(formats).map(([id, f]) => (
                <option key={id} value={id}>
                  {f}
                </option>
              ))}
            </select>
          </label>
          <label>
            Compétence
            <select
              value={filters.groupe ?? ""}
              onChange={(e) => change("groupe", e.target.value)}
            >
              <option value="">Toutes</option>
              {Object.entries(groups).map(([id, name]) => (
                <option key={id} value={id}>
                  {id} · {name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div
          className={styles.quick}
          role="group"
          aria-label="Suivi des vidéos"
        >
          {Object.entries(progress).map(([id, name]) => (
            <button
              type="button"
              key={id}
              aria-pressed={filters.suivi === id}
              onClick={() => change("suivi", filters.suivi === id ? "" : id)}
            >
              {name}
            </button>
          ))}
        </div>
        {active && (
          <button type="button" className={styles.clear} onClick={reset}>
            <RotateCcw size={15} aria-hidden />
            Effacer les filtres
          </button>
        )}
      </section>
      {!active && latest && (
        <Link
          prefetch={false}
          className={styles.resume}
          href={catalogueUrl({}, latest.id)}
        >
          <PlayCircle size={23} />
          <span>
            <strong>Reprendre ma dernière vidéo</strong>
            <small>{latest.title}</small>
          </span>
        </Link>
      )}
      {!active && <Suggestion videos={videos} />}
      {!sections.length && (
        <div className={styles.empty}>
          <h2>{filters.theme ? skills[filters.theme] : "Aucun résultat"}</h2>
          <p>
            {filters.suivi === "objectif"
              ? "Aucun objectif retenu dans cette sélection."
              : filters.suivi === "reprendre"
                ? "Aucune vidéo en cours dans cette sélection."
                : "Aucune vidéo disponible avec ces filtres."}
          </p>
          <button type="button" className="secondary" onClick={reset}>
            Voir toutes mes vidéos
          </button>
        </div>
      )}
      {sections.map(({ skill, cards }) => {
        const Icon = icons[skill];
        return (
          <section
            key={skill}
            className={styles.topic}
            aria-labelledby={"theme-" + skill}
          >
            <div className={styles.sectionTitle}>
              <h2 id={"theme-" + skill}>
                <Icon size={22} aria-hidden />
                {skills[skill]}
              </h2>
              {!filters.theme && topics.length > 1 && (
                <button
                  type="button"
                  aria-label={"Filtrer sur " + skills[skill]}
                  onClick={() => {
                    change("theme", skill);
                    document.getElementById("browse-topics")?.focus();
                  }}
                >
                  {cards.length} <ChevronRight size={17} aria-hidden />
                </button>
              )}
            </div>
            <div className={styles.grid}>
              {cards.map((v) => (
                <VideoLink key={v.id} video={v} filters={filters} />
              ))}
            </div>
          </section>
        );
      })}
    </>
  );
}

function Library({
  videos,
  activities,
  filters,
}: StudentVideos & { filters: Selection }) {
  const { rights } = useStudent();
  const challenge = videos.find((v) => v.format === "defi");
  const related = activities.filter((a) => a.skill === filters.theme);
  const exercises = related.length ? related : activities;
  const seen = videos.filter((v) => v.seen).length;
  const answered = videos.filter((v) => v.answered).length;
  return (
    <>
      {videos.length > 0 && rights.personalized ? (
        <>
          <p className={styles.stats}>
            {seen} sur {videos.length} déjà vues · {answered} défi
            {answered !== 1 ? "s" : ""} relevé{answered !== 1 ? "s" : ""}
          </p>
          <Browser videos={videos} filters={filters} />
        </>
      ) : challenge ? (
        <section className="panel stack">
          <h2>Ton défi vidéo du jour</h2>
          <p>
            {filters.theme && filters.theme !== challenge.skill
              ? "Ce thème n’est pas disponible aujourd’hui. "
              : ""}
            Tu peux revoir la scène et réessayer jusqu’à minuit, heure de Paris.
          </p>
          <VideoLink video={challenge} filters={{}} />
        </section>
      ) : (
        <section className={styles.empty}>
          <h2>{filters.theme ? skills[filters.theme] : "Tes vidéos"}</h2>
          <p>
            {filters.theme
              ? "Aucune vidéo disponible pour ce thème."
              : "Les vidéos accessibles à ton compte apparaîtront ici."}{" "}
            Tu peux déjà t’entraîner avec Paco.
          </p>
          <Link href="/app/entrainement" className="secondary">
            Voir les activités
          </Link>
        </section>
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
      {exercises.some((a) => a.id !== "cycliste") && (
        <section className="panel stack">
          <h2>{related.length ? "Exercices sur ce thème" : "Mes exercices"}</h2>
          <div className="row">
            {exercises
              .filter((a) => a.id !== "cycliste")
              .map((a) => (
                <Link key={a.id} href={"/app/entrainement/" + a.id}>
                  {a.title}
                </Link>
              ))}
          </div>
        </section>
      )}
    </>
  );
}

function Watch({
  video: v,
  activities,
  filters,
}: {
  video: VideoCard;
  activities: Activity[];
  filters: Selection;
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
    if (!view || view.replaying || (el.paused && !el.currentTime)) return;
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
      if (action.action === "answer" || action.action === "retry") {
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
          href={catalogueUrl(filters)}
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
                      void submit({
                        action: view.replaying ? "retry" : "answer",
                        ...target(v),
                        choice,
                      });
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
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    player.current?.pause();
                    wait(false);
                    void submit({ action: "retry", ...target(v) });
                  }}
                >
                  Réessayer le défi
                </button>
                <small>Ton premier résultat reste enregistré.</small>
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
  const filters = selection(useSearchParams());
  const catalogue = useCatalogue();
  const video = catalogue?.videos.find((v) =>
    version ? v.version === version : v.id === id,
  );
  if (video && catalogue)
    return (
      <Watch
        video={video}
        activities={catalogue.activities}
        filters={filters}
      />
    );
  return (
    <>
      <header className={styles.banner}>
        <div>
          <h1>Mes vidéos</h1>
          <p>À regarder à l’arrêt, hors conduite.</p>
        </div>
        <Image
          src="/monmono/paco-complice.webp"
          width={94}
          height={96}
          alt=""
          unoptimized
        />
      </header>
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
          <Library {...catalogue} filters={filters} />
        </>
      )}
    </>
  );
}
