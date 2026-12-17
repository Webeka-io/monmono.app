import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  PauseCircle,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  accounts,
  type Delivery,
  type Role,
  type Platform,
} from "@/lib/studio/types";
import {
  issueHints,
  DeliveryState,
  Network,
  labels,
  platforms,
  slotVersion,
  useStudio,
  when,
  onDay,
  targets,
  validLink,
  slotState,
} from "./common";
import { Suspend } from "./Dashboard";
import Tiktok from "./Tiktok";
import { Automation } from "./Automation";
import { VocalBudget } from "./VocalBudget";
import { MakePairing } from "./MakePairing";

const make = "https://eu1.make.com/1026124/scenarios/9240027";
const consoles = {
  instagram: "https://www.instagram.com/monmono.app/",
  facebook: "https://www.facebook.com/" + accounts.facebook,
  youtube: "https://www.youtube.com/channel/" + accounts.youtube,
  tiktok: "https://www.tiktok.com/",
};
function Reconcile({ delivery: d }: { delivery: Delivery }) {
  const { s, run, busy } = useStudio();
  const [open, toggle] = useState(false);
  const [result, choose] = useState<"unknown" | "absent" | "published">(
    "unknown",
  );
  const [link, setLink] = useState(d.link || "");
  const [externalId, setExternalId] = useState(d.external_id || "");
  const [ack, setAck] = useState(false);
  const attempts = s.attempts.filter((a) => a.delivery_id === d.id);
  return (
    <article className="stack rule">
      <div className="row spread">
        <Network id={d.platform} />
        <DeliveryState d={d} />
      </div>
      <div className="fields">
        <div>
          <small>Compte cible</small>
          <p>{d.account_id}</p>
        </div>
        <div>
          <small>Identifiant externe</small>
          <p>{d.external_id || "Non reçu"}</p>
        </div>
      </div>
      {d.link && d.state === "published" && validLink(d.link) && (
        <a target="_blank" rel="noreferrer" href={d.link}>
          Voir la publication confirmée <ExternalLink size={16} />
        </a>
      )}
      {d.error && (
        <p className="error">
          {issueHints[d.error] ||
            "Incident à vérifier dans le journal Make et sur le compte cible."}{" "}
          <code>{d.error}</code>
        </p>
      )}
      {d.state === "submitted" && (
        <p className="notice">
          Le diffuseur a reçu le contenu. La visibilité publique reste à
          confirmer.
        </p>
      )}
      <details>
        <summary>Historique des tentatives ({attempts.length})</summary>
        {!attempts.length ? (
          <p>Aucun départ enregistré.</p>
        ) : (
          attempts.map((a) => (
            <div key={a.id} className="tile">
              <strong>{when(a.created_at)}</strong>
              <p>
                {a.outcome ? issueHints[a.outcome] || a.outcome : "Sans reçu"}{" "}
                {a.received_at && " · " + when(a.received_at)}
              </p>
              <small>{a.external_id}</small>
            </div>
          ))
        )}
      </details>
      {["unknown", "submitted"].includes(d.state) && (
        <>
          <button onClick={() => toggle(!open)} aria-expanded={open}>
            <Eye />
            Vérifier chez le diffuseur
          </button>
          {open && (
            <form
              className="tile stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  ack &&
                  (await run(
                    {
                      action: "verify",
                      deliveryId: d.id,
                      result,
                      link: result === "published" ? link : "",
                      externalId: result === "published" ? externalId : "",
                    },
                    "Contrôle enregistré.",
                  ))
                ) {
                  toggle(false);
                  setAck(false);
                }
              }}
            >
              <p>
                Consulte{" "}
                <a target="_blank" rel="noreferrer" href={make}>
                  le journal Make
                </a>{" "}
                et{" "}
                <a target="_blank" rel="noreferrer" href={consoles[d.platform]}>
                  le compte sur {platforms[d.platform]}
                </a>
                . Compare l’identifiant, l’heure et la vidéo.
              </p>
              <label>
                Résultat du contrôle
                <select
                  value={result}
                  onChange={(e) => {
                    choose(e.target.value as typeof result);
                    setAck(false);
                  }}
                >
                  <option value="unknown">Toujours incertain</option>
                  <option value="published">Publication visible</option>
                  <option value="absent">
                    Absence confirmée par l’opérateur
                  </option>
                </select>
              </label>
              {result === "published" && (
                <>
                  <label>
                    Identifiant de publication
                    <input
                      required
                      value={externalId}
                      onChange={(e) => {
                        setExternalId(e.target.value);
                        setAck(false);
                      }}
                    />
                  </label>
                  <label>
                    Lien vérifié
                    <input
                      required
                      type="url"
                      value={link}
                      onChange={(e) => {
                        setLink(e.target.value);
                        setAck(false);
                      }}
                    />
                  </label>
                </>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={ack}
                  onChange={(e) => setAck(e.target.checked)}
                />
                J’ai confronté le journal au compte cible et je confirme ce
                résultat.
              </label>
              <button className="solid" disabled={busy || !ack}>
                Enregistrer le contrôle
              </button>
            </form>
          )}
        </>
      )}
      {d.state === "failed_before_send" && (
        <button
          className="danger"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                "Réarmer uniquement " +
                  platforms[d.platform] +
                  " après correction ? Cela autorise une nouvelle réservation Make du même jour.",
              )
            )
              void run(
                { action: "rearm", deliveryId: d.id },
                "Destination réarmée. Aucun envoi direct depuis le Studio.",
              );
          }}
        >
          <RotateCcw />
          Réarmer cette destination
        </button>
      )}
    </article>
  );
}

