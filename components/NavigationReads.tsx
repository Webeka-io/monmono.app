"use client";
import { createContext, useContext, useEffect, useState } from "react";
import {
  canPrefetch,
  type Connection,
  navigationReads,
} from "@/lib/navigation-reads";

export const NavigationReads = createContext<ReturnType<
  typeof navigationReads
> | null>(null);
export const useNavigationReads = () => useContext(NavigationReads);

// Let Next warm the two page bundles, not the many intent/date variants.
// Slow connections and data saver still navigate normally on activation.
export function useWarmLinks() {
  const [active, setActive] = useState(false);
  useEffect(() => {
    const { connection } = navigator as Navigator & {
      connection?: Connection & EventTarget;
    };
    const update = () =>
      setActive(
        !document.hidden && navigator.onLine && canPrefetch(connection),
      );
    const timer = window.setTimeout(update, 150);
    document.addEventListener("visibilitychange", update);
    connection?.addEventListener?.("change", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      connection?.removeEventListener?.("change", update);
    };
  }, []);
  return active;
}
