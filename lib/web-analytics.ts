import type { BeforeSendEvent } from "@vercel/analytics/next";

const publicPages = new Set([
  "/",
  "/videos-paco",
  "/premium",
  "/inscription",
  "/connexion",
  "/assistance",
  "/confidentialite",
  "/cgv",
  "/retractation",
]);

export function isPublicPage(path: string) {
  return publicPages.has(path);
}

// Les liens de connexion peuvent contenir une destination ou un code à usage unique.
export function pageView(event: BeforeSendEvent): BeforeSendEvent | null {
  if (event.type !== "pageview") return null;
  const { origin, pathname } = new URL(event.url);
  if (
    !isPublicPage(pathname) &&
    pathname !== "/app" &&
    !pathname.startsWith("/app/")
  )
    return null;
  return { type: "pageview", url: origin + pathname };
}
