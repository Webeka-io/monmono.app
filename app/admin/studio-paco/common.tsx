import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { AlertCircle, CalendarDays, Film, LockKeyhole, X } from "lucide-react";
import type {
  Command,
  Reply,
  Snapshot,
  Version,
  Asset,
  Platform,
  Slot,
  Delivery,
  Proposal,
} from "@/lib/studio/types";
import { validateContent } from "@/lib/studio/content";
import { captions } from "@/lib/studio/captions";
import { manifestHash } from "@/lib/studio/kit";
import { accounts } from "@/lib/studio/types";

export const rubrics = {
  defi: "Le défi",
  examen: "À l’examen",
  chiffre: "Le chiffre",
};
export const platforms = {
  instagram: "Instagram",
  facebook: "Facebook",
  youtube: "YouTube",
  tiktok: "TikTok",
};
export const labels = {
  instagram: "@monmono.app",
  facebook: "Mon Mono",
  youtube: "MonMonoapp · @mon-mono-app",
};
export const status = {
  pending: "En attente",
  claimed: "Réservé",
  submitted: "Soumis",
  published: "Publié",
  unknown: "À vérifier",
  failed_before_send: "Échec avant envoi",
  cancelled: "Annulé",
};
export const areas = {
  week: "Ma semaine",
  classroom: "Vidéothèque élèves",
  home: "Aujourd’hui",
  episodes: "Épisodes",
  calendar: "Calendrier",
  approval: "Validation",
  delivery: "Diffusion",
  stats: "Statistiques",
  settings: "Réglages",
  edit: "Éditeur",
  review: "Aperçu",
};
export type Area = keyof typeof areas;
export const pageDays = (day: string, n: number) =>
  Array.from({ length: n }, (_, i) =>
    new Date(Date.parse(day) + 86400000 * i).toISOString().slice(0, 10),
  );
export const onDay = (day: string, short = false) =>
  new Date(day).toLocaleDateString("fr-FR", {
    timeZone: "Europe/Paris",
    day: "numeric",
    month: short ? "short" : "long",
    weekday: short ? "short" : "long",
    year: short ? undefined : "numeric",
  });
export const when = (date: string) =>
  new Date(date).toLocaleString("fr-FR", {
    timeZone: "Europe/Paris",
    dateStyle: "short",
    timeStyle: "short",
  });
