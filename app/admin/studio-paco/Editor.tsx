import { captions } from "@/lib/studio/captions";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  CornerUpLeft,
  Eye,
  FileVideo,
  Film,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  accounts,
  type Asset,
  type Content,
  type Source,
  type Version,
} from "@/lib/studio/types";
import {
  captionWithTags,
  officialSource,
  validateContent,
} from "@/lib/studio/content";
import {
  EpisodeRow,
  approvalFor,
  blockers,
  currentVersions,
  episodeFor,
  exportsFor,
  Issues,
  labels,
  Network,
  onDay,
  rubrics,
  slotFor,
  useStudio,
  when,
} from "./common";
import Tiktok from "./Tiktok";

const tabs = ["Scénario", "Production", "Sources", "Réseaux", "Historique"];
const source: Source = {
  url: "",
  article: "",
  excerpt: "",
  checkedOn: "",
  effectiveFrom: "",
  validUntil: "",
  context: "",
  reviewer: "",
  status: "pending",
};

function SourceEditor({
  item,
  change,
  remove,
}: {
  item: Source;
  change: (s: Source) => void;
  remove: () => void;
}) {
  function field(
    k: Exclude<keyof Source, "status">,
    label: string,
    type = "text",
  ) {
    const props = {
      value: item[k],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => change({ ...item, [k]: e.target.value, status: "pending" }),
    };
    return (
      <label>
        {label}
        {type === "textarea" ? (
          <textarea {...props} />
        ) : (
          <input type={type} {...props} />
        )}
      </label>
    );
  }
  return (
    <div className="tile stack">
      {field("url", "Lien officiel HTTPS", "url")}
      {officialSource(item.url) && (
        <a target="_blank" rel="noreferrer" href={item.url}>
          Consulter le document officiel
        </a>
      )}
      {field("article", "Article ou référence")}
      {field("excerpt", "Extrait pertinent", "textarea")}
      {field("context", "Cas précis et portée", "textarea")}
      <div className="fields">
        {field("checkedOn", "Consulté le", "date")}
        {field("effectiveFrom", "En vigueur depuis", "date")}
        {field("validUntil", "Valable jusqu’au", "date")}
        {field("reviewer", "Auteur du contrôle")}
      </div>
      <label>
        État du contrôle
        <select
          value={item.status}
          onChange={(e) =>
            change({ ...item, status: e.target.value as Source["status"] })
          }
        >
          <option value="pending">À vérifier</option>
          <option value="verified">Vérifié</option>
          <option value="disputed">Source incertaine ou contradictoire</option>
        </select>
      </label>
      <button className="danger" onClick={remove}>
        <Trash2 />
        Supprimer la source
      </button>
    </div>
  );
}

