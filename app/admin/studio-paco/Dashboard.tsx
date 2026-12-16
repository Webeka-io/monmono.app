import { useState } from "react";
import Image from "next/image";
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  Clapperboard,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Layers3,
  PauseCircle,
  Play,
  Plus,
  ShieldCheck,
} from "lucide-react";
import {
  issueHints,
  currentVersions,
  episodeFor,
  approvalFor,
  slotState,
  slotVersion,
  pageDays,
  onDay,
  useStudio,
  EpisodeRow,
  rubrics,
  areas,
  Network,
  platforms,
  needsCheck,
  DeliveryState,
  targets,
  exportsFor,
  slotFor,
} from "./common";
import type { Area } from "./common";

type Planning = { plan: () => void };
function PlanButton({ plan }: Planning) {
  return (
    <button onClick={plan}>
      <CalendarPlus />
      Préparer la semaine
    </button>
  );
}

export function Suspend() {
  const {
    admin,
    s: {
      settings: { enabled, paused },
    },
    run,
    busy,
  } = useStudio();
  if (!admin) return null;
  return paused ? (
    <span className="badge wait">
      <PauseCircle />
      Nouvelles réservations suspendues
    </span>
  ) : (
    <button
      className="danger"
      disabled={busy}
      onClick={() => {
        if (
          confirm(
            "Suspendre les nouvelles réservations ? Un envoi déjà accepté ne pourra pas être annulé.",
          )
        )
          void run(
            { action: "settings", paused: true, enabled },
            "Nouvelles réservations suspendues.",
          );
      }}
    >
      <PauseCircle />
      Suspendre la diffusion
    </button>
  );
}

export function Dashboard({ plan }: Planning) {
  const { s, go, admin } = useStudio();
  const queue = s.slots
    .filter((slot) => slot.day >= s.today)
    .sort((a, b) => a.day.localeCompare(b.day));
  const now = queue.find((slot) => slot.day === s.today);
  const featured = now && slotVersion(s, now);
  const next = queue.find((slot) => slot.day > s.today);
  const ready = queue.filter((slot) => slotState(s, slot) === "Prêt");
  const alerts = s.deliveries.filter(needsCheck);
  const issues = s.slots.filter((slot) =>
    ["Bloqué", "Manqué", "À vérifier"].includes(slotState(s, slot)),
  );
  const recent = currentVersions(s).slice(0, 4);
  const see = (section: Area) => (
    <button className="link" onClick={() => go(section)}>
      {areas[section]}
      <ArrowRight />
    </button>
  );
  return (
    <>
      <section className="split">
        <div className="studio-hero">
          <div className="sun" />
          <Image
            src="/monmono/paco-complice.webp"
            width={1122}
            height={1402}
            alt="Paco"
            unoptimized
            loading="eager"
          />
          <div className="stack">
            <strong className="airtime">
              <Clock3 size={17} />
              Aujourd’hui à 18 h
            </strong>
            <div>
              <p>{onDay(s.today)}</p>
              <h2>
                {featured ? featured.content.topic : "Aucun épisode prévu"}
              </h2>
            </div>
            {now && featured ? (
              <>
                <span className="badge">
                  {slotState(s, now)} · V{featured.revision}
                </span>
                <button
                  className="solid"
                  onClick={() =>
                    go(now.frozen_at && admin ? "delivery" : "review", featured)
                  }
                >
                  {now.frozen_at && admin
                    ? "Suivre la diffusion"
                    : "Voir l’épisode"}
                  <ArrowRight />
                </button>
              </>
            ) : (
              <>
                <p>
                  Le créneau est libre. Sans vidéo validée, aucun envoi ne
                  partira.
                </p>
                <button className="solid" onClick={() => go("calendar")}>
                  <CalendarDays />
                  Voir le calendrier
                </button>
              </>
            )}
          </div>
        </div>
        <div className="card stack spread">
          <div className="row spread">
            <h2>Stock prêt</h2>
            <span className="symbol violet">
              <Layers3 />
            </span>
          </div>
          <div>
            <b className="stock">{ready.length}</b>{" "}
            {ready.length > 1 ? "jours" : "jour"} de diffusion
          </div>
          <div className="days">
            {pageDays(s.today, 7).map((day) => {
              const slot = queue.find((slot) => slot.day === day);
              const isReady = ready.some((r) => r.day === day);
              const label =
                onDay(day, true) +
                " · " +
                (slot ? slotState(s, slot) : "Libre");
              return (
                <span
                  aria-label={label}
                  key={day}
                  title={label}
                  className={isReady ? "ready" : slot ? "reserved" : ""}
                >
                  {onDay(day, true).slice(0, 1)}
                </span>
              );
            })}
          </div>
          <small>
            {ready.length < 3 ? (
              <>
                <AlertTriangle size={15} /> Moins de trois épisodes prêts.
              </>
            ) : (
              "Créneaux prêts et validés, à partir d’aujourd’hui."
            )}
          </small>
          <PlanButton plan={plan} />
        </div>
      </section>
      <div className="triptych">
        <section className="card stack">
          <div className="row">
            <span className="symbol">
              <CalendarCheck2 />
            </span>
            <h2>À suivre</h2>
          </div>
          {next ? (
            <>
              <strong>{slotVersion(s, next).content.topic}</strong>
              <p>
                {onDay(next.day, true)} à 18 h · {slotState(s, next)}
              </p>
            </>
          ) : (
            <p className="muted">Aucune autre date réservée.</p>
          )}
          {see("calendar")}
        </section>
        <section className="card stack">
          <div className="row">
            <span className="symbol orange">
              <AlertTriangle />
            </span>
            <h2>Blocages</h2>
          </div>
          <p>
            {issues.length
              ? issues.length +
                (issues.length === 1
                  ? " créneau à vérifier"
                  : " créneaux à vérifier")
              : "Aucune publication bloquée."}
          </p>
          {alerts.slice(0, 4).map((d) => (
            <div key={d.id} className="row spread">
              <Network id={d.platform} />
              <DeliveryState d={d} />
            </div>
          ))}
          {s.events
            .filter(
              (e) =>
                issueHints[e.kind] &&
                !["submitted", "receipt_submitted", "published"].includes(
                  e.kind,
                ),
            )
            .slice(0, 2)
            .map((event, i) => (
              <small key={i}>
                {issueHints[event.kind]} {event.detail}
              </small>
            ))}
          {admin && see("delivery")}
        </section>
        <section className="card stack">
          <div className="row">
            <span className="symbol green">
              <ShieldCheck />
            </span>
            <h2>Diffusion</h2>
          </div>
          <p className="muted">
            Make contrôle les nouveaux départs à 18 h, heure de Paris.
          </p>
          {admin ? (
            <Suspend />
          ) : (
            <small>Diffusion gérée par un administrateur.</small>
          )}
          {see("settings")}
        </section>
      </div>
      <section className="card stack">
        <div className="row spread">
          <h2>Derniers épisodes</h2>
          {see("episodes")}
        </div>
        {recent.length ? (
          recent.map((v) => <EpisodeRow v={v} key={v.id} />)
        ) : (
          <p className="muted">
            Tes premiers brouillons et imports apparaîtront ici.
          </p>
        )}
      </section>
    </>
  );
}