export function Deliveries() {
  const { s } = useStudio();
  const [day, pick] = useState("");
  const [platform, filter] = useState("");
  const slots = s.slots
    .filter(
      (slot) =>
        (!day || slot.day === day) &&
        (!platform || targets(s, slot).some((d) => d.platform === platform)),
    )
    .sort((a, b) => b.day.localeCompare(a.day));
  return (
    <>
      <div className="row spread">
        <p className="muted">
          Chaque réseau a son propre reçu. Un envoi accepté ne peut plus être
          annulé.
        </p>
        <Suspend />
      </div>
      <div className="fields">
        <label>
          Date à Paris
          <input
            type="date"
            value={day}
            onChange={(e) => pick(e.target.value)}
          />
        </label>
        <label>
          Destination
          <select value={platform} onChange={(e) => filter(e.target.value)}>
            <option value="">Tous les réseaux</option>
            {Object.entries(platforms).map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="split start">
        <div className="stack">
          {!slots.length && (
            <p className="card">Aucune diffusion pour cette sélection.</p>
          )}
          {slots.map((slot) => (
            <section key={slot.id} className="card stack">
              <div className="row spread">
                <time>{onDay(slot.day)} à 18 h</time>
                <span className="badge">{slotState(s, slot)}</span>
              </div>
              <h2>{slotVersion(s, slot).content.topic}</h2>
              {!targets(s, slot).length && <p>Aucune réservation reçue.</p>}
              {targets(s, slot)
                .filter((d) => !platform || d.platform === platform)
                .map((d) => (
                  <Reconcile key={d.id} delivery={d} />
                ))}
            </section>
          ))}
        </div>
        <aside className="card stack">
          <h2>Journal du Studio</h2>
          {!s.events.length && <p>Aucun événement enregistré.</p>}
          {s.events.map((ev, i) => (
            <div className="rule" key={i}>
              <small>{when(ev.created_at)}</small>
              <p>{issueHints[ev.kind] || ev.kind}</p>
              <small>{ev.detail}</small>
            </div>
          ))}
        </aside>
      </div>
    </>
  );
}

const metrics = {
  views: "Vues",
  retention: "Rétention",
  reactions: "Réactions",
  shares: "Partages",
  comments: "Commentaires",
  clicks: "Clics vers monmono.app",
};
const columns =
  "platform,external_id,collected_at,views,retention,reactions,shares,comments,clicks";
function MetricsRow({
  platform,
  first,
}: {
  platform: Platform;
  first: string;
}) {
  const { s } = useStudio();
  const slots = s.slots.filter((sl) => sl.day >= first && sl.day <= s.today);
  const published = s.deliveries.filter(
    (d) =>
      d.platform === platform &&
      d.state === "published" &&
      slots.some((sl) => sl.id === d.slot_id),
  );
  const rows = published.map(
    (d) =>
      s.metrics
        .filter(
          (row) =>
            row.platform === platform && row.external_id === d.external_id,
        )
        .sort((a, b) => b.collected_at.localeCompare(a.collected_at))[0],
  );
  return (
    <article className="card stack">
      <div className="row spread">
        <Network id={platform} />
        <span className="badge info">
          {published.length} publication{published.length > 1 ? "s" : ""}{" "}
          confirmée{published.length > 1 ? "s" : ""}
        </span>
      </div>
      <dl className="fields">
        {(Object.keys(metrics) as (keyof typeof metrics)[]).map((k) => {
          const values = rows
            .map((r) => r?.[k])
            .filter((n): n is number => typeof n === "number");
          const total = values.reduce((sum, n) => sum + n, 0);
          return (
            <div key={k}>
              <dt className="muted">{metrics[k]}</dt>
              <dd>
                <strong>
                  {values.length
                    ? k === "retention"
                      ? (total / values.length).toLocaleString("fr-FR", {
                          maximumFractionDigits: 2,
                        }) + " %"
                      : total.toLocaleString("fr-FR")
                    : "Donnée indisponible"}
                </strong>
                {values.length > 0 && values.length < rows.length && (
                  <small>
                    {" "}
                    · {values.length}/{rows.length}
                  </small>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <details>
        <summary>Sources et collectes</summary>
        {!published.length && <p>Donnée indisponible</p>}
        {published.map((d, i) => (
          <div key={d.id} className="tile">
            <b>{d.external_id}</b>
            <p>
              {rows[i]
                ? rows[i].source + " · " + when(rows[i].collected_at)
                : "Donnée indisponible"}
            </p>
          </div>
        ))}
      </details>
    </article>
  );
}

export function Stats() {
  const { s, run, busy, notify } = useStudio();
  const [days, range] = useState(7);
  const first = new Date(Date.parse(s.today) - 86400000 * (days - 1))
    .toISOString()
    .slice(0, 10);
  return (
    <>
      <div className="row spread">
        <div className="seg">
          {[7, 30].map((n) => (
            <button key={n} aria-pressed={n === days} onClick={() => range(n)}>
              {n} jours
            </button>
          ))}
        </div>
        <small>
          {onDay(first, true)} – {onDay(s.today, true)}
        </small>
      </div>
      <p>
        Créneaux publiés et confirmés sur la période. Les compteurs utilisent la
        collecte la plus récente de chaque vidéo. La rétention est la moyenne
        des pourcentages renseignés.
      </p>
      <div className="fields">
        {(Object.keys(platforms) as Platform[]).map((id) => (
          <MetricsRow key={id} platform={id} first={first} />
        ))}
      </div>
      <section className="card stack">
        <h2>
          <FileSpreadsheet size={22} /> Importer les statistiques
        </h2>
        <p>
          Les accès de Make ne donnent pas accès aux statistiques. Exporte les
          données de chaque réseau et conserve les compteurs cumulés par
          publication. Les cellules inconnues restent vides.
        </p>
        <details>
          <summary>Format et définitions</summary>
          <div className="stack">
            <code>{columns}</code>
            <p>
              Une ligne par publication et relevé. Plateforme en minuscules,
              identifiant externe conservé comme texte, date ISO avec fuseau.
              Utilise une virgule ou un point-virgule. Maximum 500 lignes et 128
              ko.
            </p>
            <p>
              Vues du Reel ou du Short selon le compteur du réseau, part moyenne
              regardée de 0 à 100 %, réactions sur Facebook ou mentions J’aime
              sur les autres réseaux, partages, commentaires et clics attribués
              au site. Les définitions de vues peuvent varier. Ne cumule pas les
              plateformes.
            </p>
            <a
              download="paco-statistiques.csv"
              href={
                "data:text/csv;charset=utf-8," +
                encodeURIComponent(columns + "\n")
              }
            >
              Télécharger l’en-tête CSV
            </a>
          </div>
        </details>
        <label>
          Fichier de mesures CSV
          <input
            type="file"
            accept=".csv,text/csv"
            disabled={busy}
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              if (f.size > 128000 || !f.name.toLowerCase().endsWith(".csv"))
                return notify("Choisis un CSV de 128 ko maximum.", true);
              try {
                await run(
                  { action: "metrics", csv: await f.text() },
                  "Mesures importées.",
                );
              } catch {
                notify("Lecture du CSV impossible.", true);
              }
            }}
          />
        </label>
      </section>
    </>
  );
}

function Members() {
  const { run, busy } = useStudio();
  const [userId, setId] = useState("");
  const [role, setRole] = useState<Role | "remove">("editor");
  return (
    <form
      className="card stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (
          confirm(
            "Confirmer cette modification d’accès au Studio pour " +
              userId +
              " ?",
          ) &&
          (await run({ action: "member", userId, role }, "Accès mis à jour."))
        )
          setId("");
      }}
    >
      <h2>
        <ShieldCheck size={19} /> Accès au Studio
      </h2>
      <p>
        Un éditeur prépare des brouillons. Un administrateur gère également les
        validations, la diffusion et les droits d’accès.
      </p>
      <label>
        UUID d’un utilisateur Supabase existant
        <input
          required
          value={userId}
          onChange={(e) => setId(e.target.value.trim())}
        />
      </label>
      <label>
        Accès
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as Role | "remove")}
        >
          <option value="editor">Éditeur</option>
          <option value="admin">Administrateur</option>
          <option value="remove">Retirer l’accès</option>
        </select>
      </label>
      <button disabled={busy || !userId}>Modifier l’accès</button>
    </form>
  );
}

