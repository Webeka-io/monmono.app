import { useState, useRef, useEffect, useEffectEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CheckCircle2,
  Clapperboard,
  Play,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { skills } from "@/lib/catalog";
import type { Dossier } from "@/lib/library/catalogue";
import type { LibraryRow, LibrarySnapshot } from "@/lib/library/types";
import type { LibraryCommand, administer } from "@/lib/library/admin";
import { Modal, useStudio, when } from "./common";
import { Attest, Evidence, Player, Rework } from "./Review";

type Reply = Awaited<ReturnType<typeof administer>>;
type Run = (cmd: LibraryCommand) => Promise<Reply | null>;
type Version = NonNullable<LibraryRow["version"]>;
const api = "/api/studio-paco/library";
const formats = {
  defi: "Le défi de Paco",
  lecon: "La leçon de Paco",
  erreur: "L’erreur classique",
  examen: "Objectif examen",
};
const gearbox = {
  manual: "Manuelle",
  auto: "Automatique",
  all: "Les deux boîtes",
};
const statuses = {
  idle: "À produire",
  queued: "En attente",
  writing: "Rédaction",
  rendering: "Montage",
  ready: "À vérifier",
  approved: "Validée",
  demo: "Démonstration",
  blocked: "Bloquée",
};
const amount = (n: number) =>
  n.toLocaleString("fr-FR", { maximumFractionDigits: 4 });
function elapsed(ms: number) {
  const n = Math.round(ms / 1000);
  return n >= 60
    ? Math.floor(n / 60) + " min " + String(n % 60).padStart(2, "0") + " s"
    : n + " s";
}
function selectable(row: LibraryRow) {
  return (
    row.state === "ready" &&
    row.version &&
    !row.version.test_only &&
    row.reviewed
  );
}

function Challenge({
  run,
  v,
  d,
  busy,
}: {
  run: Run;
  v: Version;
  d: Extract<Dossier, { format: "defi" }>;
  busy: boolean;
}) {
  const [clip, set] = useState<Pick<Reply, "poster" | "url" | "vtt">>();
  const [choice, choose] = useState<number>();
  const [ended, end] = useState(false);
  async function load(index?: number) {
    const value = await run({
      action: "preview",
      versionId: v.id,
      segment: index === undefined ? "question" : "correction",
    });
    if (value?.url) {
      set(value);
      choose(index);
      end(false);
    }
  }
  return (
    <section className="card stack">
      <h2>Tester le défi côté élève</h2>
      {!clip ? (
        <button disabled={busy} onClick={() => load()}>
          <Play />
          Voir la question
        </button>
      ) : (
        <>
          <div className="player">
            <video
              key={clip.url + String(choice)}
              src={clip.url}
              aria-label={choice === undefined ? "Question" : "Correction"}
              controls
              playsInline
              poster={choice === undefined ? clip.poster : undefined}
              onEnded={() => end(true)}
            >
              {clip.vtt && (
                <track
                  kind="captions"
                  label="Français"
                  srcLang="fr"
                  src={
                    "data:text/vtt;charset=utf-8," +
                    encodeURIComponent(clip.vtt)
                  }
                />
              )}
            </video>
          </div>
          {(ended || choice !== undefined) && (
            <>
              <strong>{d.question}</strong>
              {d.choices.map((answer, index) => (
                <button
                  key={answer}
                  aria-pressed={choice === index}
                  disabled={busy}
                  onClick={() => load(index)}
                >
                  {answer}
                </button>
              ))}
            </>
          )}
          {choice !== undefined && (
            <div role="status" className="tile stack tight">
              <strong>
                {choice === d.answer ? "Bonne réponse" : "À revoir"}
              </strong>
              <p>{d.feedback[choice]}</p>
            </div>
          )}
          <button className="link" disabled={busy} onClick={() => load()}>
            Rejouer la question
          </button>
        </>
      )}
    </section>
  );
}

function Detail({
  row,
  snapshot,
  run,
  busy,
  error,
  back,
  approve,
  next,
}: {
  row: LibraryRow;
  snapshot: LibrarySnapshot;
  run: Run;
  busy: boolean;
  error?: string;
  back: () => void;
  approve: (rows: LibraryRow[]) => void;
  next?: () => void;
}) {
  const [seen, mark] = useState(false);
  const { s, refresh, go } = useStudio();
  const [draft, setDraft] = useState<string>();
  const episode = draft && s.episodes.find((e) => e.id === draft);
  const editable =
    episode && s.versions.find((v) => v.id === episode.current_version_id);
  const v = row.version!;
  const d = v.dossier;
  const canAdapt =
    row.state === "approved" &&
    !v.test_only &&
    (d.format === "examen" || /^paco-app-(09|1[012])$/.test(d.id));
  const released = row.approvals.find((a) => a.id === row.published_id);
  const later = snapshot.items.find((item) => item.brief.id === d.nextId);
  return (
    <>
      <div className="row spread">
        <button onClick={back} disabled={busy}>
          <ArrowLeft />
          Les 30 épisodes
        </button>
        <strong>
          {d.id} · V{v.revision} · {statuses[row.state]}
        </strong>
      </div>
      <div className="editor preview">
        <Player
          busy={busy}
          onWatch={mark}
          durationMs={v.durationMs}
          load={async () => {
            const reply = await run({
              action: "preview",
              versionId: v.id,
              segment: "master",
            });
            return reply?.url
              ? { src: reply.url, vtt: reply.vtt, poster: reply.poster }
              : null;
          }}
        >
          <small>Master privé · {when(v.created_at)}</small>
          <small>Empreinte de version · {v.fingerprint}</small>
        </Player>
        <div className="stack">
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          {v.test_only && (
            <p className="warn">
              Démonstration privée. Cette version ne peut être ni approuvée ni
              proposée aux élèves.
            </p>
          )}
          <section className="card stack">
            <div className="row">
              <span className="badge info">{formats[d.format]}</span>
              <strong>
                {d.group} · {skills[d.skill]}
              </strong>
              <small>{gearbox[d.gearbox]}</small>
            </div>
            <h2>{d.title}</h2>
            <p>{d.objective}</p>
            <small>
              {v.model} · {d.level} · Difficulté {d.difficulty}/3
            </small>
            {row.instruction && (
              <p className="notice">Consigne · {row.instruction}</p>
            )}
            <div className="tile stack tight">
              <h3>Pour la prochaine leçon</h3>
              <p>{d.lessonGoal}</p>
              <strong>Suite proposée</strong>
              <p>{later?.brief.title ?? d.nextId}</p>
            </div>
            <details>
              <summary>Scène, chapitres et transcription</summary>
              <div className="stack tight">
                <p>{d.scene}</p>
                <p>Indice · {d.cue}</p>
                <p>Trajectoires · {d.trajectory}</p>
                <p>Miniature · {d.thumbnail}</p>
                {d.prerequisites.length > 0 && (
                  <p>Prérequis · {d.prerequisites.join(" · ")}</p>
                )}
                {v.chapters.map(({ title, ms }) => (
                  <strong key={ms}>
                    {elapsed(ms)} · {title}
                  </strong>
                ))}
                {d.beats.map((b, i) => (
                  <div key={i} className="rule">
                    <p>{b.text}</p>
                    <small>
                      {b.action} · {b.gesture}
                    </small>
                  </div>
                ))}
              </div>
            </details>
          </section>
          {d.format === "defi" && (
            <Challenge d={d} run={run} v={v} busy={busy} />
          )}
          <section className="card stack">
            <h2>Sources et droits</h2>
            <Evidence sources={d.sources} />
            <p>
              Droits à contrôler pour l’app · Voix Mon Mono – Paco,
              illustrations et musique du kit privé, miniature et signature.
            </p>
            {row.reason && <p className="warn">{row.reason}</p>}
            {row.state === "ready" &&
              !v.test_only &&
              (row.reviewed ? (
                <>
                  <strong>
                    <CheckCircle2 size={20} /> Relecture confirmée · V
                    {v.revision}
                  </strong>
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => approve([row])}
                  >
                    Valider pour l’app
                  </button>
                  {next && (
                    <button disabled={busy} onClick={next}>
                      Relire la vidéo suivante <ArrowRight />
                    </button>
                  )}
                </>
              ) : (
                <Attest
                  busy={busy}
                  finished={seen}
                  disabled={false}
                  labels={[
                    "J’ai vérifié le sens des scènes, les réponses, le son et les sous-titres.",
                    "J’ai contrôlé les documents et la validité des preuves.",
                    "Je confirme les droits des médias pour l’app.",
                  ]}
                  submit={() =>
                    void run({
                      action: "review",
                      versionId: v.id,
                      sources: true,
                      scene: true,
                      rights: true,
                    })
                  }
                />
              ))}
            {["ready", "approved", "demo"].includes(row.state) && (
              <Rework
                busy={busy}
                error={error}
                library
                decide={async (replace, instruction) => {
                  const reply = await run({
                    action: replace ? "reject" : "correct",
                    versionId: v.id,
                    instruction,
                  });
                  if (reply) back();
                  return !!reply;
                }}
              />
            )}
          </section>
          {!!row.approvals.length && (
            <section className="card stack">
              <h2>Accès à l’épisode</h2>
              {released ? (
                <>
                  <p>
                    V{released.revision} ·{" "}
                    {snapshot.enabled && snapshot.appLive
                      ? "Disponible pour les élèves éligibles"
                      : "Accès suspendu"}
                  </p>
                  <button
                    disabled={busy}
                    className="danger"
                    onClick={() => {
                      if (
                        confirm(
                          "Retirer immédiatement cette version de l’app ?",
                        )
                      )
                        void run({
                          action: "unpublish",
                          versionId: released.id,
                        });
                    }}
                  >
                    Dépublier la version
                  </button>
                </>
              ) : (
                <p>Aucune version en ligne.</p>
              )}
              {row.approvals
                .filter((a) => a.id !== row.published_id)
                .map((a) => (
                  <button
                    key={a.id}
                    disabled={busy}
                    onClick={() => {
                      if (
                        confirm(
                          "Rétablir la version approuvée V" +
                            a.revision +
                            " après contrôle de sa compatibilité ?",
                        )
                      )
                        void run({ action: "restore", versionId: a.id });
                    }}
                  >
                    Restaurer la version V{a.revision}
                  </button>
                ))}
            </section>
          )}
          {canAdapt && (
            <section className="card stack">
              <h2>Déclinaison facultative</h2>
              <p>
                La copie reste privée. Elle a sa propre relecture et aucun
                créneau de diffusion.
              </p>
              {draft ? (
                <>
                  <strong role="status">
                    Brouillon disponible dans Épisodes.
                  </strong>
                  {editable ? (
                    <button onClick={() => go("edit", editable)}>
                      Ouvrir dans l’éditeur
                    </button>
                  ) : (
                    <button onClick={() => refresh()}>
                      Actualiser les épisodes
                    </button>
                  )}
                </>
              ) : (
                <button
                  disabled={busy}
                  onClick={async () => {
                    const reply = await run({
                      action: "fork",
                      versionId: v.id,
                    });
                    if (reply?.episodeId) {
                      setDraft(reply.episodeId);
                      await refresh();
                    }
                  }}
                >
                  Préparer un brouillon social
                </button>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}

function Overview({
  data,
  run,
  busy,
}: {
  data: LibrarySnapshot;
  run: Run;
  busy: boolean;
}) {
  const { items, estimate } = data;
  const rendered = items.filter((r) => r.version && !r.version.test_only);
  const ready = rendered.filter((r) => r.state === "ready").length;
  const available =
    data.appLive && data.enabled
      ? items.filter((r) => r.published_id).length
      : 0;
  const ongoing = items.filter((r) =>
    ["queued", "writing", "rendering"].includes(r.state),
  ).length;
  const blocked = items.filter((r) => r.state === "blocked").length;
  return (
    <section className="card stack">
      <div className="row spread">
        <h2>
          <BookOpen size={20} /> Lot initial · <small>paco-app-30-v1</small>
        </h2>
        <span className={"badge " + (available ? "good" : "")}>
          {!data.appLive
            ? "Accès coupé côté serveur"
            : data.enabled
              ? "Accès autorisé"
              : "Accès suspendu"}
        </span>
      </div>
      <div className="triptych">
        <div className="tile stack tight">
          <strong>Prêtes à vérifier · {ready}/30</strong>
          <small>
            {ongoing} en cours · {blocked} bloquée{blocked > 1 ? "s" : ""}
          </small>
        </div>
        <div className="tile stack tight">
          <strong>Disponibles aux élèves · {available}/30</strong>
          <small>
            Durée hors essais ·{" "}
            {elapsed(
              rendered.reduce((sum, r) => sum + r.version!.durationMs, 0),
            )}
          </small>
        </div>
        <div className="tile stack tight">
          <strong>Plafonds du lot entier</strong>
          <small>
            Rédaction et recherche · {amount(data.spentUSD)} /{" "}
            {amount(data.limits.usd)} USD
          </small>
          <small>
            Voix · {amount(data.credits)} / {amount(data.limits.credits)}{" "}
            caractères ({amount(data.spent)} €)
          </small>
          <small>
            Coûts estimés, réservations incluses · {data.pending} à rapprocher
          </small>
        </div>
      </div>
      {data.notice && <p className="notice">{data.notice}</p>}
      <details open={!data.active}>
        <summary>Estimation des réservations pour 30 épisodes</summary>
        <p>
          {amount(estimate.minutes)} min · {amount(estimate.characters)}{" "}
          caractères · {estimate.requests} appels Astra · {estimate.searches}{" "}
          recherches
        </p>
        <p>
          Gateway ·{" "}
          {estimate.usd === null
            ? "tarifs de rédaction ou de recherche absents"
            : amount(estimate.usd) +
              " USD maximum hors reprise pour le texte et la recherche"}
          . Le coût réel varie. Le service vérifie le budget avant chaque appel
          et s’arrête avant de dépasser {amount(data.limits.usd)} USD ou tout
          plafond plus bas.
        </p>
        <p>
          Voix ·{" "}
          {estimate.voice === null
            ? "coût inconnu"
            : amount(estimate.voice) + " €"}
          .
        </p>
        <small>
          Vérifie les crédits du projet et le diagnostic dans Réglages avant de
          démarrer. Les pilotes 10, 13, 14 et 29 passent en premier.
        </small>
      </details>
      <div className="row">
        {(!data.active || blocked > 0) && (
          <button
            className="solid"
            disabled={busy}
            onClick={() => {
              if (
                confirm(
                  "Autoriser cette production privée dans les plafonds configurés ? Elle peut consommer des crédits Gateway.",
                )
              )
                void run({ action: data.active ? "resume" : "start" });
            }}
          >
            <Clapperboard />
            {data.active
              ? "Reprendre les épisodes bloqués"
              : "Produire les 30 vidéos"}
          </button>
        )}
        {data.enabled ? (
          <button
            className="danger"
            disabled={busy}
            onClick={() => void run({ action: "suspend" })}
          >
            Suspendre l’accès des élèves
          </button>
        ) : (
          <button
            disabled={busy || !data.appLive}
            onClick={() => {
              if (
                confirm("Ouvrir les versions approuvées aux élèves éligibles ?")
              )
                void run({ action: "enable" });
            }}
          >
            Autoriser l’accès des élèves
          </button>
        )}
      </div>
    </section>
  );
}

type Filter = "group" | "skill" | "gearbox" | "format" | "state";
const filters: Record<Filter, string> = {
  group: "Compétence",
  skill: "Thème",
  gearbox: "Boîte",
  format: "Format",
  state: "Statut",
};
const options: Record<Filter, Record<string, string>> = {
  group: { C1: "C1", C2: "C2", C3: "C3", C4: "C4", EX: "EX" },
  skill: skills,
  gearbox,
  format: formats,
  state: statuses,
};
function Catalogue({
  data,
  busy,
  show,
  approve,
}: {
  data: LibrarySnapshot;
  busy: boolean;
  show: (v: string) => void;
  approve: (rows: LibraryRow[]) => void;
}) {
  const [filter, pick] = useState<Partial<Record<Filter, string>>>({});
  const [ids, choose] = useState<string[]>([]);
  const rows = data.items.filter((r) =>
    (Object.keys(filter) as Filter[]).every(
      (k) => !filter[k] || filter[k] === (k === "state" ? r.state : r.brief[k]),
    ),
  );
  const eligible = rows.filter(selectable);
  const batch = eligible.filter((r) => ids.includes(r.version!.id));
  return (
    <section className="card stack">
      <div className="row spread">
        <h2>
          {rows.length} épisode{rows.length > 1 ? "s" : ""}
        </h2>
        {!!eligible.length && (
          <div className="row">
            <button
              className="link"
              onClick={() =>
                choose(
                  batch.length === eligible.length
                    ? []
                    : eligible.map((r) => r.version!.id),
                )
              }
            >
              {batch.length === eligible.length
                ? "Tout désélectionner"
                : "Sélectionner les épisodes relus"}
            </button>
            <button
              className="primary"
              disabled={busy || !batch.length}
              onClick={() => approve(batch)}
            >
              Valider la sélection pour l’app ({batch.length})
            </button>
          </div>
        )}
      </div>
      <div className="catalogue-filters">
        {(Object.keys(filters) as Filter[]).map((k) => (
          <label key={k}>
            {filters[k]}
            <select
              value={filter[k] ?? ""}
              onChange={(e) => pick({ ...filter, [k]: e.target.value })}
            >
              <option value="">Tous</option>
              {Object.entries(options[k]).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="library-list">
        {rows.map((r) => {
          const { brief: b, version: v } = r;
          return (
            <article className="week-row" key={b.id}>
              <span className="symbol">{b.id.slice(-2)}</span>
              <div className="week-copy">
                <strong>{b.title}</strong>
                <small>
                  {b.group} · {formats[b.format]} · {skills[b.skill]} ·{" "}
                  {gearbox[b.gearbox]}
                </small>
                <small>
                  {v
                    ? "V" +
                      v.revision +
                      " · " +
                      elapsed(v.durationMs) +
                      " · " +
                      v.model
                    : "Durée cible · " + b.seconds + " s"}
                  {r.attempts ? " · " + r.attempts + " essai(s)" : ""}
                </small>
                {r.reason && <small className="row-error">{r.reason}</small>}
              </div>
              <span
                className={
                  "badge " +
                  (r.state === "blocked"
                    ? "bad"
                    : r.state === "ready"
                      ? "info"
                      : r.state === "approved"
                        ? "good"
                        : "")
                }
              >
                {selectable(r) ? "Relue" : statuses[r.state]}
              </span>
              <div className="row week-action">
                {selectable(r) && v && (
                  <label>
                    <input
                      type="checkbox"
                      aria-label={"Sélectionner " + b.title}
                      checked={ids.includes(v.id)}
                      onChange={(e) =>
                        choose(
                          e.target.checked
                            ? [...ids, v.id]
                            : ids.filter((id) => id !== v.id),
                        )
                      }
                    />
                  </label>
                )}
                {v && (
                  <button
                    disabled={busy}
                    aria-label={"Voir · " + b.title}
                    onClick={() => show(v.id)}
                  >
                    <Play />
                    Voir
                  </button>
                )}
              </div>
            </article>
          );
        })}
        {!rows.length && <p>Aucun épisode pour ces filtres.</p>}
      </div>
    </section>
  );
}

export function Classroom() {
  const { s } = useStudio();
  const [data, set] = useState<LibrarySnapshot>();
  const [busy, wait] = useState(false);
  const [error, warn] = useState("");
  const [selected, open] = useState<string>();
  const [batch, approve] = useState<LibraryRow[]>();
  const [results, list] = useState<Reply["results"]>();
  const locked = useRef(false);
  const updating = useRef<AbortController | null>(null);
  async function refresh() {
    if (locked.current || updating.current) return;
    const c = new AbortController();
    updating.current = c;
    try {
      const response = await fetch(api, {
        cache: "no-store",
        signal: c.signal,
      });
      if (!response.ok) throw Error();
      const next: LibrarySnapshot = await response.json();
      if (!c.signal.aborted) {
        set(next);
        warn("");
      }
    } catch {
      if (!c.signal.aborted)
        warn(
          "Vidéothèque indisponible. Vérifie ton accès et les migrations, puis actualise.",
        );
    } finally {
      if (updating.current === c) updating.current = null;
    }
  }
  const poll = useEffectEvent(refresh);
  const pending = data?.items.some((r) =>
    ["queued", "writing", "rendering"].includes(r.state),
  );
  useEffect(() => {
    const timer = setTimeout(() => poll(), 0);
    return () => {
      clearTimeout(timer);
      updating.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (!pending) return;
    const id = setInterval(() => {
      if (!document.hidden) void poll();
    }, 10000);
    return () => clearInterval(id);
  }, [pending]);
  const run: Run = async (command) => {
    if (locked.current) return null;
    locked.current = true;
    updating.current?.abort();
    wait(true);
    warn("");
    try {
      const res = await fetch(api, {
        method: "POST",
        cache: "no-store",
        headers: {
          "Content-Type": "application/json",
          "x-studio-user": s.userId,
        },
        body: JSON.stringify(command),
      });
      const reply = await res.json();
      if (!res.ok) {
        warn(reply.error || "Opération refusée.");
        return null;
      }
      set(reply.snapshot);
      return reply;
    } catch {
      warn(
        "Réponse indisponible. Actualise la vidéothèque pour vérifier le résultat.",
      );
      return null;
    } finally {
      wait(false);
      locked.current = false;
    }
  };
  function show(id?: string) {
    open(id);
    warn("");
    window.scrollTo({ top: 0 });
  }
  const current = data?.items.find(
    (i) => i.version?.id === selected && selected,
  );
  const next = data?.items.find(
    (i) =>
      i.state === "ready" && !i.reviewed && i.version && !i.version.test_only,
  );
  return (
    <>
      <div className="row spread">
        <span className="row">
          <ShieldCheck size={18} /> Accès réservé aux élèves éligibles après
          validation
        </span>
        <button disabled={busy} onClick={() => refresh()}>
          <RefreshCw />
          Actualiser le lot
        </button>
      </div>
      {error && !current && !batch && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && <p role="status">Lecture du catalogue…</p>}
      {data &&
        (current ? (
          <Detail
            key={current.version!.id}
            row={current}
            snapshot={data}
            busy={busy}
            run={run}
            error={error}
            back={() => show()}
            approve={approve}
            next={next ? () => show(next.version!.id) : undefined}
          />
        ) : (
          <>
            <Overview data={data} run={run} busy={busy} />
            <Catalogue data={data} busy={busy} show={show} approve={approve} />
          </>
        ))}
      {batch && (
        <Modal
          title="Valider pour l’app"
          close={() => {
            if (!busy) {
              approve(undefined);
              list(undefined);
            }
          }}
        >
          <p>
            Cette validation concerne uniquement les versions et les fichiers
            relus ci-dessous.
          </p>
          {batch.map((row) => {
            const result = results?.find(
              (r) => r.versionId === row.version!.id,
            );
            return (
              <div key={row.version!.id} className="rule stack tight">
                <strong>
                  {row.brief.title} · V{row.version!.revision}
                </strong>
                {result &&
                  (result.ok ? (
                    <span className="badge good">
                      <BadgeCheck />
                      Validée
                    </span>
                  ) : (
                    <p className="error">{result.error}</p>
                  ))}
              </div>
            );
          })}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          {results ? (
            <button
              className="solid"
              onClick={() => {
                list(undefined);
                approve(undefined);
                show();
              }}
            >
              Retour à la vidéothèque
            </button>
          ) : (
            <button
              disabled={busy}
              className="primary"
              onClick={async () => {
                const reply = await run({
                  action: "approve",
                  versionIds: batch.map((r) => r.version!.id),
                });
                if (reply) list(reply.results);
              }}
            >
              Confirmer la validation
            </button>
          )}
        </Modal>
      )}
    </>
  );
}
