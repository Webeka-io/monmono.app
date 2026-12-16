"use client";
import { useEffect } from "react";
import { useChoice } from "@/lib/marketing/consent";
import { visit, suspend, revoke } from "@/lib/marketing/meta-pixel";

export function MetaPixel({ path }: { path: "/" | "/premium" }) {
  const choice = useChoice();
  useEffect(() => {
    if (location.origin !== "https://www.monmono.app") return;
    // Browsing an excluded page must destroy the entire SDK document, not
    // just unmount the React component. Keep native fragment navigation.
    const cross = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (!(link instanceof HTMLAnchorElement) || link.target || link.download)
        return;
      const to = new URL(link.href);
      if (
        to.origin !== location.origin ||
        (to.pathname === location.pathname && to.search === location.search)
      )
        return;
      event.stopPropagation();
      event.preventDefault();
      location.assign(to.href);
    };
    const view = () => {
      if (choice === "accepted") visit(path);
    };
    window.addEventListener("mm-stop-ads", revoke);
    window.addEventListener("pagehide", suspend);
    document.addEventListener("click", cross, true);
    document.addEventListener("visibilitychange", view);
    const timer = window.setTimeout(view, 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("mm-stop-ads", revoke);
      window.removeEventListener("pagehide", suspend);
      document.removeEventListener("click", cross, true);
      document.removeEventListener("visibilitychange", view);
    };
  }, [choice, path]);
  return null;
}
