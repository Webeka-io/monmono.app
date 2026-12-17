"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigationReads } from "./NavigationReads";
import type { Day } from "@/lib/journal/facts";

const empty = {
  days: [] as Day[],
  cursor: "",
  more: false,
  pending: false,
  preferences: { journal: false, written_only: false },
};
type State = typeof empty;
type Changes = { date: string; text?: string } | null;
const problem = "Impossible de charger tes bilans. Vérifie ta connexion.";
export function refreshJournalTabs(userId: string) {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("paco-" + userId);
    channel.postMessage("refresh");
    channel.close();
  }
}

type HomeSeed = Pick<State, "days" | "preferences">;

export function useJournal(userId: string, date?: string, seed?: HomeSeed) {
  const reads = useNavigationReads();
  const [state, set] = useState({ ...empty, ...seed, userId });
  const [loading, busy] = useState(!seed);
  const [error, warn] = useState("");
  const request = useRef({ seq: 0 });
  const channel = useRef<BroadcastChannel | null>(null);
  const read = useCallback(
    async (before?: string) => {
      const seq = ++request.current.seq;
      busy(true);
      try {
        const query = new URLSearchParams(
          before ? { before } : date ? { date } : {},
        );
        const res =
          (!before && !date
            ? await reads?.take("/api/journal?", userId)
            : undefined) ??
          (await fetch("/api/journal?" + query, {
            headers: { "x-student": userId },
            cache: "no-store",
          }));
        if (seq !== request.current.seq) return;
        if (res.status === 401 || res.status === 403) {
          window.dispatchEvent(new Event("mm:check-session"));
          set({ ...empty, userId });
          warn("Compte à vérifier. Recharge ton espace.");
          return;
        }
        if (!res.ok) throw Error();
        const page: State = await res.json();
        if (seq !== request.current.seq) return;
        set((prev) => {
          if (!before || prev.userId !== userId || !page.preferences.journal)
            return { ...page, userId };
          const days = new Map(
            [...prev.days, ...page.days].map((d) => [d.date, d]),
          );
          return {
            ...page,
            userId,
            days: [...days.values()].sort((a, b) =>
              b.date.localeCompare(a.date),
            ),
          };
        });
        warn("");
      } catch {
        if (seq === request.current.seq) warn(problem);
      } finally {
        if (seq === request.current.seq) busy(false);
      }
    },
    [userId, date, reads],
  );
  const refresh = useCallback(() => {
    void read();
  }, [read]);
  useEffect(() => {
    const sequence = request.current;
    // The server seed is a single day for the initial home render only.
    // Other views and subsequent visits always read a fresh journal.
    const timer = seed ? undefined : setTimeout(refresh, 0);
    const check = () => {
      if (document.visibilityState === "visible") refresh();
    };
    // The first pageshow used to race the initial read on fast connections.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) check();
    };
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", restore);
    document.addEventListener("visibilitychange", check);
    const listener =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("paco-" + userId)
        : null;
    if (listener) listener.onmessage = check;
    channel.current = listener;
    return () => {
      ++sequence.seq;
      clearTimeout(timer);
      listener?.close();
      channel.current = null;
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", restore);
      document.removeEventListener("visibilitychange", check);
    };
  }, [userId, refresh, seed]);
  // Use the subscriber's own channel to avoid echoing our write back into
  // a second local GET. Other tabs and other listeners still receive it.
  function notifyOthers() {
    if (channel.current) channel.current.postMessage("refresh");
    else refreshJournalTabs(userId);
  }
  async function save(patch: object) {
    try {
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "x-student": userId, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) {
        if (res.status === 409) await read();
        warn((await res.json()).error || problem);
        return false;
      }
      notifyOthers();
      await read();
      return true;
    } catch {
      warn("Modification non confirmée. Vérifie ta connexion.");
      return false;
    }
  }
  const current = state.userId === userId ? state : empty;
  return {
    ...current,
    loading,
    notifyOthers,
    error,
    refresh,
    loadMore: () => {
      void read(current.cursor);
    },
    updatePreferences: (p: Partial<State["preferences"]>) => save(p),
    edit: (date: string, version: number, changes: Changes) =>
      save({ date, version, changes }),
  };
}
