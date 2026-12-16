export type InstallIntent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
declare global {
  interface Window {
    monMonoPrompt?: InstallIntent;
    monMonoInstalled?: boolean;
    monMonoWorker?: Promise<ServiceWorkerRegistration | null>;
  }
}

export function standalone() {
  return (
    !!window.monMonoInstalled ||
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}
export function appleDevice() {
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}
export function embedded() {
  return /FBAN|FBAV|Instagram|TikTok|; wv\)/i.test(navigator.userAgent);
}

export function forgetPush() {
  try {
    sessionStorage.removeItem("monmono-import-offer");
  } catch {}
  try {
    const controller = navigator.serviceWorker?.controller;
    if (controller) controller.postMessage("paco-logout");
    else
      void window.monMonoWorker
        ?.then((reg) => reg?.active?.postMessage("paco-logout"))
        .catch(() => {});
  } catch {
    // Un navigateur sans accès au worker doit pouvoir se déconnecter.
  }
}

async function register() {
  const service = navigator.serviceWorker;
  if (!service?.register) return null;
  await service.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return service.ready;
}

export function initializeApp() {
  const target = document.documentElement.dataset.appOrigin;
  if (
    !window.isSecureContext ||
    (target && location.origin !== target.replace(/\/$/, ""))
  )
    return;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    window.monMonoPrompt = event as InstallIntent;
  });
  window.addEventListener("appinstalled", () => {
    window.monMonoInstalled = true;
    delete window.monMonoPrompt;
  });
  window.monMonoWorker ??= register().catch(() => null);
  document.addEventListener(
    "submit",
    (event) => {
      if (
        event.target instanceof HTMLFormElement &&
        event.target.action === location.origin + "/auth/logout"
      )
        forgetPush();
    },
    true,
  );
}

export function deviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
  } catch {
    return "Europe/Paris";
  }
}

export function subscriptionKey(key: string) {
  return Uint8Array.from(
    atob(
      key
        .replace(/-/g, "+")
        .replace(/_/g, "/")
        .padEnd(Math.ceil(key.length / 4) * 4, "="),
    ),
    (c) => c.charCodeAt(0),
  );
}
export function compatible(sub: PushSubscription, publicKey: string) {
  if (sub.expirationTime && sub.expirationTime <= Date.now()) return false;
  const actual = sub.options.applicationServerKey;
  if (!actual) return false;
  const expected = subscriptionKey(publicKey);
  return (
    actual.byteLength === expected.length &&
    new Uint8Array(actual).every((v, i) => v === expected[i])
  );
}
