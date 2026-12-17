type Endpoint = "/api/chat" | "/api/quotas" | "/api/journal?";
export type Connection = {
  saveData?: boolean;
  effectiveType?: string;
  downlink?: number;
};

export function canPrefetch(connection?: Connection) {
  return (
    !connection?.saveData &&
    !["slow-2g", "2g", "3g"].includes(connection?.effectiveType ?? "") &&
    !(connection?.downlink && connection.downlink < 2)
  );
}

// Private reads start only on an actual client navigation, never on intent.
// One queue per mounted StudentProvider. No shared or persistent data cache.
export function navigationReads(student: string) {
  const reads = new Map<Endpoint, Promise<Response | undefined>>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  function clear() {
    clearTimeout(timer);
    reads.clear();
  }
  return {
    clear,
    navigate(path: string) {
      clear();
      const start = (url: Endpoint) =>
        reads.set(
          url,
          fetch(url, {
            headers: { "x-student": student },
            cache: "no-store",
            redirect: "error",
            signal: AbortSignal.timeout(8000),
          }).catch(() => undefined),
        );
      if (path === "/app/paco") {
        start("/api/chat");
        start("/api/quotas");
      }
      if (
        path === "/app" ||
        path === "/app/progression" ||
        path === "/app/paco"
      )
        start("/api/journal?");
      // A cancelled or superseded navigation must not seed a later visit.
      timer = setTimeout(clear, 8000);
    },
    take(url: Endpoint, userId: string) {
      if (student !== userId) return;
      const response = reads.get(url);
      reads.delete(url);
      return response;
    },
  };
}
