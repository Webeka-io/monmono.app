/** Offline editorial tooling. Never import from the student application. */
import { exercises } from "../catalog";
import { audit, oralComplet } from "../v2/catalogue";
import { catalogue } from "./catalogue";
import {
  coverageExercise,
  coverageLevel,
  coverageTargets,
  type CoverageKind,
} from "./coverage";

export function coverageInventory(date = new Date()) {
  const items = [
    ...exercises.map((x) => ({
      kind: "exercise" as const,
      id: x.id,
      title: x.title,
      status: x.status,
      focus: x.question,
      gesture: "",
      family: x.type,
    })),
    ...audit(date).map(({ kind, id, title, status, data }) => {
      const row = data as {
        objectif?: string;
        verification?: string;
        question?: string;
        id: string;
      };
      return {
        kind,
        id,
        title,
        status,
        focus: row.objectif ?? row.question ?? title,
        gesture: kind === "vehicule" ? (row.verification ?? "") : "",
        family: kind === "situation" ? row.id : kind,
      };
    }),
  ];
  return items.map(({ kind, id, title, status, focus, gesture, family }) => {
    const level = coverageLevel(kind, id);
    const targets = coverageTargets(kind, id);
    const gestureTargets = gesture
      ? coverageTargets("vehicule", "geste-" + id)
      : [];
    const embedded = coverageExercise(kind, id);
    const series =
      kind === "serie" ? oralComplet.series.find((s) => s.numero === id) : null;
    const target = series
      ? "Associer les deux fiches " +
        series.vehiculeId +
        " et " +
        series.secoursId +
        ". Conserver les trois temps de la série."
      : kind === "vehicule"
        ? "Montrer le contrôle à l’arrêt sur un modèle identifié. " +
          gesture +
          " Expliquer le risque. " +
          focus
        : kind === "secours"
          ? "Préparer une séquence validée par un formateur en premiers secours. " +
            focus
          : kind === "manoeuvre"
            ? "Filmer avec un moniteur, vue extérieure et vue du conducteur. " +
              title +
              " — " +
              focus
            : kind === "repere"
              ? "Illustrer la règle de l’épreuve, avec source et date vérifiées. " +
                focus
              : kind === "situation"
                ? "Mettre en scène la situation « " + title + " ». " + focus
                : "Illustrer la fiche « " + title + " ». " + focus;
    const action =
      level === "embedded"
        ? "Conserver le défi public"
        : series
          ? "Assembler les fiches liées"
          : level === "direct"
            ? "Vérifier l’épisode avant publication"
            : level === "related"
              ? "Produire une séquence dédiée en complément"
              : "Créer la séquence dédiée";
    return {
      kind: kind as CoverageKind,
      id,
      family,
      title,
      status,
      level,
      targets,
      gestureTargets,
      embedded,
      target,
      action,
      memo: kind + "--" + id + ".mp4",
    };
  });
}

export function inventoryCsv(date = new Date()) {
  const descriptions = {
    embedded: "Défi public intégré",
    direct: "Sujet direct",
    related: "Complément thématique",
    missing: "Sans épisode adapté",
  };
  function formatIds(ids: readonly string[]) {
    return ids
      .map((id) => {
        const brief = catalogue.find((x) => x.id === id);
        if (!brief) throw Error("Épisode inconnu " + id);
        const gearbox =
          brief.gearbox === "all"
            ? ""
            : brief.gearbox === "auto"
              ? " (automatique)"
              : " (manuelle)";
        return id + " — " + brief.title + gearbox;
      })
      .join(" | ");
  }
  const lines = [
    [
      "Date UTC",
      "Type",
      "ID",
      "Famille ou objectif",
      "Fiche ou activité",
      "Statut du contenu",
      "Correspondance",
      "Défi public",
      "Épisodes candidats, publication à vérifier",
      "Épisodes liés au geste",
      "Action éditoriale",
      "Cible pédagogique",
      "Nom prévu du mémo privé, non publiable",
    ],
    ...coverageInventory(date).map((row) => [
      date.toISOString().slice(0, 10),
      row.kind,
      row.id,
      row.family,
      row.title,
      row.status,
      descriptions[row.level],
      row.embedded ?? "",
      formatIds(row.targets),
      formatIds(row.gestureTargets),
      row.action,
      row.target,
      row.memo,
    ]),
  ];
  const quote = (s: string) =>
    '"' +
    s
      .replace(/^[\s]*[=+@-]/, "'$&")
      .replaceAll('"', '""')
      .replace(/[\r\n]+/g, " ") +
    '"';
  return (
    "\ufeff" +
    lines.map((cols) => cols.map(quote).join(";")).join("\r\n") +
    "\r\n"
  );
}