function Social({
  c,
  change,
}: {
  c: Content;
  change: (patch: Partial<Content>) => void;
}) {
  function flag(
    key: "made_for_kids" | "contains_synthetic_media",
    label: string,
  ) {
    return (
      <label>
        {label}
        <select
          aria-label={label}
          value={String(c.youtube[key])}
          onChange={(e) =>
            change({
              youtube: {
                ...c.youtube,
                [key]:
                  e.target.value === "null" ? null : e.target.value === "true",
              },
            })
          }
        >
          <option value="null">À préciser</option>
          <option value="true">Oui</option>
          <option value="false">Non</option>
        </select>
      </label>
    );
  }
  return (
    <>
      <label>
        Hashtags communs
        <input
          value={c.hashtags}
          onChange={(e) => change({ hashtags: e.target.value })}
        />
      </label>
      <small>
        Sépare les hashtags par des espaces. Ils seront ajoutés aux trois
        textes. Maximum cinq sur Instagram.
      </small>
      <div className="stack rule">
        <Network id="instagram" />
        <label>
          Légende Instagram
          <textarea
            rows={4}
            value={c.instagram.caption}
            onChange={(e) => change({ instagram: { caption: e.target.value } })}
          />
        </label>
        <small>
          {[...captionWithTags(c.instagram.caption, c.hashtags)].length} / 2 200
          caractères · Reel partagé dans le fil
        </small>
      </div>
      {(["facebook", "youtube"] as const).map((network) => {
        const title = network === "youtube" ? "YouTube" : "Facebook";
        const caption = captionWithTags(c[network].description, c.hashtags);
        return (
          <div className="stack rule" key={network}>
            <Network id={network} />
            <label>
              Titre {title}
              <input
                value={c[network].title}
                onChange={(e) =>
                  change({
                    [network]: { ...c[network], title: e.target.value },
                  })
                }
              />
            </label>
            <small>
              {[...c[network].title].length} /{" "}
              {network === "youtube"
                ? "100 caractères, sans chevrons"
                : "255 caractères"}
            </small>
            <label>
              Description {title}
              <textarea
                rows={4}
                value={c[network].description}
                onChange={(e) =>
                  change({
                    [network]: { ...c[network], description: e.target.value },
                  })
                }
              />
            </label>
            <small>
              {network === "youtube"
                ? new TextEncoder().encode(caption).length + " / 5 000 octets"
                : [...caption].length + " / 5 000 caractères"}
            </small>
          </div>
        );
      })}
      <p>Short public · catégorie Éducation (27) · notification aux abonnés.</p>
      {flag("made_for_kids", "Destinée aux enfants")}
      {flag("contains_synthetic_media", "Contenu synthétique")}
    </>
  );
}

function Jobs({ v }: { v: Version }) {
  const { s, busy, run } = useStudio();
  const state = {
    queued: "En attente",
    running: "En cours",
    failed: "Échec",
    cancelled: "Annulé",
    done: "Terminé",
  };
  const jobs = s.jobs.filter((j) => j.version_id === v.id);
  return jobs.length ? (
    <details open className="card">
      <summary>File de production · {jobs.length}</summary>
      <div className="stack">
        {jobs.map((job) => (
          <div key={job.id} className="stack tight">
            <strong>
              {job.kind === "import" ? "Import" : "Rendu"} · {state[job.state]}
            </strong>
            <progress
              value={job.progress}
              max={100}
              aria-label="Progression du traitement"
            />
            <small>
              {when(job.created_at)} · {job.progress} % ·{" "}
              {Number(job.cost).toLocaleString("fr-FR")} € · {job.attempts}{" "}
              essai(s)
            </small>
            {job.error && <p className="error">{job.error}</p>}
            {["queued", "running"].includes(job.state) && (
              <button
                disabled={busy}
                onClick={() =>
                  run(
                    { action: "cancel", jobId: job.id },
                    "Annulation demandée.",
                  )
                }
              >
                Annuler ce traitement
              </button>
            )}
          </div>
        ))}
      </div>
    </details>
  ) : null;
}