function Guide() {
  return (
    <details className="card">
      <summary>Procédure de mise en service et de retour arrière</summary>
      <ol>
        <li>
          Applique les migrations en local, vérifie les prérequis, teste la
          prévisualisation. Après autorisation, déploie l’API et contrôle sur
          www.monmono.app les chemins exacts, la clé obligatoire, les réponses
          sans cache ni redirection.
        </li>
        <li>
          Dans le scénario 9240027, associe uniquement au module 3 une connexion
          HTTP par clé d’API, en-tête <code>X-Paco-Key</code>, domaine
          www.monmono.app. Utilise la clé dédiée du Studio. Protège les
          journaux. Les autres appels HTTP gardent leurs jetons temporaires ou
          URL signée.
        </li>
        <li>
          En diagnostic, contrôle la date et la chaîne YouTube. Mets le module 1
          en <code>preflight</code>, TikTok sur <code>off</code>, diffusion
          coupée. Vérifie sous <code>3.data</code> l’heure de Paris, les
          comptes, les types, les contrôles et l’absence d’envoi. En cas
          d’écart, corrige les correspondances et les tests avant tout passage
          réel.
        </li>
        <li>
          Laisse Make en pause pendant la simulation locale des trois branches
          et de leurs reçus. Une fois le premier épisode réel validé, les
          comptes confirmés, les tests réussis et la mise en service autorisée,
          active le serveur puis le Studio, passe en <code>live</code> et active
          ce seul scénario. Surveille les trois reçus au prochain 18 h sans
          lancement manuel.
        </li>
        <li>
          Pour TikTok, connecte le compte, autorise la version et ses options,
          teste la quatrième branche en simulation. Active ensuite le serveur,
          l’option administrateur et le paramètre <code>tiktok</code> du module
          1 sur <code>on</code> sans modifier les trois autres branches.
        </li>
        <li>
          En cas d’incident, coupe le drapeau serveur et suspends Make. Conserve
          les preuves, rapproche les envois engagés avant tout réarmement.
          Reviens à la version précédente du code en préservant les données. Ne
          supprime aucune publication sans décision explicite.
        </li>
      </ol>
    </details>
  );
}