export function validLink(url: string) {
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}
export function episodeFor(s: Snapshot, v: Version) {
  return s.episodes.find((e) => e.id === v.episode_id)!;
}
export function currentVersions(s: Snapshot) {
  return s.episodes
    .map((e) => s.versions.find((v) => v.id === e.current_version_id))
    .filter((v): v is Version => !!v);
}
export function exportsFor(s: Snapshot, v: Version) {
  return s.assets
    .filter((a) => a.version_id === v.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}
export function approvalFor(s: Snapshot, v: Version) {
  return s.approvals.find((a) => a.version_id === v.id && !a.revoked_at);
}
export function slotFor(s: Snapshot, v: Version) {
  return s.slots.find((a) => a.version_id === v.id);
}
export function slotVersion(s: Snapshot, slot: Slot) {
  return s.versions.find((v) => v.id === slot.version_id)!;
}
export function targets(s: Snapshot, slot: Slot) {
  return s.deliveries.filter((d) => d.slot_id === slot.id);
}
export function weeklyRender(
  s: Snapshot,
  p: Proposal,
  v: Version,
  asset: Asset,
) {
  const job = s.jobs.find((j) => j.id === p.job_id);
  return (
    p.episode_id === v.episode_id &&
    p.version_id === v.id &&
    p.asset_id === asset.id &&
    asset.verified &&
    !asset.test_only &&
    asset.technical.ok === true &&
    asset.technical.sha256 === asset.sha256 &&
    asset.technical.kit === manifestHash &&
    asset.technical.versionId === v.id &&
    asset.technical.fingerprint === v.fingerprint &&
    asset.technical.jobId === p.job_id &&
    job?.version_id === v.id &&
    job.kind === "render" &&
    job.state === "done" &&
    !s.jobs.some(
      (j) => j.version_id === v.id && ["queued", "running"].includes(j.state),
    ) &&
    episodeFor(s, v).current_version_id === v.id
  );
}
export function blockers(
  s: Snapshot,
  v: Version,
  asset: Asset | undefined,
  day = s.today,
) {
  // Weekly approvals carry separate human attestations. Never treat a
  // pending editorial source as valid for a manual publication.
  const proposal = s.proposals.find(
    (p) => p.version_id === v.id && p.asset_id === asset?.id,
  );
  const errors = validateContent(
    v.content,
    day,
    episodeFor(s, v).rubric,
    new Date(s.now),
    !!proposal,
  );
  if (
    !asset?.verified ||
    asset.version_id !== v.id ||
    (proposal && !weeklyRender(s, proposal, v, asset))
  )
    errors.unshift("Un export contrôlé par le moteur est nécessaire.");
  if (asset) {
    const track = captions(v.content.subtitles, asset.duration_ms);
    if (track.error) errors.push(track.error);
  }
  if (asset?.test_only)
    errors.unshift(
      "Média de démonstration. La diffusion est interdite, même après un nouvel import.",
    );
  if (episodeFor(s, v).current_version_id !== v.id)
    errors.unshift("Révision remplacée. Ouvre la dernière version.");
  return errors;
}
export function slotState(s: Snapshot, slot: Slot) {
  const rows = targets(s, slot);
  if (rows.some(needsCheck)) return "À vérifier";
  if (rows.length && rows.every((d) => d.state === "published"))
    return "Publié";
  if (slot.frozen_at) return "Engagé";
  if (slot.paused) return "Suspendu";
  const approval = s.approvals.find(
    (a) => a.id === slot.approval_id && !a.revoked_at,
  );
  const version = slotVersion(s, slot);
  const asset = s.assets.find((a) => a.id === approval?.asset_id);
  if (
    !version ||
    !asset ||
    !approval ||
    approval.version_id !== slot.version_id ||
    approval.fingerprint !== version.fingerprint ||
    approval.sha256 !== asset.sha256 ||
    asset.technical.ok !== true ||
    asset.technical.sha256 !== asset.sha256 ||
    s.slots.some(
      (other) =>
        other.frozen_at &&
        s.approvals.some(
          (a) => a.id === other.approval_id && a.sha256 === asset.sha256,
        ),
    ) ||
    !Object.entries(accounts).every(([platform, id]) =>
      rows.some(
        (d) =>
          d.platform === platform &&
          d.account_id === id &&
          d.state === "pending",
      ),
    ) ||
    blockers(s, version, asset, slot.day).length
  )
    return "Bloqué";
  return Date.parse(slot.scheduled_at) + 30 * 60000 <= Date.parse(s.now)
    ? "Manqué"
    : "Prêt";
}
export function needsCheck(d: Delivery) {
  return ["unknown", "failed_before_send"].includes(d.state);
}
export function DeliveryState({ d }: { d: Delivery }) {
  return (
    <span
      className={
        "badge " +
        (needsCheck(d)
          ? "bad"
          : d.state === "published"
            ? "good"
            : d.state === "submitted"
              ? "wait"
              : "")
      }
    >
      {status[d.state]}
    </span>
  );
}
export function Network({ id }: { id: Platform }) {
  return (
    <strong className="row">
      <i aria-hidden className={"dot " + id} />
      {platforms[id]}
    </strong>
  );
}
export function Issues({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="warn stack tight">
      <strong>
        <AlertCircle size={16} /> À corriger avant validation
      </strong>
      <ul>
        {items.map((e, i) => (
          <li key={i}>{e}</li>
        ))}
      </ul>
    </div>
  );
}

type Shared = {
  s: Snapshot;
  admin: boolean;
  busy: boolean;
  errorText?: string;
  run: (command: Command, success?: string) => Promise<Reply | null>;
  refresh: () => Promise<void>;
  go: (page: Area, v?: Version) => void;
  schedule: (v: Version, day?: string) => void;
  upload: (file: File, v: Version) => Promise<boolean>;
  notify: (text: string, error?: boolean) => void;
  setDirty: (value: boolean) => void;
};
export const StudioContext = createContext<Shared | null>(null);
export function useStudio() {
  const value = useContext(StudioContext);
  if (!value) throw Error("StudioContext");
  return value;
}

export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-heading"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <div className="stack">
        <div className="row spread">
          <h2 id="modal-heading">{title}</h2>
          <button className="icon" aria-label="Fermer" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function EpisodeRow({ v }: { v: Version }) {
  const { s, admin, go, schedule } = useStudio();
  const slot = slotFor(s, v);
  const approval = approvalFor(s, v);
  const asset = exportsFor(s, v)[0];
  const job = s.jobs.find(
    (j) => j.version_id === v.id && ["running", "queued"].includes(j.state),
  );
  const state = slot
    ? slotState(s, slot)
    : approval
      ? "Validé"
      : job
        ? "En production"
        : asset
          ? "À revoir"
          : "Brouillon";
  return (
    <div className="row spread rule">
      <button className="episode-title fill" onClick={() => go("edit", v)}>
        <span
          className={
            "symbol " +
            (episodeFor(s, v).rubric === "examen"
              ? "violet"
              : episodeFor(s, v).rubric === "chiffre"
                ? "orange"
                : "")
          }
        >
          <Film />
        </span>
        <span>
          {v.content.topic}
          <small>
            {rubrics[episodeFor(s, v).rubric]} · V{v.revision} ·{" "}
            {slot ? onDay(slot.day, true) + " à 18 h" : when(v.created_at)}
          </small>
        </span>
      </button>
      <div className="row">
        <span
          className={
            "badge " +
            (["Prêt", "Publié", "Validé"].includes(state)
              ? "good"
              : ["Bloqué", "À vérifier"].includes(state)
                ? "bad"
                : "")
          }
        >
          {slot?.frozen_at && <LockKeyhole />}
          {state}
        </span>
        {asset && <button onClick={() => go("review", v)}>Aperçu</button>}
        {admin && approval && !slot?.frozen_at && (
          <button onClick={() => schedule(v)}>
            <CalendarDays />
            {slot ? "Déplacer" : "Planifier"}
          </button>
        )}
      </div>
    </div>
  );
}

export const issueHints: Record<string, string> = {
  download_failed:
    "Échec du téléchargement. Contrôle le fichier et l’accès en lecture au stockage avant de réarmer YouTube.",
  receipt_expired:
    "Reçu absent à l’échéance. Vérifie le journal Make et le compte cible avant toute reprise.",
  receipt_unknown: "Envoi incertain. Vérifie le compte avant toute reprise.",
  receipt_rejected: "Retour refusé. Vérifie le journal Make.",
  receipt_submitted: "Publication soumise au réseau.",
  youtube_missing:
    "Chaîne YouTube absente. Contrôle le compte associé dans Make.",
  tiktok_unavailable: "Service TikTok indisponible.",
  unknown: "Résultat incertain. Vérifie la présence de la vidéo sur le compte.",
  make_missing: "Aucune exécution Make reçue pour ce créneau.",
  missing_external_id:
    "L’identifiant distant manque. Vérifie le statut auprès du diffuseur.",
  submitted: "Soumis",
  published: "Publié",
};
