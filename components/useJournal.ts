"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkSession } from "@/lib/student-session";
import type { Day } from "@/lib/journal/facts";
import type { GoalRecord } from "@/lib/journal/goals";

const empty = {
  goals: [] as GoalRecord[],
  days: [] as Day[],
  cursor: "",
  more: false,
  pending: false,
  preferences: { journal: false, written_only: false },
};
type State = typeof empty;
type Changes = { date: string; text?: string } | null;
const problem = "Impossible de charger ton suivi. Vérifie ta connexion.";
export function refreshJournalTabs(userId: string) {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("paco-" + userId);
    channel.postMessage("refresh");
    channel.close();
  }
}

export function useJournal(userId: string, date?: string) {
  const [state, set] = useState({ ...empty, userId });
  const [loading, busy] = useState(true);
  const [initializedFor, markInitialized] = useState("");
  const [error, warn] = useState("");
  const request = useRef({ seq: 0, scope: 0 });
  const read = useCallback(
    async (before?: string) => {
      const seq = ++request.current.seq;
      busy(true);
      try {
        const query = new URLSearchParams(
          before ? { before } : date ? { date } : {},
        );
        const res = await fetch("/api/journal?" + query, {
          headers: { "x-student": userId },
          cache: "no-store",
        });
        if (seq !== request.current.seq) return;
        if (res.status === 401 || res.status === 403) {
          checkSession(res);
          set({ ...empty, userId });
          warn("Compte à vérifier. Recharge ton espace.");
          return;
        }
        if (!res.ok) throw Error();
        const page: State = { goals: [], ...(await res.json()) };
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
        if (seq === request.current.seq) {
          busy(false);
          markInitialized(userId);
        }
      }
    },
    [userId, date],
  );
  const refresh = useCallback(() => {
    void read();
  }, [read]);
  useEffect(() => {
    const sequence = request.current;
    const timer = setTimeout(refresh, 0);
    const check = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("paco-" + userId)
        : null;
    if (channel) channel.onmessage = check;
    return () => {
      ++sequence.seq;
      ++sequence.scope;
      clearTimeout(timer);
      channel?.close();
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [userId, refresh]);
  async function save(patch: object) {
    const scope = request.current.scope;
    try {
      const res = await fetch("/api/journal", {
        method: "POST",
        headers: { "x-student": userId, "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (res.ok) refreshJournalTabs(userId);
      if (scope !== request.current.scope) return false;
      if (!res.ok) {
        if (res.status === 409) await read();
        const message = (await res.json()).error;
        if (scope === request.current.scope) warn(message || problem);
        return false;
      }
      await read();
      return true;
    } catch {
      if (scope === request.current.scope)
        warn("Modification non confirmée. Vérifie ta connexion.");
      return false;
    }
  }
  const current = state.userId === userId ? state : empty;
  return {
    ...current,
    activeGoal: current.goals.find((goal) => goal.active),
    loading,
    initialized: initializedFor === userId,
    error,
    refresh,
    loadMore: () => {
      void read(current.cursor);
    },
    updatePreferences: (p: Partial<State["preferences"]>) => save(p),
    editGoal: ({ id, version }: GoalRecord, goal: string, criterion: string) =>
      save({ action: "editGoal", goalId: id, version, goal, criterion }),
    missed: ({ id, version }: GoalRecord) =>
      save({ action: "missed", goalId: id, version }),
    edit: (date: string, version: number, changes: Changes) =>
      save({ date, version, changes }),
  };
}