export function Editor({ v }: { v: Version }) {
  const { s, busy, run, upload, go, setDirty } = useStudio();
  const [c, set] = useState(v.content);
  const [tab, pick] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const dirty = JSON.stringify(c) !== JSON.stringify(v.content);
  const episode = episodeFor(s, v);
  const slot = slotFor(s, v);
  const locked = !!slot?.frozen_at;
  const disabled = busy || dirty || locked;
  const asset = exportsFor(s, v)[0];
  const issues = validateContent(c, slot?.day ?? s.today, episode.rubric);
  function change(patch: Partial<Content>) {
    const next = { ...c, ...patch };
    set(next);
    setDirty(JSON.stringify(next) !== JSON.stringify(v.content));
  }
  function field(
    key: Exclude<
      keyof Content,
      "sources" | "instagram" | "facebook" | "youtube"
    >,
    label: string,
    rows = 0,
  ) {
    const props = {
      value: c[key],
      onChange: (
        e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => change({ [key]: e.target.value }),
    };
    return (
      <label>
        {label}
        {rows ? <textarea rows={rows} {...props} /> : <input {...props} />}
      </label>
    );
  }
  async function revise(
    action: "save" | "restore" | "generate",
    id = v.id,
    part: "all" | "scene" | "phrase" = "all",
  ) {
    if (
      action === "generate" &&
      !confirm(
        "Générer une nouvelle version avec le fournisseur configuré ? Cette action peut consommer du budget. Les sources devront être revérifiées.",
      )
    )
      return;
    const result = await run(
      action === "save"
        ? { action, versionId: id, content: c }
        : action === "restore"
          ? { action, versionId: id }
          : { action, versionId: id, part },
      "Nouvelle version enregistrée.",
    );
    if (!result) return;
    const next = currentVersions(result.snapshot).find(
      (x) => x.episode_id === episode.id,
    );
    if (next) {
      setDirty(false);
      go("edit", next);
    }
  }
  return (
    <div className="stack">
      <div className="row spread">
        <div className="row">
          <span className="badge info">{rubrics[episode.rubric]}</span>
          <strong>Version {v.revision}</strong>
          {dirty && (
            <span className="badge wait">Modifications en attente</span>
          )}
        </div>
        <div className="row">
          {dirty && (
            <button
              className="link"
              onClick={() => {
                set(v.content);
                setDirty(false);
              }}
            >
              Annuler les modifications
            </button>
          )}
          <button
            className="solid"
            disabled={!dirty || busy || locked}
            onClick={() => revise("save")}
          >
            <Save />
            Enregistrer la version
          </button>
        </div>
      </div>
      {locked ? (
        <p className="warn">
          Épisode transmis. Le fichier et cette révision sont verrouillés.
        </p>
      ) : (
        approvalFor(s, v) && (
          <p className="warn">
            Enregistrer une modification révoque la validation de cette version.
            Il faudra revoir le fichier.
          </p>
        )
      )}
      {c.visuals.startsWith("Simulation locale") && (
        <p className="warn">
          Simulation locale · cette version n’est pas diffusable.
        </p>
      )}
      <div className="editor">
        <div className="stack">
          <div className="seg">
            {tabs.map((name, i) => (
              <button key={i} aria-pressed={i === tab} onClick={() => pick(i)}>
                {name}
              </button>
            ))}
          </div>
          <fieldset className="card stack" disabled={locked || busy}>
            {tab === 0 && (
              <>
                <h2>Contenu de l’épisode</h2>
                {field("topic", "Sujet")}
                <div className="fields">
                  {field("level", "Niveau")}
                  <label>
                    Type de contenu
                    <select
                      value={c.claim}
                      onChange={(e) =>
                        change({ claim: e.target.value as Content["claim"] })
                      }
                    >
                      <option value="advice">Conseil du moniteur</option>
                      <option value="law">Obligation légale</option>
                      <option value="exam">Critère d’examen</option>
                    </select>
                  </label>
                </div>
                {field("objective", "Objectif", 2)}
                {field("question", "Question", 2)}
                {episode.rubric === "defi" && (
                  <p className="notice">
                    Après la dernière syllabe, laisse quatre secondes de
                    réflexion à l’écran, puis enchaîne avec « Minute, je balise
                    ! ».
                  </p>
                )}
                {field("answer", "Réponse", 2)}
                {field("explanation", "Explication", 3)}
                <button
                  disabled={disabled}
                  onClick={() => revise("generate", v.id, "phrase")}
                >
                  <Sparkles />
                  Régénérer l’explication
                </button>
                {field("scene", "Plan de scène", 4)}
                <small>
                  Précise les trajectoires, l’ordre des déplacements et la
                  visibilité. Décors disponibles pour le Défi · ballon, angle
                  mort, passage piéton, stop.
                </small>
                <button
                  disabled={disabled}
                  onClick={() => revise("generate", v.id, "scene")}
                >
                  <RefreshCw />
                  Régénérer le plan
                </button>
              </>
            )}
            {tab === 1 && (
              <>
                <h2>Image et son</h2>
                {field("transcript", "Transcription", 6)}
                {field("subtitles", "Sous-titres", 5)}
                <small>
                  Pour un MP4 importé, colle une piste SRT ou WebVTT horodatée.
                  Pour un rendu automatique, laisse ce champ vide afin de
                  synchroniser les sous-titres sur les prises.
                </small>
                {field("visuals", "Visuels", 3)}
                {field("thumbnail", "Miniature")}
                {field("voice", "Voix")}
                {field("music", "Musique")}
                <label>
                  Droits d’usage
                  <select
                    aria-label="Droits d’usage"
                    value={c.rights}
                    onChange={(e) =>
                      change({ rights: e.target.value as Content["rights"] })
                    }
                  >
                    <option value="pending">À vérifier</option>
                    <option value="cleared">Droits confirmés</option>
                    <option value="denied">Droits refusés</option>
                  </select>
                </label>
                <label>
                  Fin des droits, si limitée
                  <input
                    type="date"
                    value={c.rightsUntil}
                    onChange={(e) => change({ rightsUntil: e.target.value })}
                  />
                </label>
                <small>
                  Vérifie les droits des images, de la voix, des bruitages et de
                  la musique avant de les confirmer.
                </small>
              </>
            )}
            {tab === 2 && (
              <>
                <h2>Sources officielles</h2>
                <p>
                  Documente chaque affirmation réglementaire. Vérifie séparément
                  les sanctions éventuelles et leur portée.
                </p>
                {c.sources.map((item, i) => (
                  <SourceEditor
                    key={i}
                    item={item}
                    remove={() =>
                      change({
                        sources: c.sources.filter((_, idx) => idx !== i),
                      })
                    }
                    change={(source) =>
                      change({
                        sources: c.sources.map((old, j) =>
                          j === i ? source : old,
                        ),
                      })
                    }
                  />
                ))}
                <button
                  disabled={c.sources.length >= 12}
                  onClick={() => change({ sources: [...c.sources, source] })}
                >
                  <Plus />
                  Ajouter une source
                </button>
              </>
            )}
            {tab === 3 && <Social c={c} change={change} />}
            {tab === 4 && (
              <>
                <h2>Historique des versions</h2>
                {s.versions
                  .filter((x) => x.episode_id === episode.id)
                  .sort((a, b) => b.revision - a.revision)
                  .map((x) => (
                    <details key={x.id} className="tile">
                      <summary>
                        V{x.revision} · {when(x.created_at)}
                      </summary>
                      <div className="stack">
                        <small>Auteur · {x.created_by}</small>
                        <Editorial v={x} />
                        {x.id !== v.id && (
                          <button
                            disabled={disabled}
                            onClick={() => revise("restore", x.id)}
                          >
                            <CornerUpLeft />
                            Restaurer comme nouvelle version
                          </button>
                        )}
                      </div>
                    </details>
                  ))}
              </>
            )}
            {dirty && (
              <button className="primary" onClick={() => revise("save")}>
                <Save />
                Enregistrer les modifications
              </button>
            )}
          </fieldset>
        </div>
        <aside className="stack">
          <section className="card stack">
            <div className="row">
              <span className="symbol violet">
                <FileVideo />
              </span>
              <h2>Export vertical</h2>
            </div>
            {asset ? (
              <>
                <strong>
                  MP4 · {(asset.duration_ms / 1000).toLocaleString("fr-FR")} s
                </strong>
                <small>
                  {when(asset.created_at)} ·{" "}
                  {asset.verified ? "Contrôle technique réussi" : "À contrôler"}
                </small>
                {asset.version_id !== v.id && (
                  <p className="warn">
                    Fichier d’une version précédente. Vérifie que le montage
                    correspond encore au texte.
                  </p>
                )}
                <button
                  className="primary"
                  disabled={busy || dirty}
                  onClick={() => go("review", v)}
                >
                  <Eye />
                  Ouvrir l’aperçu
                </button>
              </>
            ) : (
              <p className="muted">
                Aucun rendu disponible. Importe un MP4 ou lance la production du
                script.
              </p>
            )}
            {dirty && (
              <small>
                Enregistre la version pour accéder aux outils de production.
              </small>
            )}
            {!locked && (
              <>
                <button
                  disabled={disabled}
                  onClick={() => file.current?.click()}
                >
                  <Upload />
                  Importer un MP4
                </button>
                <input
                  hidden
                  ref={file}
                  type="file"
                  accept="video/mp4,.mp4"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void upload(f, v);
                  }}
                />
                <button disabled={disabled} onClick={() => revise("generate")}>
                  <Sparkles />
                  Générer le script
                </button>
                <button
                  disabled={disabled}
                  className="solid"
                  onClick={() => {
                    if (
                      confirm(
                        "Mettre ce rendu en file ? La voix peut consommer du budget.",
                      )
                    )
                      void run(
                        { action: "render", versionId: v.id },
                        "Demande de rendu enregistrée.",
                      );
                  }}
                >
                  <Film />
                  Lancer le rendu
                </button>
              </>
            )}
          </section>
          <Jobs v={v} />
          <Issues items={issues} />
        </aside>
      </div>
    </div>
  );
}

