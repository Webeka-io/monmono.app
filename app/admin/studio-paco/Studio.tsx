"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ChartNoAxesCombined,
  CheckCircle2,
  CalendarDays,
  CalendarRange,
  CalendarPlus,
  Clapperboard,
  Clock3,
  BookOpen,
  Home,
  LogOut,
  Menu,
  PauseCircle,
  Plus,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from "lucide-react";
import type {
  Command,
  Reply,
  Rubric,
  Snapshot,
  Version,
} from "@/lib/studio/types";
import {
  useStudio,
  StudioContext,
  areas,
  Modal,
  currentVersions,
  slotFor,
  approvalFor,
  blockers,
  rubrics,
  type Area,
  Issues,
} from "./common";
import { Dashboard, Calendar, Library } from "./Dashboard";
import { Editor, Preview, ApprovalQueue } from "./Editor";
import { Deliveries, Stats, SettingsPanel } from "./Operations";
import { Week } from "./Week";
import { RecapGallery, type PreviewCard } from "./RecapGallery";
import { Classroom } from "./Classroom";
import "./studio.css";
import "./week.css";
import "./vocal.css";

const nav = {
  week: CalendarRange,
  classroom: BookOpen,
  home: Home,
  episodes: Clapperboard,
  calendar: CalendarDays,
  approval: ShieldCheck,
  delivery: Radio,
  stats: ChartNoAxesCombined,
  settings: Settings,
};
const api = "/api/studio-paco";

type Popup =
  | { kind: "create"; file?: File }
  | { kind: "plan" }
  | { kind: "schedule"; version?: Version; day?: string };
type Notice = { text: string; error: boolean };

