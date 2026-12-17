import { skills, type Skill } from "@/lib/catalog";
import { formats, type VideoCard } from "@/lib/videos";

export const groups = {
  C1: "Maîtriser le véhicule",
  C2: "Circuler sur la route",
  C3: "Partager la route",
  C4: "Conduire en autonomie",
  EX: "Examen",
};
export const progress = {
  reprendre: "À reprendre",
  objectif: "Mes objectifs",
  vu: "Déjà vues",
  nouveau: "À découvrir",
};
const options = {
  theme: skills,
  format: formats,
  groupe: groups,
  suivi: progress,
};
export type Selection = {
  [K in keyof typeof options]?: keyof (typeof options)[K];
};
type Query = Pick<URLSearchParams, "getAll">;
// Carry only known navigation options into links, never opaque query parameters.
export function selection(query: Query): Selection {
  const result: Selection = {};
  for (const [key, allowed] of Object.entries(options)) {
    const values = query.getAll(key);
    if (values.length === 1 && Object.hasOwn(allowed, values[0]))
      Object.assign(result, { [key]: values[0] });
  }
  return result;
}
export function catalogueUrl(filters: Selection = {}, id?: string) {
  const params = new URLSearchParams();
  if (id) params.set("id", id);
  for (const [key, value] of Object.entries(filters))
    if (value) params.set(key, value);
  return "/app/videos" + (params.size ? "?" + params.toString() : "");
}
export function unfinished(v: VideoCard) {
  return !v.seen && (v.position > 0 || v.answered);
}
export function byTheme(videos: VideoCard[], filters: Selection) {
  const { theme, format, groupe, suivi } = filters;
  const buckets = new Map<Skill, VideoCard[]>();
  for (const v of videos) {
    if ((theme && theme !== v.skill) || (format && format !== v.format))
      continue;
    if (
      groupe &&
      groupe !== v.group &&
      !(groupe === "EX" && v.format === "examen")
    )
      continue;
    if (
      (suivi === "reprendre" && !unfinished(v)) ||
      (suivi === "objectif" && !v.saved) ||
      (suivi === "vu" && !v.seen) ||
      (suivi === "nouveau" && (v.seen || unfinished(v)))
    )
      continue;
    const group = buckets.get(v.skill) ?? [];
    group.push(v);
    buckets.set(v.skill, group);
  }
  return (Object.keys(skills) as Skill[]).flatMap((skill) => {
    const cards = buckets.get(skill);
    if (!cards) return [];
    if (suivi === "reprendre")
      cards.sort((a, b) =>
        (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""),
      );
    return [{ skill, cards }];
  });
}
