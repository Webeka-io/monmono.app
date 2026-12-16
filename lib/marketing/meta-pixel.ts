import {
  stillAuthorized,
  authorizeSignals,
  canTrack,
  eraseAds,
} from "./consent";
import { pixelId, publicPath, realClick, safeSource } from "./policy";
type Queue = ((...args: unknown[]) => void) & {
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  loaded: boolean;
  version: string;
  push: Queue;
};
type PixelWindow = Window & { fbq?: Queue; _fbq?: Queue };
let own: Queue | undefined, script: HTMLScriptElement | undefined;
let loaded = false,
  initialized = false,
  failed = false,
  revision = 0,
  shown: string | undefined;
let click: string | null = null;
let revokedDocument = false;
function authorized(path: string) {
  return (
    canTrack() &&
    publicPath(location.href) === path &&
    safeSource(document.referrer) &&
    !document.hidden
  );
}
async function emit(path: string, epoch: number) {
  if (!(await stillAuthorized())) return;
  if (
    !authorized(path) ||
    epoch !== revision ||
    shown === path ||
    !own?.callMethod ||
    !loaded
  )
    return;
  try {
    if (!initialized) {
      if (click) {
        document.cookie =
          "_fbc=fb.1." +
          Date.now() +
          "." +
          click +
          "; Max-Age=7776000; Secure; Path=/; SameSite=Lax";
        click = null;
      }
      own("set", "autoConfig", false, pixelId);
      own("init", pixelId);
      initialized = true;
    }
    if (!authorized(path)) return;
    shown = path;
    own("track", "PageView");
    authorizeSignals();
  } catch {
    failed = true;
  }
}
export function visit(path: string) {
  if (revokedDocument && authorized(path)) {
    // An explicit new choice starts a fresh, clean SDK document. Do not
    // interrupt a video or a challenge in progress.
    if (!document.querySelector("dialog[open]")) location.reload();
    return;
  }
  if (failed || shown === path || !canTrack() || !safeSource(document.referrer))
    return;
  const url = new URL(location.href);
  if (url.origin !== "https://www.monmono.app" || url.pathname !== path) return;
  // Never initialize a pixel in a document that hosted a private route
  // or a Stripe return before an App Router transition to the offer.
  const entry = performance.getEntriesByType("navigation")[0];
  if (!entry || !URL.canParse(entry.name)) return;
  const initial = new URL(entry.name);
  if (
    initial.origin !== url.origin ||
    initial.pathname !== path ||
    (!publicPath(initial.href) && !realClick(initial))
  )
    return;
  const received = realClick(url);
  if (received && received !== realClick(initial)) return;
  if (received) {
    click = received;
    history.replaceState(history.state, "", path);
  }
  if (!authorized(path)) return;
  const epoch = revision;
  if (loaded) {
    void emit(path, epoch);
    return;
  }
  const w = window as PixelWindow;
  if (script || w.fbq || w._fbq) return;
  // No queued event before load. Recheck the consent, actual route and
  // navigation immediately before sending, including a late script response.
  const fbq: Queue = Object.assign(
    function (...args: unknown[]) {
      if (fbq.callMethod) fbq.callMethod(...args);
      else fbq.queue.push(args);
    },
    {
      queue: [] as unknown[][],
      loaded: true,
      version: "2.0",
      push: undefined as unknown as Queue,
    },
  );
  fbq.push = fbq;
  w.fbq = w._fbq = own = fbq;
  const sdk = document.createElement("script");
  script = sdk;
  sdk.async = true;
  sdk.referrerPolicy = "no-referrer";
  sdk.src = "https://connect.facebook.net/en_US/fbevents.js";
  sdk.onload = () => {
    loaded = true;
    void emit(path, epoch);
  };
  sdk.onerror = () => {
    failed = true;
  };
  document.head.appendChild(sdk);
}
export function suspend() {
  revision++;
  shown = undefined;
  click = null;
}
export function revoke() {
  suspend();
  const w = window as PixelWindow;
  if (own) {
    own.queue.length = 0;
    try {
      if (own.callMethod) own("consent", "revoke");
    } catch {}
    if (w.fbq === own) delete w.fbq;
    if (w._fbq === own) delete w._fbq;
  }
  if (script) {
    script.onload = script.onerror = null;
    script.remove();
  }
  const reload = !!script;
  own = undefined;
  script = undefined;
  initialized = loaded = false;
  eraseAds();
  if (reload) {
    revokedDocument = true;
    // Never reload a form, a challenge, or a playing video on withdrawal.
    // The next full document remains isolated even if the SDK had executed.
    failed = true;
  }
}
