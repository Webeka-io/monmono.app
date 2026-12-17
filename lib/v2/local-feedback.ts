// Recognition only for small, reviewed formulations. Never infer practical mastery.
export function feedback(id: string, text: string) {
  const s = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (
    id === "ve-02" &&
    /^(pour |c est pour )?(pas qu (il|elle)|pas que ca|que ca ne|qu (il|elle) ne|que le produit ne) gele( pas)?$/.test(
      s,
    )
  )
    return "Oui, la formule hiver protège le liquide contre le gel.";
  if (
    id === "ve-02" &&
    /^(pour )?(eviter|empecher) (le gel|que ca gele|que le produit gele)$/.test(
      s,
    )
  )
    return "Oui, tu as identifié le risque de gel.";
  if (id === "man-creneau-3" && /^(je regarde|je controle|je verifie)$/.test(s))
    return "Tu observes. Et que décides-tu pour le mouvement de la voiture ?";
  if (
    id === "man-creneau-3" &&
    /^(je m arrete|je stoppe|je reste a l arret) (pour (laisser passer|attendre)|car je vois) (le|un) (velo|cycliste)$/.test(
      s,
    )
  )
    return "Oui, tu suspends la manœuvre pour laisser passer le vélo.";
  return null;
}
