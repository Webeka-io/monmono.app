import type { Practice } from "./store";

export type ReviewItem = { title: string; href: string };
type Entry = ReviewItem & {
  itemId: string;
  kind: "programme" | "oral";
  due: string | null;
  level: number;
  lastError: string | null;
  corrected: boolean;
};

// Une notion peut revenir dans plusieurs séries et garder son rappel après
// correction. Une réponse aidée n’efface jamais l’erreur d’origine.
export function reviewQueue(
  { reminders, attempts }: Pick<Practice, "reminders" | "attempts">,
  visible: Map<string, ReviewItem>,
  enabled: boolean,
) {
  const pending = new Map(reminders.map((r) => [r.itemId, r]));
  const lastError = new Map<string, string>();
  const corrected = new Set<string>();
  for (const a of [...attempts].sort((a, b) =>
    a.createdAt.localeCompare(b.createdAt),
  )) {
    if (a.kind !== "programme" && a.kind !== "oral") continue;
    if (a.correct === false) {
      lastError.set(a.itemId, a.createdAt);
      corrected.delete(a.itemId);
    } else if (a.correct && !a.assisted) corrected.add(a.itemId);
  }
  const queue: Entry[] = [];
  for (const itemId of new Set([...lastError.keys(), ...pending.keys()])) {
    const item = visible.get(itemId);
    const reminder = pending.get(itemId);
    if (!item || (!reminder && corrected.has(itemId))) continue;
    queue.push({
      ...item,
      itemId,
      kind:
        reminder?.kind === "programme" || itemId.startsWith("mm-")
          ? "programme"
          : "oral",
      due: enabled && reminder ? reminder.due : null,
      level: reminder?.level ?? 0,
      lastError: lastError.get(itemId) ?? null,
      corrected: corrected.has(itemId),
    });
  }
  return queue.sort(
    (a, b) =>
      (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
      (b.lastError ?? "").localeCompare(a.lastError ?? ""),
  );
}
