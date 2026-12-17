"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  CalendarClock,
  CarFront,
  ChartNoAxesCombined,
  Clapperboard,
  Flag,
  TimerReset,
} from "lucide-react";
import {
  appleDevice,
  compatible,
  deviceTimezone,
  embedded,
  forgetPush,
  standalone,
  subscriptionKey,
} from "@/lib/pwa-client";
import {
  topics,
  type PushSettings,
  type PushStatus,
  type Topic,
} from "@/lib/push/types";
import { Install, postponeInstall } from "./Install";
import styles from "./reminders.module.css";

type Command =
  | {
      action: "enable";
      settings: PushSettings;
      subscription: PushSubscriptionJSON;
    }
  | { action: "save"; settings: PushSettings }
  | {
      action: "reconcile";
      permission: NotificationPermission;
      subscription: PushSubscriptionJSON | null;
    }
  | {
      action: "read" | "disable" | "disable-all" | "denied" | "defer" | "test";
    };

async function request(userId: string, command: Command): Promise<PushStatus> {
  const response = await fetch("/api/push", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    headers: { "x-student": userId, "content-type": "application/json" },
    body: JSON.stringify(command),
    signal: AbortSignal.timeout(15000),
  });
  // Logout can race the initial render, before the tab listens for focus.
  // A refused installation check is only a hint, never a logout decision.
  if (
    response.status === 403 &&
    (command.action === "read" || command.action === "reconcile")
  )
    window.dispatchEvent(new Event("mm:check-session"));
  const value = await response.json();
  if (!response.ok || !value.settings)
    throw Error(
      value.error === "orphan"
        ? "orphan"
        : response.status === 429
          ? "rate"
          : "unavailable",
    );
  return value;
}

type Device = {
  registration: ServiceWorkerRegistration | null;
  permission: NotificationPermission;
  ios: boolean;
  installed: boolean;
  help: string;
};
async function device(): Promise<Device> {
  const ios = appleDevice();
  const installed = standalone();
  const registration =
    (await Promise.race([
      window.monMonoWorker,
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 8000)),
    ])) ?? null;
  const permission = window.Notification?.permission ?? "default";
  let help = "";
  if (embedded())
    help =
      "Ouvre Mon Mono dans ton navigateur habituel pour activer les rappels.";
  else if (ios && !installed)
    help =
      "Sur iPhone ou iPad à partir de la version 16.4, installe Mon Mono puis ouvre-le depuis son icône.";
  else if (
    !registration?.pushManager?.getSubscription ||
    !registration?.pushManager?.subscribe ||
    !window.Notification?.requestPermission ||
    !window.PushManager
  )
    help =
      "Les notifications ne sont pas disponibles ici. Essaie un navigateur récent avec les notifications autorisées.";
  else if (permission === "denied")
    help =
      "Les notifications sont bloquées. Autorise-les pour Mon Mono dans les réglages de ton appareil ou de ton navigateur, puis reviens ici.";
  return { registration, permission, ios, installed, help };
}

type State = { status?: PushStatus; device?: Device; error?: string };
const Context = createContext<{
  state: State;
  change: (command: Command) => Promise<PushStatus>;
  refresh: () => void;
} | null>(null);

