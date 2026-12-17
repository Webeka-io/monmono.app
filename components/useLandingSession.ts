"use client";
import { useState, useEffect } from "react";

// `undefined` keeps the server-checked /app destination on a slow network,
// including before hydration. Never infer a session from a browser cookie.
export function useLandingSession() {
  const [connected, setConnected] = useState<boolean>();
  useEffect(() => {
    let current: AbortController | undefined;
    function refresh() {
      current?.abort();
      current = new AbortController();
      const { signal } = current;
      fetch("/api/session", { signal, cache: "no-store", redirect: "error" })
        .then(async (response) => {
          if (!response.ok) return;
          const { connected } = await response.json();
          if (!signal.aborted && typeof connected === "boolean")
            setConnected(connected);
        })
        .catch(() => {
          // The direct /app link can still verify the session.
        });
    }
    function resume() {
      setConnected(undefined);
      if (!document.hidden) refresh();
      else current?.abort();
    }
    refresh();
    document.addEventListener("visibilitychange", resume);
    window.addEventListener("online", refresh);
    return () => {
      current?.abort();
      document.removeEventListener("visibilitychange", resume);
      window.removeEventListener("online", refresh);
    };
  }, []);
  return connected;
}
