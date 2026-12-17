// Ne retenir que les routes réellement mesurées. Les paramètres et fragments
// ne sont jamais des dimensions, y compris les intentions et dates de bilan.
export function metricRoute(pathname: string) {
  switch (pathname) {
    case "/":
    case "/app":
    case "/app/paco":
    case "/app/progression":
      return pathname;
    default:
      return null;
  }
}

const names = new Set(["FCP", "TTFB", "LCP", "CLS", "INP", "navigation"]);
type Bin = {
  route: NonNullable<ReturnType<typeof metricRoute>>;
  name: string;
  value: number;
  count: number;
};

export type PerformanceBatch = {
  version: string;
  device: "mobile" | "desktop";
  bins: Bin[];
};

// Histogramme en mémoire. L’adaptateur ne connaît ni le compte ni le contenu
// de la page. Pour un p75, cumuler les effectifs par valeur dans chaque groupe.
export function performanceBatcher(
  version: string | undefined,
  mobile: boolean,
  allowed: () => boolean,
  emit: (batch: PerformanceBatch) => void,
) {
  const bins = new Map<string, Bin>();
  const valid = version && /^[a-f0-9]{7,12}$/.test(version);
  return {
    add(pathname: string, name: string, measurement: number) {
      if (!valid || !allowed()) return bins.clear();
      const route = metricRoute(pathname);
      if (
        !route ||
        !names.has(name) ||
        !Number.isFinite(measurement) ||
        measurement < 0
      )
        return;
      const value =
        name === "CLS"
          ? Math.round(measurement * 1000) / 1000
          : Math.round(measurement);
      const key = [route, name, value].join(":");
      const bin = bins.get(key);
      if (bin) bin.count++;
      else bins.set(key, { route, name, value, count: 1 });
    },
    flush() {
      if (valid && bins.size && allowed()) {
        emit({
          version,
          device: mobile ? "mobile" : "desktop",
          bins: [...bins.values()],
        });
      }
      bins.clear();
    },
  };
}