export function ReminderProvider({
  userId,
  offer,
  children,
}: {
  userId: string;
  offer: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [state, set] = useState<State>({});
  const [hidden, hide] = useState(false);
  const [opened] = useState(Date.now);
  const [tick, refresh] = useState(0);
  const generation = useRef(0);
  const pending = useRef(false);
  useEffect(() => {
    // Laisser le lien et sa cible dans le DOM pendant la navigation.
    if (path === "/app/parametres" && offer) {
      const timer = window.setTimeout(() => hide(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, [path, offer]);
  useEffect(() => {
    let active = true;
    async function reconcile() {
      const current = ++generation.current;
      try {
        const d = await device();
        if (!active || generation.current !== current) return;
        const manager = d.registration?.pushManager;
        const permission = d.permission;
        // Une permission retirée doit être transmise au serveur même si le
        // navigateur refuse désormais la lecture de l’abonnement local.
        const sub = await manager?.getSubscription?.().catch(() => undefined);
        const revoked =
          permission === "denied" ||
          (permission === "default" && !!window.Notification && !!manager);
        if (manager && sub === undefined && !revoked && !d.help)
          d.help =
            "Abonnement local inaccessible. Vérifie les réglages de ton navigateur puis reviens ici.";
        if (!active || generation.current !== current) return;
        // Une ouverture ne demande jamais de permission et ne crée aucun abonnement.
        const status = await request(
          userId,
          revoked || sub !== undefined
            ? {
                action: "reconcile",
                permission,
                subscription: sub?.toJSON() ?? null,
              }
            : { action: "read" },
        );
        if (!active || generation.current !== current) return;
        if (
          sub &&
          (permission !== "granted" ||
            !status.active ||
            (status.publicKey && !compatible(sub, status.publicKey)))
        ) {
          forgetPush();
          if (status.active) {
            const updated = await request(userId, { action: "disable" });
            if (active && generation.current === current)
              set({ device: d, status: updated });
            return;
          }
        }
        set({ device: d, status });
      } catch (error) {
        if (!active || generation.current !== current) return;
        if (error instanceof Error && error.message === "orphan") forgetPush();
        set({
          error:
            "Impossible de vérifier tes rappels. Réessaie quand tu es en ligne.",
        });
      }
    }
    function visible() {
      if (!pending.current && document.visibilityState === "visible")
        void reconcile();
    }
    void reconcile();
    document.addEventListener("visibilitychange", visible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", visible);
    };
  }, [userId, tick]);
  async function change(command: Command) {
    const current = ++generation.current;
    pending.current = true;
    try {
      const status = await request(userId, command);
      if (current === generation.current)
        set((previous) => ({ device: previous.device, status }));
      return status;
    } finally {
      pending.current = false;
    }
  }
  const { status, device: d } = state;
  const resume = path === "/app" && d?.ios && d.installed && !status?.chosenAt;
  const invite =
    path !== "/app/parametres" &&
    !hidden &&
    (offer || resume) &&
    status &&
    d?.permission !== "denied" &&
    !status.denied &&
    !status.primary &&
    (!status.deferUntil || Date.parse(status.deferUntil) <= opened);
  function defer() {
    hide(true);
    postponeInstall();
    void change({ action: "defer" }).catch(() => {});
  }
  return (
    <Context.Provider
      value={{ state, change, refresh: () => refresh((n) => n + 1) }}
    >
      {children}
      {invite && (
        <aside className={styles.invite} aria-live="polite">
          <h2>
            {resume
              ? "Terminer l’activation des rappels"
              : "On garde le rythme ?"}
          </h2>
          <p>
            Je peux te rappeler ton prochain défi ou t’aider à faire le point
            après ta leçon. Tu choisis l’heure et les sujets. Un rappel par jour
            maximum.
          </p>
          <div className={styles.actions}>
            <Link href="/app/parametres#rappels" className="primary">
              Choisir mes rappels
            </Link>
            <button type="button" className="textbtn" onClick={defer}>
              Plus tard
            </button>
          </div>
          <Install compact />
        </aside>
      )}
    </Context.Provider>
  );
}

const labels = {
  exam: ["Veille de l’examen", "Prépare-toi tranquillement la veille.", Flag],
  lesson: [
    "Après la leçon",
    "Pense au débrief pendant que c’est frais.",
    CarFront,
  ],
  progress: [
    "Progression",
    "Fais le point sur un objectif atteint.",
    ChartNoAxesCombined,
  ],
  video: [
    "Vidéo utile",
    "Découvre une nouvelle vidéo liée à ta priorité.",
    Clapperboard,
  ],
  return: ["Reprise", "Retrouve Paco après trois jours de pause.", TimerReset],
  daily: [
    "Défi du jour",
    "Un défi si tu ne l’as pas encore fait.",
    CalendarClock,
  ],
} as const;
const times = Array.from(
  { length: 51 },
  (_, i) =>
    String(8 + Math.floor(i / 4)).padStart(2, "0") +
    ":" +
    String((i % 4) * 15).padStart(2, "0"),
);
type Dates = { exam: string; nextLesson: string };

export function Reminders(dates: Dates) {
  const { state, refresh } = useContext(Context)!;
  return (
    <>
      <Install />
      <section
        className={"panel stack " + styles.panel}
        id="rappels"
        aria-labelledby="titre-rappels"
      >
        <h2 id="titre-rappels">
          <Bell aria-hidden /> Les rappels de Paco
        </h2>
        <p>
          Un rappel par jour maximum, sur ton appareil principal. Tu peux
          changer d’avis à tout moment. Consulte ton téléphone uniquement à
          l’arrêt.
        </p>
        {state.status && state.device ? (
          <Settings {...dates} status={state.status} device={state.device} />
        ) : (
          <div role="status">
            {state.error ? (
              <>
                {state.error}{" "}
                <button type="button" className="link" onClick={refresh}>
                  Réessayer
                </button>
              </>
            ) : (
              "Vérification de cet appareil…"
            )}
          </div>
        )}
      </section>
    </>
  );
}

function Settings({
  exam,
  nextLesson,
  status,
  device: d,
}: Dates & { status: PushStatus; device: Device }) {
  const { change } = useContext(Context)!;
  const local = deviceTimezone();
  const [settings, set] = useState<PushSettings>(() =>
    status.chosenAt
      ? status.settings
      : {
          topics: ["exam", "lesson"],
          timezone: local,
          time: "19:00",
          detailed: false,
        },
  );
  const [busy, wait] = useState(false);
  const [message, notice] = useState("");
  const [denied, deny] = useState<Device | null>(null);
  const zones = Array.from(
    new Set([
      settings.timezone,
      local,
      "Europe/Paris",
      "UTC",
      ...(Intl.supportedValuesOf?.("timeZone") ?? []),
    ]),
  );
  const enabled = !!status.publicKey && ["test", "live"].includes(status.mode);
  const locked = !!d.help || denied === d || !enabled;
  const primary = status.primary === "here";
  const active = status.active;
  const canEdit = settings.topics.length > 0;
  async function submit(
    action: "enable" | "save" | "disable" | "disable-all" | "test",
  ) {
    if (busy) return;
    wait(true);
    notice("");
    let created: PushSubscription | undefined;
    try {
      if (action === "enable") {
        if (!status.publicKey || !canEdit || locked || !d.registration) return;
        // Reste dans le geste explicite de l'élève, sans requête préalable.
        const permission =
          Notification.permission === "granted"
            ? "granted"
            : await Notification.requestPermission();
        if (permission !== "granted") {
          if (permission === "denied") {
            deny(d);
            notice(
              "Autorisation refusée. Tu peux la modifier dans les réglages du navigateur.",
            );
            await change({ action: "denied" });
          } else
            notice(
              "Aucune autorisation donnée. Tes rappels restent désactivés ici.",
            );
          return;
        }
        const manager = d.registration.pushManager;
        let sub = await manager.getSubscription();
        if (sub && !compatible(sub, status.publicKey)) {
          await sub.unsubscribe();
          sub = null;
        }
        if (!sub) {
          created = await manager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: subscriptionKey(status.publicKey),
          });
          sub = created;
        }
        const result = await change({
          action,
          settings,
          subscription: sub.toJSON(),
        });
        if (!result.active || result.primary !== "here") throw Error();
        notice("Rappels activés sur cet appareil.");
      } else {
        const result = await change(
          action === "save" ? { action, settings } : { action },
        );
        if (action === "test")
          notice(
            result.testAccepted
              ? "Test envoyé. Le moment d’affichage dépend de ton appareil."
              : "Envoi du test non confirmé.",
          );
        else if (action === "save") notice("Choix de rappels enregistrés.");
        else {
          forgetPush();
          notice(
            "Désactivation enregistrée. Un rappel déjà transmis peut encore apparaître.",
          );
        }
      }
    } catch (error) {
      if (created) await created.unsubscribe().catch(() => {});
      notice(
        error instanceof Error && error.message === "rate"
          ? "Patiente avant de réessayer."
          : "Opération non confirmée. Vérifie ta connexion et tes autorisations, puis réessaie.",
      );
    } finally {
      wait(false);
    }
  }
  function toggle(topic: Topic) {
    set({
      ...settings,
      topics: settings.topics.includes(topic)
        ? settings.topics.filter((t) => t !== topic)
        : [...settings.topics, topic],
    });
  }
  return (
    <>
      <div className={styles.status}>
        <strong>
          {primary
            ? "Cet appareil est principal"
            : active
              ? "Cet appareil est enregistré"
              : "Rappels désactivés sur cet appareil"}
        </strong>
        {status.primary === "elsewhere" && (
          <p>
            Un autre appareil reçoit tes rappels. Activer ici le remplacera.
          </p>
        )}
        {d.help && <p>{d.help}</p>}
        {!enabled && (
          <p>
            {status.mode === "dry-run"
              ? "Simulation en cours. Aucun rappel ni test ne part."
              : "Le service d’envoi est désactivé ou indisponible pour ce compte."}
          </p>
        )}
        {enabled && status.mode === "test" && (
          <p>Essai réservé aux comptes de test.</p>
        )}
      </div>
      <fieldset className={styles.topics} disabled={busy}>
        <legend>Quels sujets t’intéressent ?</legend>
        <div className={styles.grid}>
          {topics.map((topic) => {
            const [name, info, Icon] = labels[topic];
            return (
              <label key={topic} className={styles.topic}>
                <Icon aria-hidden size={21} />
                <span>
                  {name}
                  <small>
                    {topic === "video" && !status.videoAvailable
                      ? "Aucune nouvelle vidéo pour le moment"
                      : info}
                  </small>
                </span>
                <input
                  type="checkbox"
                  checked={settings.topics.includes(topic)}
                  onChange={() => toggle(topic)}
                />
              </label>
            );
          })}
        </div>
      </fieldset>
      {!canEdit && (
        <p>
          Choisis au moins un sujet pour activer ou enregistrer tes rappels.
        </p>
      )}
      {((!exam && settings.topics.includes("exam")) ||
        (!nextLesson && settings.topics.includes("lesson"))) && (
        <p>
          Pour recevoir les rappels datés, renseigne ton profil et enregistre
          tes préférences.
          {!exam && settings.topics.includes("exam") && (
            <>
              {" "}
              <a href="#exam">Ajouter l’examen</a>.
            </>
          )}
          {!nextLesson && settings.topics.includes("lesson") && (
            <>
              {" "}
              <a href="#nextLesson">Ajouter la leçon</a>.
            </>
          )}
        </p>
      )}
      <div className={styles.grid}>
        <label>
          Heure locale
          <select
            value={settings.time}
            onChange={(e) => set({ ...settings, time: e.target.value })}
            disabled={busy}
          >
            {times.map((time) => (
              <option key={time} value={time}>
                {time.replace(":", " h ")}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fuseau horaire
          <select
            value={settings.timezone}
            onChange={(e) => set({ ...settings, timezone: e.target.value })}
            disabled={busy}
          >
            {zones.map((zone) => (
              <option key={zone}>{zone}</option>
            ))}
          </select>
        </label>
      </div>
      {local !== settings.timezone && (
        <p>
          Ton appareil utilise le fuseau {local}. Modifie le fuseau si tu veux
          suivre l’heure locale.
        </p>
      )}
      <div className={styles.preview}>
        <strong>Paco · Mon Mono</strong>
        <p>
          {settings.detailed
            ? "On révise les priorités ensemble ?"
            : "Ton prochain entraînement est prêt. On s’y met ?"}
        </p>
        <small>Exemple sur l’écran verrouillé</small>
      </div>
      <label className={styles.toggle}>
        <input
          type="checkbox"
          disabled={busy}
          checked={settings.detailed}
          onChange={(e) => set({ ...settings, detailed: e.target.checked })}
        />{" "}
        Afficher le thème pédagogique quand c’est possible
      </label>
      <div className={styles.actions}>
        {!primary && (
          <button
            className="primary"
            disabled={busy || locked || !canEdit}
            onClick={() => submit("enable")}
          >
            Activer sur cet appareil
          </button>
        )}
        {active && (
          <button
            className={primary ? "primary" : "secondary"}
            disabled={busy || !canEdit}
            onClick={() => submit("save")}
          >
            Enregistrer mes rappels
          </button>
        )}
        <button
          className="secondary"
          disabled={busy || locked || !active}
          onClick={() => submit("test")}
        >
          Recevoir un test
        </button>
      </div>
      <div className={styles.actions}>
        <button
          className="link"
          disabled={busy || !active}
          onClick={() => submit("disable")}
        >
          Désactiver sur cet appareil
        </button>
        <button
          className="link"
          disabled={busy}
          onClick={() => submit("disable-all")}
        >
          Tout désactiver
        </button>
      </div>
      <p role="status" aria-live="polite">
        {busy ? "En cours…" : message}
      </p>
    </>
  );
}
