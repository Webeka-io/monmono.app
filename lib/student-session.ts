// Notify other windows before a logout or deletion leaves this document.
// No account ID, cookie or private data is ever stored or broadcast here.
const name = "monmono-session-change";
let sender: string | undefined;
export function announceSignout() {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(name);
    sender ??= crypto.randomUUID();
    channel.postMessage(sender);
    channel.close();
  } else {
    try {
      localStorage.setItem(name, "lock");
      localStorage.removeItem(name);
    } catch {
      /* The next authenticated read still verifies the account. */
    }
  }
}

export function listenForSignout(lock: () => void) {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel(name);
    channel.onmessage = (event) => {
      if (event.data !== sender) lock();
    };
    return () => channel.close();
  }
  const receive = (event: StorageEvent) => {
    if (event.key === name && event.newValue) lock();
  };
  window.addEventListener("storage", receive);
  return () => window.removeEventListener("storage", receive);
}

export const expiredEvent = "monmono-session-expired";
export function checkSession(response: Response) {
  if (response.status === 401 || response.status === 403)
    window.dispatchEvent(new Event(expiredEvent));
}