export function Library({ plan }: Planning) {
  const { s } = useStudio();
  const [query, search] = useState("");
  const [state, choose] = useState("");
  const versions = currentVersions(s).filter(
    (v) =>
      v.content.topic.toLowerCase().includes(query.toLowerCase()) &&
      (!state ||
        state ===
          (slotFor(s, v)
            ? "calendar"
            : approvalFor(s, v)
              ? "approved"
              : exportsFor(s, v).length
                ? "review"
                : "draft")),
  );
  return (
    <div className="stack">
      <div className="row spread">
        <input
          className="fill"
          type="search"
          aria-label="Rechercher un épisode"
          value={query}
          onChange={(e) => search(e.target.value)}
          placeholder="Rechercher un sujet"
        />
        <select
          aria-label="État"
          value={state}
          className="fill"
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Tous les épisodes</option>
          <option value="draft">Brouillons</option>
          <option value="review">À revoir</option>
          <option value="approved">Validés</option>
          <option value="calendar">Planifiés</option>
        </select>
        <PlanButton plan={plan} />
      </div>
      <div className="card stack">
        <h2>
          {versions.length} épisode{versions.length === 1 ? "" : "s"}
        </h2>
        {versions.length ? (
          versions.map((v) => <EpisodeRow key={v.id} v={v} />)
        ) : (
          <div className="stack empty">
            <Clapperboard size={38} />
            <p>
              {s.episodes.length
                ? "Aucun résultat avec ces filtres."
                : "Crée un épisode à partir d’une idée ou importe ton premier MP4."}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export function Calendar({
  plan,
  pick,
}: Planning & { pick: (day: string) => void }) {
  const { s, go, schedule, run, admin, busy } = useStudio();
  const [rubric, byRubric] = useState("");
  const [state, byState] = useState("");
  const [network, byNetwork] = useState("");
  const [start, move] = useState(s.today);
  const [selected, select] = useState(s.today);
  const days = pageDays(start, 30);
  const slot = s.slots.find((x) => x.day === selected);
  const version = slot && slotVersion(s, slot);
  function shift(delta: number) {
    const first = new Date(Date.parse(start) + delta * 86400000)
      .toISOString()
      .slice(0, 10);
    move(first);
    select(first);
  }
  const detail = (
    <div className="stack tight">
      <h3>{onDay(selected)} · 18 h</h3>
      {slot && version ? (
        <>
          <strong>
            {version.content.topic} · V{version.revision}
          </strong>
          <div className="row">
            {targets(s, slot).map((d) => (
              <div key={d.id} className="row">
                <Network id={d.platform} />
                <DeliveryState d={d} />
              </div>
            ))}
          </div>
          {slot.frozen_at && (
            <p className="notice">
              Déjà transmis. La date et l’épisode sont verrouillés.
            </p>
          )}
          <div className="row">
            <button onClick={() => go("review", version)}>
              <Play />
              Voir l’aperçu
            </button>
            {admin && !slot.frozen_at && (
              <>
                <button onClick={() => schedule(version)}>Déplacer</button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(
                      {
                        action: "pauseSlot",
                        slotId: slot.id,
                        paused: !slot.paused,
                      },
                      "Créneau mis à jour.",
                    )
                  }
                >
                  {slot.paused ? "Reprendre" : "Suspendre"} ce créneau
                </button>
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <p className="muted">
            {selected < s.today
              ? "Aucun épisode ce jour."
              : "Aucun épisode réservé."}
          </p>
          {admin && selected >= s.today && (
            <button className="primary" onClick={() => pick(selected)}>
              <Plus />
              Planifier un épisode
            </button>
          )}
        </>
      )}
    </div>
  );
  return (
    <>
      <div className="row spread">
        <div className="row">
          <button
            className="icon"
            aria-label="30 jours précédents"
            onClick={() => shift(-30)}
          >
            <ChevronLeft />
          </button>
          <strong>
            {onDay(days[0], true)} – {onDay(days[29], true)}
          </strong>
          <button
            className="icon"
            aria-label="30 jours suivants"
            onClick={() => shift(30)}
          >
            <ChevronRight />
          </button>
          <button
            className="link"
            onClick={() => {
              move(s.today);
              select(s.today);
            }}
          >
            Aujourd’hui
          </button>
        </div>
        <PlanButton plan={plan} />
      </div>
      <section className="card stack">
        <div className="triptych">
          <label>
            Rubrique
            <select value={rubric} onChange={(e) => byRubric(e.target.value)}>
              <option value="">Toutes</option>
              {Object.entries(rubrics).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <label>
            Statut
            <select value={state} onChange={(e) => byState(e.target.value)}>
              <option value="">Tous</option>
              {[
                "Libre",
                "Prêt",
                "Suspendu",
                "Bloqué",
                "Engagé",
                "Manqué",
                "À vérifier",
                "Publié",
              ].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Réseau
            <select value={network} onChange={(e) => byNetwork(e.target.value)}>
              <option value="">Tous</option>
              {Object.entries(platforms).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="muted">
          30 jours · une seule vidéo par date à 18 h, heure de Paris.
          Sélectionne une date pour gérer son créneau.
        </p>
        <div className="tile detail-desktop">{detail}</div>
        <div className="month">
          {["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"].map((d) => (
            <strong key={d}>{d}</strong>
          ))}
          {days.map((day, i) => {
            const current = s.slots.find((x) => x.day === day);
            const v = current && slotVersion(s, current);
            const label = current ? slotState(s, current) : "Libre";
            const visible =
              (!state || state === label) &&
              (!rubric || (v && episodeFor(s, v).rubric === rubric)) &&
              (!network ||
                (current &&
                  targets(s, current).some((d) => d.platform === network)));
            return (
              <div
                data-match={!!visible}
                key={day}
                style={
                  i === 0
                    ? {
                        gridColumnStart:
                          ((new Date(day).getUTCDay() + 6) % 7) + 1,
                      }
                    : undefined
                }
              >
                <button
                  aria-pressed={day === selected}
                  onClick={() => select(day)}
                  disabled={!visible}
                >
                  <strong>{onDay(day, true)}</strong>
                  {visible && (
                    <>
                      <span>{v?.content.topic || "Libre"}</span>
                      {current && (
                        <span
                          className={
                            "badge " + (label === "Prêt" ? "good" : "")
                          }
                        >
                          {label}
                        </span>
                      )}
                    </>
                  )}
                </button>
                {selected === day && visible && (
                  <div className="detail-mobile tile">{detail}</div>
                )}
              </div>
            );
          })}
        </div>
        <p className="muted no-results">
          Aucun créneau ne correspond à ces filtres.
        </p>
      </section>
    </>
  );
}