const bool = (value: boolean | null) =>
  value === null ? "à préciser" : value ? "oui" : "non";
function Editorial({ v }: { v: Version }) {
  const c = v.content;
  return (
    <>
      <div className="stack tight">
        <h3>{c.topic}</h3>
        <p>
          {c.level} · {c.objective}
        </p>
        <p>
          <b>Question</b> · {c.question}
        </p>
        <p>
          <b>Réponse</b> · {c.answer}
        </p>
        <p>{c.explanation}</p>
        <p>
          <b>Plan de scène</b> · {c.scene}
        </p>
        <details>
          <summary>Repères de production</summary>
          <div className="stack tight">
            <p className="wrap">{c.transcript}</p>
            <p className="wrap">{c.subtitles}</p>
            <p>{c.visuals}</p>
            <p>Miniature · {c.thumbnail}</p>
            <p>Voix · {c.voice}</p>
            <p>Musique · {c.music}</p>
            <p>
              Droits ·{" "}
              {c.rights === "cleared"
                ? "confirmés"
                : c.rights === "denied"
                  ? "refusés"
                  : "à vérifier"}{" "}
              {c.rightsUntil && "jusqu’au " + onDay(c.rightsUntil)}
            </p>
          </div>
        </details>
        <h3>Sources</h3>
        {!c.sources.length && (
          <p className="muted">Aucune source renseignée.</p>
        )}
        {c.sources.map((item, i) => (
          <div key={i} className="tile stack tight">
            {officialSource(item.url) ? (
              <a href={item.url} target="_blank" rel="noreferrer">
                {item.article}
              </a>
            ) : (
              <strong>{item.article}</strong>
            )}
            <p>« {item.excerpt} »</p>
            <p>{item.context}</p>
            <small>
              {item.reviewer} ·{" "}
              {item.status === "verified" ? "vérifié" : "non vérifié"} ·
              consultation {item.checkedOn} · effet {item.effectiveFrom}{" "}
              {item.validUntil && "au " + item.validUntil}
            </small>
          </div>
        ))}
      </div>
      <div className="stack rule">
        <h3>Destinataires de la validation</h3>
        {(["instagram", "facebook", "youtube"] as const).map((p) => (
          <article key={p} className="stack tight tile">
            <Network id={p} />
            <small>
              {labels[p]} · {accounts[p]}
            </small>
            {p !== "instagram" && <strong>{c[p].title}</strong>}
            <p className="wrap">
              {captionWithTags(
                p === "instagram" ? c.instagram.caption : c[p].description,
                c.hashtags,
              )}
            </p>
            {p === "instagram" && <small>Reel partagé dans le fil</small>}
            {p === "youtube" && (
              <small>
                Public · Éducation 27 · notification aux abonnés · Enfants{" "}
                {bool(c.youtube.made_for_kids)} · Contenu synthétique{" "}
                {bool(c.youtube.contains_synthetic_media)}
              </small>
            )}
          </article>
        ))}
      </div>
    </>
  );
}

