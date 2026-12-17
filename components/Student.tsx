"use client";
import {
  useCallback,
  useEffect,
  createContext,
  useState,
  useContext,
  useRef,
} from "react";
import { usePathname } from "next/navigation";
import { flushSync } from "react-dom";
import {
  checkSession,
  expiredEvent,
  listenForSignout,
} from "@/lib/student-session";
import Link from "next/link";
import { House, MessagesSquare, BookOpen, UserRound } from "lucide-react";
import { ReminderProvider } from "./Reminders";
import { StudentAnalytics } from "./WebAnalytics";
import ui from "./Student.module.css";
import {
  NavigationReads,
  useNavigationReads,
  useWarmLinks,
} from "./NavigationReads";
import { navigationReads } from "@/lib/navigation-reads";
import { Brand } from "./Brand";
import type { Day } from "@/lib/journal/facts";
import type { GoalRecord } from "@/lib/journal/goals";
import type { bootstrap } from "@/lib/student-server";
import {
  guestKey,
  guestSchema,
  type Data,
  type Answer,
  type Attempt,
} from "@/lib/model";
import { exercises } from "@/lib/catalog";
import { firstDebrief } from "@/lib/billing/invites";
type Current = Awaited<ReturnType<typeof bootstrap>>;
type SessionClips = ReadonlyMap<string, Blob>;
type HomeJournal = {
  goals: GoalRecord[];
  days: Day[];
  preferences: { journal: boolean; written_only: boolean };
};
type State = Current & {
  home?: Promise<HomeJournal | undefined>;
  firstLessonId?: string;
  sessionClips: SessionClips;
  keepSessionClip: (id: string, clip?: Blob) => void;
  clearReplyAudio: (retain?: ReadonlySet<string>) => void;
  save: (
    data: Data,
    event?: "preparation" | "debrief",
    ref?: string,
  ) => Promise<boolean>;
  attempt: (answer: Answer) => Promise<boolean>;
  busy: boolean;
};
const Context = createContext<State | null>(null);
export function useStudent() {
  const value = useContext(Context);
  if (!value) throw Error("Missing StudentProvider");
  return value;
}
const tabs = [
  ["/app", "Accueil", House],
  ["/app/paco", "Paco", MessagesSquare],
  ["/app/progression", "Progression", BookOpen],
] as const;
function Navigation({ path }: { path: string }) {
  const { data } = useStudent();
  const warm = useWarmLinks();
  const [intent, setIntent] = useState("");
  const reads = useNavigationReads();
  return (
    <header className={`top ${ui.header}`}>
      <div className="bar">
        <Brand home="/app" />
        <nav aria-label="Espace élève">
          {tabs.map(([url, label, Icon]) => (
            <Link
              key={url}
              href={url}
              prefetch={
                warm &&
                path !== url &&
                url !== "/app" &&
                (intent === url ||
                  (path === "/app/paco" && url === "/app/progression"))
              }
              onFocus={() => setIntent(url)}
              onMouseEnter={() => setIntent(url)}
              onBlur={() => setIntent("")}
              onMouseLeave={() => setIntent("")}
              onNavigate={() => {
                if (path !== url) reads?.navigate(url);
              }}
              aria-label={label}
              aria-current={path === url ? "page" : undefined}
            >
              <Icon aria-hidden size={21} />
              <span>{label}</span>
            </Link>
          ))}
        </nav>
        <Link
          aria-label="Paramètres"
          aria-current={path === "/app/parametres" ? "page" : undefined}
          className="profile"
          prefetch={false}
          href="/app/parametres"
        >
          {data.profile.name.slice(0, 1).toUpperCase() || (
            <UserRound size={20} />
          )}
        </Link>
      </div>
    </header>
  );
}
function Invitation() {
  const { attempt, email } = useStudent();
  const [guest, setGuest] = useState<ReturnType<
    typeof guestSchema.parse
  > | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [imported, setImported] = useState(false);
  useEffect(() => {
    try {
      const stored = localStorage.getItem(guestKey);
      if (!stored) return;
      const value = guestSchema.parse(JSON.parse(stored));
      if (value.expires <= Date.now()) {
        localStorage.removeItem(guestKey);
        return;
      }
      const initial = window.setTimeout(() => setGuest(value), 0);
      const expiry = window.setTimeout(
        () => setGuest(null),
        value.expires - Date.now(),
      );
      const check = (e: StorageEvent) => {
        if (e.key === guestKey && e.newValue !== stored) setGuest(null);
      };
      window.addEventListener("storage", check);
      return () => {
        window.clearTimeout(initial);
        window.clearTimeout(expiry);
        window.removeEventListener("storage", check);
      };
    } catch {
      return;
    }
  }, []);
  function clear() {
    localStorage.removeItem(guestKey);
    setGuest(null);
  }
  if (!guest)
    return imported ? (
      <p role="status" className="panel">
        Ton résultat est enregistré dans ton suivi.
      </p>
    ) : null;
  const x = exercises.find((x) => x.id === guest.exercise_id);
  return (
    <section className="panel stack">
      <h2>Garder ton résultat ?</h2>
      <p>
        {x?.title} · {x?.choices[guest.choice]}
      </p>
      <p>
        Cette tentative a été faite sur ce navigateur. L’ajouter au compte{" "}
        <b>{email}</b> ?
      </p>
      <div className="row">
        <button
          className="secondary"
          disabled={busy}
          onClick={async () => {
            if (guest.expires <= Date.now() || !localStorage.getItem(guestKey))
              return clear();
            setBusy(true);
            if (await attempt(guest)) {
              clear();
              setImported(true);
            } else setError(true);
            setBusy(false);
          }}
        >
          Ajouter à mon compte
        </button>
        <button className="link" disabled={busy} onClick={clear}>
          Continuer sans résultat
        </button>
      </div>
      {error && (
        <p role="alert">
          Import impossible. Vérifie ta connexion ou poursuis sans ce résultat.
        </p>
      )}
    </section>
  );
}
export function StudentProvider({
  initial,
  initialHome,
  children,
  welcome = false,
  analyticsEnabled = false,
}: {
  initial: Current;
  initialHome?: Promise<HomeJournal | undefined>;
  children: React.ReactNode;
  welcome?: boolean;
  analyticsEnabled?: boolean;
}) {
  const path = usePathname();
  const [reads] = useState(() => navigationReads(initial.userId));
  useEffect(() => reads.clear, [reads]);
  useEffect(() => {
    if (welcome || path === "/app/progression") return;
    // popstate is an actual history traversal, unlike a link preview.
    // Dated journal entries have their own query and must fetch it directly.
    const traverse = () => {
      if (
        location.pathname === "/app/progression" &&
        !new URLSearchParams(location.search).has("date")
      )
        reads.navigate("/app/progression");
    };
    window.addEventListener("popstate", traverse);
    return () => window.removeEventListener("popstate", traverse);
  }, [path, reads, welcome]);
  const inChat = path === "/app/paco";
  // Les anciens favoris peuvent monter brièvement le layout avant la
  // redirection de Next. Ils ne doivent pas lancer la synchronisation push.
  const showPrompts =
    !inChat && !path.startsWith("/app/progression") && path !== "/app/suivi";
  const layout = welcome ? "welcome stack" : "workspace stack";
  const [current, set] = useState(initial);
  // An initial document may include the latest day. Discard it on departure,
  // so back navigation cannot restore a day edited or deleted elsewhere.
  const [home, setHome] = useState(initialHome);
  if (home && path !== "/app") setHome(undefined);
  // Only session-only replies share a Blob across in-app navigation.
  // The provider is keyed by account. No URL, cookie or browser storage survives a reload.
  const [sessionClips, setSessionClips] = useState<SessionClips>(
    () => new Map(),
  );
  const keepSessionClip = useCallback((id: string, clip?: Blob) => {
    setSessionClips((clips) => {
      const next = new Map(clips);
      if (clip) next.set(id, clip);
      else next.delete(id);
      return next;
    });
  }, []);
  const clearReplyAudio = useCallback(
    (retain?: ReadonlySet<string>) => {
      setSessionClips((clips) => {
        if (!clips.size) return clips;
        const next = new Map([...clips].filter(([id]) => retain?.has(id)));
        return next.size === clips.size ? clips : next;
      });
      if (!retain && typeof BroadcastChannel !== "undefined") {
        const channel = new BroadcastChannel("paco-audio-" + initial.userId);
        channel.postMessage("clear");
        channel.close();
      }
    },
    [initial.userId],
  );
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const channel = new BroadcastChannel("paco-audio-" + initial.userId);
    channel.onmessage = () => {
      setSessionClips(new Map());
      window.dispatchEvent(new Event("paco-access-change"));
    };
    return () => channel.close();
  }, [initial.userId]);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    // Unmount the whole private tree, even during a stream. A sibling window
    // may still be signing out, so do not reload it with the old cookie.
    function hide() {
      reads.clear();
      flushSync(() => {
        setSessionClips(new Map());
        setLocked(true);
      });
    }
    const expire = () => {
      hide();
      window.location.reload();
    };
    const close = listenForSignout(hide);
    window.addEventListener(expiredEvent, expire);
    return () => {
      close();
      window.removeEventListener(expiredEvent, expire);
    };
  }, [reads]);
  const [firstLessonId, setFirstLesson] = useState<string>();
  const [offer, invite] = useState(false);
  // L’import peut réussir sur /bienvenue, avant que les réglages soient accessibles.
  useEffect(() => {
    if (welcome || !showPrompts) return;
    try {
      const pending = sessionStorage.getItem("monmono-import-offer");
      if (pending === initial.userId) {
        const timer = window.setTimeout(() => {
          sessionStorage.removeItem("monmono-import-offer");
          invite(true);
        }, 0);
        return () => window.clearTimeout(timer);
      }
    } catch {
      /* Le stockage navigateur est facultatif. */
    }
  }, [welcome, showPrompts, initial.userId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const headers = {
    "content-type": "application/json",
    "x-student": initial.userId,
  };
  useEffect(() => {
    const offline = () =>
      setError(
        "Connexion interrompue. Garde cette page ouverte et réessaie dès ton retour en ligne.",
      );
    const online = () => setError("");
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) location.reload();
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
      window.removeEventListener("pageshow", restore);
    };
  }, []);
  useEffect(() => {
    if (welcome) return;
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (document.hidden || pending || !navigator.onLine) return;
      pending = true;
      try {
        const response = await fetch("/api/billing/status", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-student": initial.userId,
          },
          body: JSON.stringify({ local: true }),
          signal: controller.signal,
          cache: "no-store",
        });
        if (controller.signal.aborted) return;
        checkSession(response);
        if (!response.ok) return;
        const { plan, rights, billing } = await response.json();
        if (!controller.signal.aborted && plan && rights && billing) {
          set((c) => ({
            ...c,
            plan,
            rights,
            billing,
          }));
        }
      } catch {
        /* Preserve the current form if a background refresh failed. */
      } finally {
        pending = false;
      }
    };
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("mm:check-session", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("mm:check-session", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [welcome, initial.userId]);
  async function save(
    data: Data,
    event?: "debrief" | "preparation",
    ref?: string,
  ) {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/student", {
        method: "POST",
        headers,
        body: JSON.stringify({ data, revision: current.revision, event, ref }),
      });
      if (!response.ok) {
        setError(
          response.status === 409
            ? "Une autre version existe. Copie tes modifications puis actualise la page."
            : "Enregistrement impossible. Vérifie les champs et ta connexion.",
        );
        return false;
      }
      const { revision } = await response.json();
      if (firstDebrief(event, ref, current.data.lessons.length, data.lessons))
        setFirstLesson(ref);
      if (!data.profile.ai) clearReplyAudio();
      set((c) => ({ ...c, revision, data }));
      return true;
    } catch {
      setError("Connexion interrompue. Garde cette page ouverte et réessaie.");
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function attempt(answer: Answer) {
    try {
      const response = await fetch("/api/attempt", {
        method: "POST",
        headers,
        body: JSON.stringify(answer),
      });
      if (!response.ok) return false;
      const row: Attempt & { offerReminders?: true } = await response.json();
      if (row.correct && row.offerReminders === true) {
        if (welcome) {
          try {
            sessionStorage.setItem("monmono-import-offer", initial.userId);
          } catch {}
        } else invite(true);
      }
      set((c) => ({
        ...c,
        attempts: [row, ...c.attempts]
          .sort(
            (a, b) =>
              b.created_at.localeCompare(a.created_at) ||
              b.id.localeCompare(a.id),
          )
          .slice(0, 1),
      }));
      return true;
    } catch {
      return false;
    }
  }
  if (locked)
    return (
      <main className="student workspace stack">
        <p role="status">
          La session a changé. Vérifie ton compte pour continuer.
        </p>
        <a href="/app" className="primary">
          Rouvrir mon espace
        </a>
      </main>
    );
  return (
    <NavigationReads value={reads}>
      <Context.Provider
        value={{
          ...current,
          home,
          firstLessonId,
          sessionClips,
          keepSessionClip,
          clearReplyAudio,
          save,
          busy,
          attempt,
        }}
      >
        {analyticsEnabled && current.data.profile.analytics && (
          <StudentAnalytics />
        )}
        <div className={inChat ? "student paco-shell" : "student"}>
          {welcome ? (
            <div className="bar">
              <Brand />
              <form action="/auth/logout" method="post">
                <button className="link">Se déconnecter</button>
              </form>
            </div>
          ) : (
            <Navigation path={path} />
          )}
          <main className={inChat ? undefined : layout}>
            {error && (
              <p className={inChat ? ui.chatAlert : "panel"} role="alert">
                {error}
              </p>
            )}
            {showPrompts && path !== "/app" && <Invitation />}
            {welcome || !showPrompts ? (
              children
            ) : (
              <ReminderProvider userId={current.userId} offer={offer}>
                {children}
                {path === "/app" && <Invitation />}
              </ReminderProvider>
            )}
          </main>
        </div>
      </Context.Provider>
    </NavigationReads>
  );
}