export default function Studio({
  initial,
  previews = [],
}: {
  initial: Snapshot;
  previews?: PreviewCard[];
}) {
  const params = useSearchParams();
  const [s, set] = useState(initial);
  const [page, show] = useState<Area>(() =>
    params.has("tiktok") ||
    (initial.role === "admin" &&
      (params.get("vocal") === "budget" || params.get("make") === "connexion"))
      ? "settings"
      : initial.role === "admin" && params.get("videotheque") === "eleves"
        ? "classroom"
        : "week",
  );
  const [selected, select] = useState<string>();
  const [popup, open] = useState<Popup>();
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [menu, toggle] = useState(false);
  const [tick, advance] = useState(0);
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const closeMenu = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const admin = s.role === "admin";
  const selectedVersion = s.versions.find((v) => v.id === selected);
  const pending =
    s.jobs.some((j) => ["queued", "running"].includes(j.state)) ||
    (page === "week" &&
      s.settings.preparation &&
      s.proposals.some(
        (p) =>
          ["queued", "writing", "rendering"].includes(p.state) &&
          p.day >= s.today,
      ));
  const broadcasting =
    s.settings.enabled && !s.settings.paused && s.settings.live;

  const notify = (text: string, error = false) => setNotice({ text, error });
  useEffect(() => {
    if (!notice || notice.error) return;
    const id = setTimeout(() => setNotice(undefined), 5000);
    return () => clearTimeout(id);
  }, [notice]);
  useEffect(() => {
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);
  useEffect(() => {
    if (!menu) return;
    closeMenu.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        toggle(false);
        menuToggle.current?.focus();
      }
    };
    const layout = matchMedia("(min-width:941px)");
    const hide = () => {
      if (layout.matches) toggle(false);
    };
    window.addEventListener("keydown", key);
    layout.addEventListener("change", hide);
    return () => {
      window.removeEventListener("keydown", key);
      layout.removeEventListener("change", hide);
    };
  }, [menu]);

  async function refresh() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const res = await fetch(api, { cache: "no-store" });
      if (!res.ok) throw Error();
      const snapshot: Snapshot = await res.json();
      if (
        snapshot.userId !== initial.userId ||
        snapshot.role !== initial.role
      ) {
        location.reload();
        return;
      }
      set(snapshot);
    } catch {
      notify(
        "Actualisation impossible. Vérifie ta connexion et ton accès au Studio.",
        true,
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  useEffect(() => {
    if (!pending || dirty) return;
    const timer = setInterval(() => {
      if (!document.hidden) advance((i) => i + 1);
    }, 6000);
    return () => clearInterval(timer);
  }, [pending, dirty]);
  // A fresh snapshot reflects asynchronous worker activity only while a job is pending.
  useEffect(() => {
    if (!tick || busy || !pending || dirty) return;
    const c = new AbortController();
    fetch(api, { cache: "no-store", signal: c.signal })
      .then(async (res) => {
        if (!res.ok) throw Error();
        const next: Snapshot = await res.json();
        if (
          !lock.current &&
          !c.signal.aborted &&
          next.userId === initial.userId &&
          next.role === initial.role
        )
          set(next);
      })
      .catch(() => {
        if (!c.signal.aborted)
          notify(
            "Le suivi automatique est interrompu. Actualise pour revoir la file.",
            true,
          );
      });
    return () => c.abort();
  }, [tick, initial.userId, initial.role, busy, pending, dirty]);
  async function run(command: Command, success?: string) {
    if (lock.current) return null;
    lock.current = true;
    setBusy(true);
    setNotice(undefined);
    try {
      const response = await fetch(api, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-studio-user": initial.userId,
        },
        body: JSON.stringify(command),
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        notify(
          result.error || "Opération refusée. Actualise et vérifie tes droits.",
          true,
        );
        return null;
      }
      const reply: Reply = result;
      set(reply.snapshot);
      if (success) notify(success);
      return reply;
    } catch {
      notify(
        "Réponse indisponible. Actualise le Studio pour vérifier le résultat avant de réessayer.",
        true,
      );
      return null;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function upload(file: File, v: Version) {
    if (!validFile(file)) return false;
    const signed = await run({
      action: "upload",
      size: file.size,
      versionId: v.id,
    });
    if (!signed?.url || !signed.assetId) return false;
    lock.current = true;
    setBusy(true);
    notify("Transfert vers le stockage privé…");
    try {
      const res = await fetch(signed.url, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": "video/mp4" },
        redirect: "error",
        credentials: "same-origin",
        referrerPolicy: "no-referrer",
      });
      if (!res.ok) throw Error();
    } catch {
      notify(
        "Transfert interrompu. Ton brouillon est conservé. Vérifie le stockage et importe à nouveau.",
        true,
      );
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
    return !!(await run(
      { action: "import", assetId: signed.assetId },
      "Import reçu. Le moteur doit encore contrôler le fichier.",
    ));
  }
  function validFile(file: File) {
    if (
      !file.size ||
      file.size > 95000000 ||
      !file.name.toLowerCase().endsWith(".mp4") ||
      (file.type && file.type !== "video/mp4")
    ) {
      notify("Choisis un fichier MP4 non vide de 95 Mo maximum.", true);
      return false;
    }
    return true;
  }
  function go(next: Area, v?: Version) {
    if (
      dirty &&
      next !== "edit" &&
      !confirm("Quitter cet épisode sans enregistrer tes modifications ?")
    )
      return;
    setDirty(false);
    toggle(false);
    show(next);
    select(v?.id);
    if (next === "classroom") {
      setNotice(undefined);
      window.history.replaceState(null, "", "?videotheque=eleves");
    } else if (params.has("videotheque")) {
      window.history.replaceState(null, "", window.location.pathname);
    }
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    });
  }
  function schedule(version: Version, day?: string) {
    setNotice(undefined);
    open({ kind: "schedule", version, day });
  }
  function startCreate() {
    setNotice(undefined);
    open({ kind: "create" });
  }
  function startPlan() {
    setNotice(undefined);
    open({ kind: "plan" });
  }
  const actions = (
    <div className="row wide-actions">
      <button onClick={() => input.current?.click()}>
        <Upload />
        Importer un MP4
      </button>
      <button className="solid" onClick={startCreate}>
        <Plus />
        Créer un épisode
      </button>
    </div>
  );
  async function create(e: FormEvent<HTMLFormElement>, file?: File) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const result = await run({
      action: "create",
      topic: String(fd.get("topic")).trim(),
      rubric: fd.get("rubric") as Rubric,
    });
    if (!result) return;
    const v = currentVersions(result.snapshot).find(
      (v) => v.episode_id === result.episodeId,
    );
    if (!v) return;
    if (file) await upload(file, v);
    open(undefined);
    go("edit", v);
  }

  async function plan(count: 7 | 30) {
    if (
      await run(
        { action: "plan", count },
        "Les sujets disponibles sont dans les brouillons.",
      )
    ) {
      open(undefined);
      go("episodes");
    }
  }
  const close = () => {
    if (!busy) {
      open(undefined);
      setNotice(undefined);
    }
  };
  const feedback = notice && (
    <div
      role={notice.error ? "alert" : "status"}
      className={
        "row " + (popup ? (notice.error ? "error" : "notice") : "feedback")
      }
    >
      <span className="fill">{notice.text}</span>
      <button
        className="icon"
        aria-label="Masquer le message"
        onClick={() => setNotice(undefined)}
      >
        <X />
      </button>
    </div>
  );

  return (
    <StudioContext.Provider
      value={{
        s,
        busy,
        errorText: notice?.error ? notice.text : undefined,
        admin,
        go,
        run,
        refresh,
        schedule,
        upload,
        notify,
        setDirty,
      }}
    >
      <div className="studio">
        {menu && (
          <div aria-hidden className="shade" onClick={() => toggle(false)} />
        )}
        <aside id="studio-nav" className={"rail " + (menu ? "shown" : "")}>
          <div className="row spread">
            <Link className="brand" href="/">
              <Image
                src="/monmono/logo-creme.png"
                width={1790}
                height={350}
                unoptimized
                alt="Mon Mono"
              />
            </Link>
            <button
              className="icon mobile"
              aria-label="Fermer le menu"
              ref={closeMenu}
              onClick={() => {
                toggle(false);
                menuToggle.current?.focus();
              }}
            >
              <X />
            </button>
          </div>
          <nav aria-label="Studio Paco">
            {(Object.keys(nav) as (keyof typeof nav)[]).map((id) => {
              const Icon = nav[id];
              if (
                !admin &&
                ["delivery", "approval", "stats", "classroom"].includes(id)
              )
                return null;
              const active =
                id === page ||
                (id === "episodes" && (page === "edit" || page === "review"));
              return (
                <div key={id}>
                  {(id === "home" || id === "calendar") && (
                    <div className="kicker">
                      {id === "home" ? "Création" : "Pilotage"}
                    </div>
                  )}
                  <button
                    aria-current={active ? "page" : undefined}
                    onClick={() => go(id)}
                  >
                    <Icon />
                    {areas[id]}
                    {id === "episodes" && (
                      <span aria-hidden>{s.episodes.length}</span>
                    )}
                  </button>
                </div>
              );
            })}
          </nav>
          <div className="who stack tight rule">
            <strong>
              <ShieldCheck size={18} /> {admin ? "Administrateur" : "Éditeur"}
            </strong>
            <Link href="/admin">Retour à l’administration</Link>
            <form method="post" action="/auth/logout">
              <button>
                <LogOut />
                Se déconnecter
              </button>
            </form>
          </div>
        </aside>
        <div className="workspace" inert={menu}>
          <div className="statusbar">
            <div className="inner row spread">
              <div className="row">
                <button
                  aria-controls="studio-nav"
                  aria-expanded={menu}
                  className="icon mobile"
                  ref={menuToggle}
                  aria-label="Ouvrir le menu"
                  onClick={() => toggle(true)}
                >
                  <Menu />
                </button>
                <span className="studio-title">Studio Paco</span>
              </div>
              <div className="row">
                {page === "classroom" ? (
                  <span className="badge info">
                    <BookOpen /> Vidéothèque élèves
                  </span>
                ) : (
                  <>
                    <span className="muted compact">
                      <Clock3 size={15} /> Paris · 18 h
                    </span>
                    <span
                      className={"badge " + (broadcasting ? "good" : "wait")}
                    >
                      {broadcasting ? <Radio /> : <PauseCircle />}
                      {broadcasting
                        ? "Diffusion autorisée"
                        : !s.settings.live
                          ? "Mode réel désactivé"
                          : "Diffusion suspendue"}
                    </span>
                    <button
                      className="icon"
                      aria-label="Actualiser le Studio"
                      title="Actualiser"
                      disabled={busy || dirty}
                      onClick={() => refresh()}
                    >
                      <RefreshCw className={busy ? "spin" : ""} />
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
          <main className="inner stack loose" aria-busy={busy}>
            <div className="row spread">
              <div className="row">
                {selectedVersion && page !== "week" && (
                  <button
                    aria-label="Retour aux épisodes"
                    className="icon"
                    onClick={() => go("episodes")}
                  >
                    <ArrowLeft />
                  </button>
                )}
                <h1 ref={heading} tabIndex={-1}>
                  {areas[page]}
                </h1>
                {busy && (
                  <span role="status" className="muted">
                    En cours…
                  </span>
                )}
              </div>
              {["episodes", "home"].includes(page) && actions}
            </div>
            <input
              hidden
              ref={input}
              type="file"
              accept=".mp4,video/mp4"
              aria-label="Fichier MP4"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f && validFile(f)) {
                  setNotice(undefined);
                  open({ kind: "create", file: f });
                }
              }}
            />
            {page === "week" && (
              <Week
                initialVersion={selectedVersion}
                monday={params.get("semaine")}
              />
            )}
            {page === "classroom" && admin && (
              <>
                {!!previews.length && <RecapGallery items={previews} />}
                <Classroom />
              </>
            )}
            {page === "home" && <Dashboard plan={startPlan} />}
            {page === "episodes" && <Library plan={startPlan} />}
            {page === "calendar" && (
              <Calendar
                plan={startPlan}
                pick={(day) => open({ kind: "schedule", day })}
              />
            )}
            {page === "edit" && selectedVersion && (
              <Editor key={selectedVersion.id} v={selectedVersion} />
            )}
            {page === "review" && selectedVersion && (
              <Preview key={selectedVersion.id} v={selectedVersion} />
            )}
            {page === "approval" && admin && <ApprovalQueue />}
            {page === "delivery" && admin && <Deliveries />}
            {page === "stats" && admin && <Stats />}
            {page === "settings" && <SettingsPanel />}
          </main>
        </div>
        {!popup && feedback}
        {popup && (
          <Modal
            close={close}
            title={
              popup.kind === "plan"
                ? "Préparer la semaine"
                : popup.kind === "schedule"
                  ? "Planifier à 18 h"
                  : popup.file
                    ? "Importer un MP4"
                    : "Créer un épisode"
            }
          >
            {popup.kind === "create" && (
              <form className="stack" onSubmit={(e) => create(e, popup.file)}>
                {popup.file && (
                  <div className="tile">
                    <strong>{popup.file.name}</strong>
                    <p className="muted">
                      Stockage privé · MP4 vertical 1080 × 1920, avec son, de 3
                      à 90 secondes. Le moteur contrôle le fichier après
                      l’import.
                    </p>
                  </div>
                )}
                <label>
                  Sujet
                  <input
                    required
                    maxLength={140}
                    name="topic"
                    defaultValue={popup.file?.name
                      .replace(/\.mp4$/i, "")
                      .slice(0, 140)}
                    placeholder="Ex. Anticiper dans un giratoire"
                  />
                </label>
                <label>
                  Rubrique
                  <select name="rubric">
                    {Object.entries(rubrics).map(([id, label]) => (
                      <option key={id} value={id}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary" disabled={busy}>
                  {busy
                    ? "En cours…"
                    : popup.file
                      ? "Importer la vidéo"
                      : "Créer le brouillon"}
                </button>
              </form>
            )}
            {popup.kind === "plan" && <Batch start={plan} />}
            {popup.kind === "schedule" && (
              <Schedule
                version={popup.version}
                initialDay={popup.day}
                close={() => open(undefined)}
              />
            )}
            {feedback}
          </Modal>
        )}
      </div>
    </StudioContext.Provider>
  );
}

function Batch({ start }: { start: (n: 7 | 30) => void }) {
  const { busy } = useStudio();
  const [count, choose] = useState<7 | 30>(7);
  return (
    <>
      <p>
        Alterne Le défi, À l’examen et Le chiffre. Chaque sujet reste en
        brouillon jusqu’à sa relecture.
      </p>
      <div className="seg">
        {([7, 30] as const).map((n) => (
          <button key={n} aria-pressed={count === n} onClick={() => choose(n)}>
            {n} jours
          </button>
        ))}
      </div>
      <button className="primary" disabled={busy} onClick={() => start(count)}>
        <CalendarPlus />
        Préparer les sujets
      </button>
    </>
  );
}

function Schedule({
  version,
  initialDay,
  close,
}: {
  version?: Version;
  initialDay?: string;
  close: () => void;
}) {
  const { s, run, busy } = useStudio();
  const [id, select] = useState(version?.id || "");
  const v = currentVersions(s).find((x) => x.id === id);
  const approved = currentVersions(s).filter(
    (x) => approvalFor(s, x) && !slotFor(s, x)?.frozen_at,
  );
  const approval = v && approvalFor(s, v);
  const [day, pick] = useState(
    initialDay || (version && slotFor(s, version)?.day) || s.today,
  );
  const occupied = s.slots.find((x) => x.day === day && x.version_id !== id);
  const problems =
    v && approval && day
      ? blockers(
          s,
          v,
          s.assets.find((a) => a.id === approval.asset_id),
          day,
        )
      : [];
  if (!approved.length)
    return (
      <p>
        Aucun épisode validé disponible. Revois un export dans Validation avant
        de choisir sa date.
      </p>
    );
  return (
    <>
      <label>
        Version validée
        <select value={id} onChange={(e) => select(e.target.value)}>
          <option value="">Choisir un épisode</option>
          {approved.map((x) => (
            <option value={x.id} key={x.id}>
              {x.content.topic} · V{x.revision}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date à Paris
        <input
          type="date"
          min={s.today}
          value={day}
          onChange={(e) => pick(e.target.value)}
        />
      </label>
      {occupied && (
        <p className="error">Créneau déjà réservé. Choisis une autre date.</p>
      )}
      <Issues items={problems} />
      <p>
        Un seul épisode par jour à 18 h. Un déplacement libère son ancienne date
        et exige de renouveler tout accord TikTok.
      </p>
      <button
        disabled={
          busy || !approval || day < s.today || !!occupied || !!problems.length
        }
        className="primary"
        onClick={async () => {
          if (
            approval &&
            (await run(
              { action: "schedule", approvalId: approval.id, day },
              "Calendrier mis à jour.",
            ))
          )
            close();
        }}
      >
        <CheckCircle2 />
        Confirmer la date
      </button>
    </>
  );
}
