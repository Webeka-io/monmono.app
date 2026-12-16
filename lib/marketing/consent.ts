"use client";
import { useSyncExternalStore } from "react";
import {
  decision,
  expires,
  revision,
  type Decision,
  type Proof,
} from "./policy";

const storage = "mm-ad-choice";
const path = "/api/marketing/consent";
type Choice = Proof["choice"] | "loading";
let state: Choice = "loading",
  proof: Proof | null = null,
  enabled = false,
  available = false;
let change = 0,
  timeout = 0;
const listeners = new Set<() => void>();
function signal() {
  for (const fn of listeners) fn();
}
function stored() {
  try {
    return decision(JSON.parse(localStorage.getItem(storage) ?? "null"));
  } catch {
    return null;
  }
}
function current() {
  const record = stored();
  return !!(
    record &&
    proof &&
    record.at === proof.at &&
    record.choice === proof.choice
  );
}
export function canTrack() {
  return (
    !priorPage &&
    enabled &&
    state === "accepted" &&
    current() &&
    navigator.onLine
  );
}
export function eraseAds() {
  for (const key of ["_fbp", "_fbc", "mm-ad-ok"]) {
    for (const domain of ["", location.hostname, "monmono.app"]) {
      for (const scope of [
        "/",
        "/premium",
        "/app",
        "/app/parametres",
        location.pathname,
      ]) {
        document.cookie =
          key +
          "=; Max-Age=0; Path=" +
          scope +
          (domain ? "; Domain=" + domain : "") +
          "; SameSite=Lax";
      }
    }
  }
}
function stop() {
  const running = state === "accepted";
  enabled = false;
  proof = null;
  window.clearTimeout(timeout);
  if (running) window.dispatchEvent(new Event("mm-stop-ads"));
  eraseAds();
}
function schedule() {
  window.clearTimeout(timeout);
  if (!proof) return;
  const left = expires(proof.at) - Date.now();
  if (left <= 0) {
    stop();
    state = "unknown";
    signal();
    return;
  }
  timeout = window.setTimeout(schedule, Math.min(left, 2147483647));
}
async function verify(choice?: Decision) {
  const serial = ++change;
  if (choice === "refused") {
    stop();
    state = "refused";
    try {
      localStorage.setItem(
        storage,
        JSON.stringify({
          choice,
          version: revision,
          at: Date.now(),
          pending: true,
        }),
      );
    } catch {}
    signal();
  }
  try {
    const response = await fetch(path, {
      method: choice ? "POST" : "GET",
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      ...(choice
        ? {
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ choice, version: revision }),
            keepalive: true,
          }
        : {}),
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    if (serial !== change) return false;
    available = result.available === true || result.enabled === true;
    const record = decision(result);
    if (choice) {
      if (!record || record.choice !== choice) throw Error();
      localStorage.setItem(storage, JSON.stringify(record));
    }
    const local = stored();
    if (local?.choice === "refused" || record?.choice === "refused") {
      if (state === "accepted") stop();
      state = "refused";
      proof = local?.choice === "refused" ? local : record;
      enabled = false;
    } else if (
      record &&
      local?.choice === "accepted" &&
      record.at === local.at &&
      available
    ) {
      state = "accepted";
      proof = record;
      enabled = result.enabled === true;
    } else {
      if (
        state === "accepted" ||
        local?.choice === "accepted" ||
        record?.choice === "accepted"
      )
        stop();
      state = "unknown";
      enabled = false;
      proof = null;
    }
    schedule();
    signal();
    return !choice || state === choice;
  } catch {
    if (serial === change) {
      if (state === "accepted" || stored()?.choice === "accepted") stop();
      state = stored()?.choice === "refused" ? "refused" : "unknown";
      signal();
    }
    return false;
  }
}
export async function remember(choice: Decision) {
  priorPage = false;
  const ok = await verify(choice);
  return !!ok;
}
let priorPage = false;
function synchronize(event: StorageEvent) {
  if (event.key && event.key !== storage) return;
  if (!current()) {
    ++change;
    if (stored()?.choice === "accepted") {
      // The other tab's acceptance does not authorize a retroactive view
      // of this document, nor should we delete the other tab's new cookies.
      priorPage = true;
      enabled = false;
      proof = null;
      state = "accepted";
      signal();
      return;
    }
    stop();
    state = stored()?.choice === "refused" ? "refused" : "unknown";
    signal();
  }
  if (event.newValue && !event.newValue.includes('"pending"')) void verify();
}
function refresh() {
  let pending = false;
  try {
    const item = JSON.parse(localStorage.getItem(storage) ?? "null");
    pending = item?.pending === true && decision(item)?.choice === "refused";
  } catch {}
  void verify(pending ? "refused" : undefined);
}
function subscribe(fn: () => void) {
  if (!listeners.size) {
    window.addEventListener("storage", synchronize);
    window.addEventListener("online", refresh);
    window.addEventListener("pageshow", restore);
    refresh();
  }
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
    if (!listeners.size) {
      window.removeEventListener("storage", synchronize);
      window.removeEventListener("online", refresh);
      window.removeEventListener("pageshow", restore);
    }
  };
}
function restore(event: PageTransitionEvent) {
  if (event.persisted) {
    priorPage = false;
    state = "loading";
    enabled = false;
    signal();
    refresh();
  }
}
export function useChoice(): Choice {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => "loading",
  );
}
export function useBanner() {
  return useSyncExternalStore(
    subscribe,
    () => available,
    () => false,
  );
}
export async function stillAuthorized() {
  if (!canTrack()) return false;
  const original = proof;
  try {
    const response = await fetch(path, {
      credentials: "same-origin",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(4000),
    });
    const data = response.ok ? await response.json() : null;
    const checked = decision(data);
    if (original !== proof) return false;
    if (
      data?.enabled === true &&
      checked?.choice === "accepted" &&
      checked.at === original?.at
    )
      return canTrack();
  } catch {
    /* Recheck failure keeps the SDK idle. */
  }
  if (original === proof) {
    stop();
    state = "unknown";
    signal();
  }
  return false;
}
export function authorizeSignals() {
  if (proof && canTrack())
    document.cookie =
      "mm-ad-ok=" +
      proof.at +
      (location.pathname === "/premium" ? ".premium" : ".home") +
      "; Path=/; Secure; SameSite=Lax; Expires=" +
      new Date(expires(proof.at)).toUTCString();
}
