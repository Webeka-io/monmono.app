"use client";

import { useCallback, useEffect, useRef } from "react";
import { useReportWebVitals } from "next/web-vitals";
import { canTrack, useChoice } from "@/lib/marketing/consent";
import { publicPath, safeSource } from "@/lib/marketing/policy";
import { metricRoute, performanceBatcher } from "@/lib/performance-metrics";

// Correspond aux marqueurs du banc de mesure. Le lien du compte sans bilan
// n'apparaît qu'après la réponse du journal. Un état de chargement ne suffit pas.
const controls = {
  "/app": 'main a.primary[href^="/app/paco?intent="]',
  "/app/paco": 'main textarea[aria-label="Message"]:enabled:not([readonly])',
  "/app/progression":
    'main details[id^="bilan-"][open] dl dd, main details[id^="bilan-"][open] dl + p, main [aria-labelledby="bilans"] a.primary',
};

function navigation(report: (path: string, ms: number) => void) {
  let clear = () => {};
  const click = (event: MouseEvent) => {
    if (
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.altKey ||
      event.shiftKey
    )
      return;
    if (!(event.target instanceof Element)) return;
    const link = event.target.closest("a[href]");
    if (!(link instanceof HTMLAnchorElement)) return;
    clear();
    const path = metricRoute(link.pathname);
    if (
      !path ||
      path === "/" ||
      path === location.pathname ||
      link.target ||
      link.download ||
      link.origin !== location.origin
    )
      return;

    const start = event.timeStamp;
    let frame = 0;
    const ready = () => {
      if (
        location.pathname !== path ||
        document.hidden ||
        document.querySelector("main [role=alert]")
      )
        return false;
      const el = document.querySelector(controls[path]);
      if (
        !el ||
        !el.getClientRects().length ||
        el.checkVisibility?.({ visibilityProperty: true }) === false
      )
        return false;
      if (path === "/app/paco" && !document.querySelector('main [role="log"]'))
        return false;
      const rect = el.getBoundingClientRect();
      return rect.top < innerHeight && rect.bottom > 0;
    };
    // Observer uniquement pendant une transition. Attendre une peinture de la
    // commande utilisable avant de mesurer, sans scruter chaque image.
    const check = () => {
      if (frame || !ready()) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (!ready()) return;
          clear();
          report(path, performance.now() - start);
        });
      });
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["disabled", "readonly", "open", "hidden"],
    });
    const timer = window.setTimeout(() => clear(), 30000);
    clear = () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  };
  const cancel = () => clear();
  document.addEventListener("click", click, true);
  document.addEventListener("visibilitychange", cancel);
  window.addEventListener("popstate", cancel);
  return () => {
    clear();
    document.removeEventListener("click", click, true);
    document.removeEventListener("visibilitychange", cancel);
    window.removeEventListener("popstate", cancel);
  };
}

function Observer({ student }: { student: boolean }) {
  const record = useRef<((name: string, value: number) => void) | null>(null);
  const vitals = useCallback<Parameters<typeof useReportWebVitals>[0]>(
    (metric) => {
      if (metric.navigationType !== "soft-navigation")
        record.current?.(metric.name, metric.value);
    },
    [],
  );
  useEffect(() => {
    let active = true;
    const allowed = () =>
      active &&
      (student
        ? location.pathname === "/app" || location.pathname.startsWith("/app/")
        : publicPath(location.href) === "/" &&
          safeSource(document.referrer) &&
          canTrack());
    const batch = performanceBatcher(
      process.env.NEXT_PUBLIC_MM_PERFORMANCE_VERSION,
      matchMedia("(max-width: 800px)").matches,
      allowed,
      // Aucun transport réseau. Un consommateur local peut examiner les classes.
      (detail) =>
        window.dispatchEvent(new CustomEvent("mm:performance", { detail })),
    );
    const entry = performance.getEntriesByType("navigation")[0];
    const initial = entry && metricRoute(new URL(entry.name).pathname);
    const seen = new Set<string>();
    record.current = (name, value) => {
      // Seul le document initial reçoit les Web Vitals. Les changements
      // d’onglet élève ont leur propre mesure, distincte de l’INP.
      if (!initial || (initial !== "/") !== student || seen.has(name)) return;
      seen.add(name);
      batch.add(initial, name, value);
    };
    const stop = student
      ? navigation((path, ms) => batch.add(path, "navigation", ms))
      : undefined;
    const flush = () => {
      // CLS et INP sont généralement finalisés au passage en arrière-plan.
      if (document.hidden) queueMicrotask(batch.flush);
    };
    document.addEventListener("visibilitychange", flush);
    window.addEventListener("pagehide", batch.flush);
    return () => {
      // Les observateurs installés par Next peuvent rappeler après démontage.
      active = false;
      record.current = null;
      stop?.();
      document.removeEventListener("visibilitychange", flush);
      window.removeEventListener("pagehide", batch.flush);
    };
  }, [student]);
  useReportWebVitals(vitals);
  return null;
}

function PublicObserver() {
  const choice = useChoice();
  return choice === "accepted" ? <Observer student={false} /> : null;
}

export default function PerformanceMetrics({ student }: { student: boolean }) {
  return student ? <Observer student /> : <PublicObserver />;
}