function ReviewFile({ v, file }: { v: Version; file: Asset }) {
  const { s, busy, admin, run, go, schedule } = useStudio();
  const [media, setMedia] = useState<{ src: string; poster?: string }>();
  const [finished, mark] = useState(false);
  const [error, setError] = useState("");
  const [guides, show] = useState(false);
  const [checked, confirmCheck] = useState(false);
  const approval = approvalFor(s, v);
  const slot = slotFor(s, v);
  const review = s.reviews.find(
    (r) =>
      r.version_id === v.id && r.asset_id === file.id && r.user_id === s.userId,
  );
  const issues = blockers(s, v, file, slot?.day);
  const track = captions(v.content.subtitles, file.duration_ms);
  if (track.error) issues.push(track.error);
  const vtt = track.vtt ?? file.vtt;
  const bound = approval && approval.asset_id === file.id;
  async function load() {
    setError("");
    setMedia(undefined);
    mark(false);
    confirmCheck(false);
    const reply = await run({
      action: "preview",
      assetId: file.id,
      versionId: v.id,
    });
    if (reply?.url) setMedia({ src: reply.url, poster: reply.poster });
    else
      setError(
        "Aperçu indisponible. Vérifie le stockage et renouvelle le lien.",
      );
  }
  const firstLoad = useEffectEvent(load);
  useEffect(() => {
    const timer = setTimeout(() => firstLoad(), 0);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="editor preview">
      <aside className="stack card">
        <div className="player">
          {media ? (
            <video
              controls
              playsInline
              preload="metadata"
              aria-label="Export vertical"
              src={media.src}
              poster={media.poster}
              onError={() =>
                setError(
                  "Lecture interrompue. Vérifie la connexion ou renouvelle le lien.",
                )
              }
              onEnded={(e) => {
                const video = e.currentTarget;
                if (
                  video.played.length === 1 &&
                  video.played.start(0) < 0.25 &&
                  video.played.end(0) >= video.duration - 0.25
                ) {
                  mark(true);
                  setError("");
                } else
                  setError(
                    "Lis toute la vidéo à vitesse normale avant de confirmer.",
                  );
              }}
            >
              {vtt && (
                <track
                  kind="captions"
                  label="Français"
                  srcLang="fr"
                  src={"data:text/vtt;charset=utf-8," + encodeURIComponent(vtt)}
                />
              )}
            </video>
          ) : (
            <span role="status">
              {error ? "Vidéo indisponible" : "Chargement de l’export…"}
            </span>
          )}
          {guides && (
            <div className="guides" aria-hidden>
              <span>ZONE LISIBLE</span>
            </div>
          )}
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <label>
          <input
            type="checkbox"
            checked={guides}
            onChange={(e) => show(e.target.checked)}
          />
          Repères des interfaces mobiles
        </label>
        <div className="row spread">
          <strong>
            {(file.duration_ms / 1000).toLocaleString("fr-FR")} s · 9∶16
          </strong>
          <button className="link" disabled={busy} onClick={load}>
            <RefreshCw />
            Renouveler le lien
          </button>
        </div>
        <small>SHA-256 · {file.sha256}</small>
        <details>
          <summary>
            {file.verified
              ? "Contrôles techniques réussis"
              : "Contrôles incomplets"}
          </summary>
          <p>MP4 H.264 · 1080 × 1920 · 30 i/s · AAC stéréo 48 kHz</p>
          <pre className="wrap">{JSON.stringify(file.technical, null, 2)}</pre>
          {vtt && (
            <a
              href={"data:text/vtt;charset=utf-8," + encodeURIComponent(vtt)}
              download="paco.vtt"
            >
              Sous-titres VTT
            </a>
          )}
          {file.srt && (
            <a
              href={
                "data:text/plain;charset=utf-8," + encodeURIComponent(file.srt)
              }
              download="paco.srt"
            >
              {" "}
              · Sous-titres SRT
            </a>
          )}
        </details>
      </aside>
      <div className="stack">
        {file.test_only && (
          <p className="error">
            Média de démonstration. La validation pour diffusion est interdite.
          </p>
        )}
        {file.version_id !== v.id && (
          <p className="warn">
            Export d’une autre révision du même épisode. Vérifie que le son, les
            sous-titres et l’image correspondent exactement à cette nouvelle
            version.
          </p>
        )}
        <section className="stack card">
          <h2>V{v.revision} · Contrôle éditorial</h2>
          <Editorial v={v} />
        </section>
        {!!issues.length && <Issues items={issues} />}
        {admin && (
          <section className="card stack">
            {approval ? (
              <>
                <h2>
                  {bound ? "Version validée" : "Un autre export est validé"}
                </h2>
                <small>
                  {when(approval.created_at)} · {approval.user_id}
                </small>
                <small>Vidéo · {approval.sha256}</small>
                <small>Empreinte de validation · {approval.fingerprint}</small>
                {slot && <p>{onDay(slot.day)} à 18 h, heure de Paris.</p>}
                {bound && !slot?.frozen_at && (
                  <div className="row">
                    <button className="primary" onClick={() => schedule(v)}>
                      {slot ? "Déplacer" : "Planifier"}
                    </button>
                    <button
                      className="danger"
                      disabled={busy}
                      onClick={() => {
                        if (confirm("Révoquer la validation de cet export ?"))
                          void run(
                            { action: "revoke", approvalId: approval.id },
                            "Validation révoquée.",
                          );
                      }}
                    >
                      Révoquer la validation
                    </button>
                  </div>
                )}
              </>
            ) : review ? (
              <>
                <h2>
                  <CheckCircle2 /> Relecture confirmée
                </h2>
                <small>
                  {when(review.created_at)} · {review.user_id}
                </small>
                <p>
                  La validation concerne uniquement cet export pour Instagram,
                  Facebook et YouTube. L’accord TikTok reste séparé.
                </p>
                <button
                  className="primary"
                  disabled={busy || !!issues.length}
                  onClick={() =>
                    run(
                      { action: "approve", reviewIds: [review.id] },
                      "Version validée pour les trois réseaux.",
                    )
                  }
                >
                  Valider cette version
                </button>
                <button className="link" onClick={() => go("approval")}>
                  Ouvrir la validation groupée <ArrowRight />
                </button>
              </>
            ) : (
              <>
                <h2>Relecture de l’export</h2>
                {!finished && (
                  <p className="muted">
                    Regarde toute la vidéo à vitesse normale, avec le son.
                    Vérifie les trajectoires et la cohérence de la réponse.
                  </p>
                )}
                <label>
                  <input
                    type="checkbox"
                    disabled={!finished}
                    checked={checked}
                    onChange={(e) => confirmCheck(e.target.checked)}
                  />
                  J’ai vérifié la scène, le son, les sous-titres, les sources et
                  les trois légendes.
                </label>
                <button
                  className="primary"
                  disabled={busy || !finished || !checked}
                  onClick={() =>
                    run(
                      { action: "review", assetId: file.id, versionId: v.id },
                      "Relecture enregistrée.",
                    )
                  }
                >
                  Confirmer ma relecture
                </button>
              </>
            )}
          </section>
        )}
        {admin && bound && slot && <Tiktok versionId={v.id} />}
      </div>
    </div>
  );
}

export function Preview({ v }: { v: Version }) {
  const { s, go } = useStudio();
  const files = exportsFor(s, v);
  const [id, select] = useState(approvalFor(s, v)?.asset_id || files[0]?.id);
  const file = files.find((a) => a.id === id);
  return (
    <>
      <div className="row spread">
        <button onClick={() => go("edit", v)}>Ouvrir l’éditeur</button>
        {files.length > 1 && (
          <label>
            Export
            <select value={id} onChange={(e) => select(e.target.value)}>
              {files.map((a) => (
                <option key={a.id} value={a.id}>
                  {when(a.created_at)} · {a.sha256.slice(0, 12)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {file ? (
        <ReviewFile key={file.id} file={file} v={v} />
      ) : (
        <p className="card">
          Aucun export disponible. Importe un fichier ou lance un rendu depuis
          l’éditeur.
        </p>
      )}
    </>
  );
}

export function ApprovalQueue() {
  const { s, go, busy, run } = useStudio();
  const [selected, choose] = useState<string[]>([]);
  const versions = currentVersions(s).filter(
    (v) => !approvalFor(s, v) && exportsFor(s, v).length,
  );
  const approved = currentVersions(s).filter((v) => approvalFor(s, v));
  const rows = versions.map((v) => {
    const file = exportsFor(s, v)[0];
    const review = s.reviews.find(
      (r) =>
        r.version_id === v.id &&
        r.asset_id === file.id &&
        r.user_id === s.userId,
    );
    return { v, file, review, issues: blockers(s, v, file) };
  });
  const ids = rows.flatMap((row) =>
    row.review && !row.issues.length && selected.includes(row.review.id)
      ? [row.review.id]
      : [],
  );
  return (
    <>
      <section className="card stack">
        <h2>À valider</h2>
        <p>
          Seules les versions que tu as visionnées et relues sont
          sélectionnables. Cette validation couvre Instagram, Facebook et
          YouTube. TikTok exige un accord distinct.
        </p>
        {!rows.length && <p className="muted">Aucun nouvel export à relire.</p>}
        {rows.map(({ v, file, review, issues }) => (
          <div key={v.id} className="stack rule">
            <div className="row spread">
              <label>
                <input
                  type="checkbox"
                  checked={!!review && ids.includes(review.id)}
                  disabled={busy || !review || !!issues.length}
                  onChange={(e) => {
                    if (review)
                      choose(
                        e.target.checked
                          ? [...selected, review.id]
                          : selected.filter((id) => id !== review.id),
                      );
                  }}
                />
                {v.content.topic} · V{v.revision}
              </label>
              <button onClick={() => go("review", v)}>
                <Eye />
                {review ? "Revoir" : "Ouvrir l’aperçu"}
              </button>
            </div>
            <small>
              {review
                ? "Relu le " + when(review.created_at)
                : "Relecture requise"}{" "}
              · SHA-256 {file.sha256}
            </small>
            {issues.length > 0 && <p className="warn">{issues[0]}</p>}
          </div>
        ))}
        <button
          className="primary"
          disabled={busy || !ids.length}
          onClick={async () => {
            if (
              confirm(
                "Valider les " +
                  ids.length +
                  " versions sélectionnées pour les trois réseaux ?",
              ) &&
              (await run(
                { action: "approve", reviewIds: ids },
                "Sélection validée.",
              ))
            )
              choose([]);
          }}
        >
          Valider la sélection ({ids.length})
        </button>
      </section>
      <section className="card stack">
        <h2>Versions validées</h2>
        {!approved.length && <p className="muted">Aucune validation active.</p>}
        {approved.map((v) => (
          <EpisodeRow v={v} key={v.id} />
        ))}
      </section>
    </>
  );
}
