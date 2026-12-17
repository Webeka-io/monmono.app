"use client";

import { Analytics } from "@vercel/analytics/next";
import { usePathname } from "next/navigation";
import { isPublicPage, pageView } from "@/lib/web-analytics";

export function PublicAnalytics() {
  const path = usePathname();
  return isPublicPage(path) ? <Analytics beforeSend={pageView} /> : null;
}

export function StudentAnalytics() {
  return <Analytics beforeSend={pageView} />;
}
