"use client";
import { useEffect } from "react";
import { announceSignout } from "@/lib/student-session";
import { guestKey, guestLifetime } from "@/lib/guest";

// Clear stale data on any page, including a return to the public site before sign-in.
export function GuestExpiry() {
  useEffect(() => {
    let timer: number | undefined;
    function clean() {
      clearTimeout(timer);
      try {
        const raw = localStorage.getItem(guestKey);
        if (!raw) return;
        const left = JSON.parse(raw).expires - Date.now();
        if (left > 0 && left <= guestLifetime)
          timer = window.setTimeout(clean, left);
        else localStorage.removeItem(guestKey);
      } catch {
        /* Private browsing may prohibit persistent storage. */
      }
    }
    // Also cover a sign-out from the public shell or the admin area.
    function signingOut(event: SubmitEvent) {
      if (
        event.target instanceof HTMLFormElement &&
        event.target.getAttribute("action") === "/auth/logout"
      )
        announceSignout();
    }
    clean();
    document.addEventListener("submit", signingOut, true);
    window.addEventListener("storage", clean);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("storage", clean);
      document.removeEventListener("submit", signingOut, true);
    };
  }, []);
  return null;
}
