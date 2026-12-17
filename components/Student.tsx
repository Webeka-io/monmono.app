"use client";
import { useEffect, createContext, useState, useContext, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { House, MessagesSquare, BookOpen, UserRound } from "lucide-react";
import ui from "./Student.module.css";
import { Brand } from "./Brand";
import type { bootstrap } from "@/lib/student-server";
import {
  guestKey,
  guestSchema,
  type Data,
  type Answer,
  type Attempt,
} from "@/lib/model";
import { exercises } from "@/lib/catalog";
type Current = Awaited<ReturnType<typeof bootstrap>>;
type ReplyAudio = { id: string; clip: Blob } | null;
type State = Current & {
  replyAudio: ReplyAudio;
  setReplyAudio: React.Dispatch<React.SetStateAction<ReplyAudio>>;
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
function Navigation() {
  const path = usePathname();
  const { data } = useStudent();
  return (
    <header className={`top ${ui.header}`}>
      <div className="bar">
        <Brand home="/app" />
        <nav aria-label="Espace élève">
          {tabs.map(([url, label, Icon]) => (
            <Link
              key={url}
              href={url}
              aria-current={
                path === url ||
                (url === "/app/progression" && path === "/app/suivi")
                  ? "page"
                  : undefined
              }
            >
              <Icon aria-hidden size={21} />
              {label}
            </Link>
          ))}
        </nav>
        <Link
          aria-label="Paramètres"
          aria-current={path === "/app/parametres" ? "page" : undefined}
          className="profile"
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
        Ton résultat est enregistré dans ta progression.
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
  children,
  welcome = false,
}: {
  initial: Current;
  children: React.ReactNode;
  welcome?: boolean;
}) {
  const path = usePathname();
  const inChat = path === "/app/paco";
  const [current, set] = useState(initial);
  const [replyAudio, setReplyAudio] = useState<ReplyAudio>(null);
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
      const row: Attempt = await response.json();
      set((c) => ({
        ...c,
        attempts: [row, ...c.attempts.filter((x) => x.id !== row.id)].slice(
          0,
          c.rights.fullHistory ? 1000 : 1,
        ),
      }));
      return true;
    } catch {
      return false;
    }
  }
  return (
    <Context.Provider
      value={{ ...current, save, busy, attempt, replyAudio, setReplyAudio }}
    >
      <div className={inChat ? `student paco-shell ${ui.shell}` : "student"}>
        {welcome ? (
          <div className="bar">
            <Brand />
            <form action="/auth/logout" method="post">
              <button className="link">Se déconnecter</button>
            </form>
          </div>
        ) : (
          <Navigation />
        )}
        <main
          className={
            inChat ? undefined : welcome ? "welcome stack" : "workspace stack"
          }
        >
          {error && (
            <p className={inChat ? ui.chatAlert : "panel"} role="alert">
              {error}
            </p>
          )}
          {welcome && <Invitation />}
          {children}
          {!welcome && (path === "/app" || path === "/app/suivi") && (
            <Invitation />
          )}
        </main>
      </div>
    </Context.Provider>
  );
}