export function SettingsPanel() {
  const { s, run, busy, admin } = useStudio();
  const {
    kit,
    daily,
    monthly,
    retention,
    lastCheck,
    lastRun,
    missing,
    paused,
    enabled,
    live,
  } = s.settings;
  const ready = s.slots.filter((x) => slotState(s, x) === "Prêt").length;
  return (
    <>
      {admin && s.settings.makePairing && <MakePairing key={s.userId} />}
      {admin && <VocalBudget key={s.userId} />}
      {admin && <Automation />}
      <section className="card stack">
        <div className="row spread">
          <h2>
            <CalendarClock size={20} /> Make · Studio Paco
          </h2>
          <a href={make} target="_blank" rel="noreferrer">
            Scénario 9240027 <ExternalLink size={16} />
          </a>
        </div>
        <p>
          Heure de Paris · 18 h chaque jour. L’état d’activation actuel dans
          Make est inconnu.
        </p>
        <div className="triptych">
          <div className="tile">
            <h3>Prêt côté Studio</h3>
            <p>{ready} créneau(x) validé(s)</p>
          </div>
          <div className="tile">
            <h3>Contrôle Make reçu</h3>
            <p>{lastCheck ? when(lastCheck.created_at) : "Non vérifié"}</p>
          </div>
          <div className="tile">
            <h3>Publié</h3>
            <p>
              {s.deliveries.filter((d) => d.state === "published").length}{" "}
              confirmation(s)
            </p>
          </div>
        </div>
        {ready < 3 && (
          <p className="warn">
            <AlertTriangle size={18} /> La file contient moins de trois épisodes
            prêts.
          </p>
        )}
        <p>
          Dernier appel de diffusion ·{" "}
          {lastRun ? when(lastRun) : "aucun appel reçu"}
        </p>
        {(!lastCheck ||
          Date.parse(s.now) - Date.parse(lastCheck.created_at) >= 604800000 ||
          ![
            "auth",
            "accounts",
            "schema",
            "storage",
            "schedule",
            "day_matches",
          ].every((k) => lastCheck.checks[k] === true)) && (
          <p className="warn">
            Précontrôle Make manquant, trop ancien ou incomplet. Vérifie la
            connexion du module 3 et les comptes, puis contrôle le mode
            preflight à 18 h, diffusion coupée.
          </p>
        )}
        {lastCheck && (
          <details>
            <summary>Résultats du dernier contrôle</summary>
            <pre className="wrap">
              {JSON.stringify(lastCheck.checks, null, 2)}
            </pre>
          </details>
        )}
        {admin && (
          <>
            <p>
              Autorisation administrateur ·{" "}
              {enabled ? "accordée" : "désactivée"}. L’arrêt d’urgence bloque
              les nouvelles réservations. Un envoi déjà accepté peut toujours
              aboutir.
            </p>
            <div className="row">
              <Suspend />
              {enabled && (
                <button
                  className="danger"
                  disabled={busy}
                  onClick={() =>
                    run(
                      { action: "settings", enabled: false, paused: true },
                      "Autorisation retirée.",
                    )
                  }
                >
                  <PauseCircle />
                  Retirer l’autorisation
                </button>
              )}
              {live && (paused || !enabled) && (
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Autoriser les prochains départs réels à 18 h ? Les contrôles et le scénario doivent avoir été validés.",
                      )
                    )
                      void run(
                        { action: "settings", enabled: true, paused: false },
                        "Autorisation accordée au Studio.",
                      );
                  }}
                >
                  Autoriser la diffusion
                </button>
              )}
            </div>
          </>
        )}
      </section>
      <div className="fields">
        <section className="card stack">
          <h2>Comptes autorisés</h2>
          {(["instagram", "facebook", "youtube"] as const).map((id) => (
            <div key={id} className="stack tight rule">
              <Network id={id} />
              <p>{labels[id]}</p>
              <small>{accounts[id]}</small>
            </div>
          ))}
        </section>
        <section className="card stack">
          <h2>Configuration locale de Next.js</h2>
          <p>Charte v2 · 16 décembre 2026</p>
          <p>
            Kit local sur le serveur Next.js ·{" "}
            {kit ? "fichiers présents" : "disponibilité non confirmée"}
          </p>
          <p>Voix ElevenLabs · Mon Mono - Paco</p>
          <p>
            Plafond quotidien · {daily > 0 ? daily + " €" : "non configuré"}
            <br />
            Plafond mensuel · {monthly > 0 ? monthly + " €" : "non configuré"}
          </p>
          <p>
            Conservation cible · {retention} jours, à contrôler manuellement
          </p>
        </section>
      </div>
      <section className="card stack">
        <h2>Variables du serveur Next.js</h2>
        {missing.length ? (
          <>
            <p>Éléments absents ou à vérifier</p>
            <ul>
              {missing.map((k) => (
                <li key={k}>
                  <code>{k}</code>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>Aucun élément manquant signalé.</p>
        )}
      </section>
      {admin && (
        <>
          <Guide />
          <Tiktok />
          <Members />
        </>
      )}
    </>
  );
}
