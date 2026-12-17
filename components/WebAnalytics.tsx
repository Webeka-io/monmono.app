"use client";

import { lazy, Suspense } from "react";
import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import { isPublicPage, pageView } from "@/lib/web-analytics";

const Metrics =
  process.env.NEXT_PUBLIC_MM_PERFORMANCE === "true"
    ? lazy(() => import("./PerformanceMetrics"))
    : null;

export function PublicAnalytics() {
  const path = usePathname();
  return isPublicPage(path) ? (
    <>
      <Analytics beforeSend={pageView} />
      {Metrics && path === "/" && (
        <Suspense fallback={null}>
          <Metrics student={false} />
        </Suspense>
      )}
    </>
  ) : null;
}

// StudentProvider monte cet arbre uniquement en production avec le consentement
// du profil et le réglage de mesure du pilote actifs.
export function StudentAnalytics() {
  return (
    <>
      <Analytics beforeSend={pageView} />
      {Metrics && (
        <Suspense fallback={null}>
          <Metrics student />
        </Suspense>
      )}
    </>
  );
}
