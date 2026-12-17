type Signal = {
  component: string;
  ok: boolean | null;
  checked_at: string | Date;
};

// Provider probes run hourly, the local worker and storage checks every minute.
// A missing or stale probe must not consume one of the three writing attempts.
export function generationReady(health: Signal[], now: Date) {
  return [
    "worker",
    "kit",
    "cache",
    "storage",
    "budget",
    "voice",
    "astra",
  ].every((component) => {
    const row = health.find((h) => h.component === component);
    if (!row?.ok) return false;
    const age = now.getTime() - new Date(row.checked_at).getTime();
    return (
      age >= 0 &&
      age <= (component === "voice" || component === "astra" ? 3900000 : 180000)
    );
  });
}
