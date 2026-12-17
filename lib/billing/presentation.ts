import { catalogue, isOffer } from "./catalogue";

export function euro(cents: number) {
  return (
    Math.floor(cents / 100) + "," + String(cents % 100).padStart(2, "0") + " €"
  );
}

export function rhythm(months: number) {
  return months === 1 ? "chaque mois" : "tous les " + months + " mois";
}

export function offerName(code: unknown) {
  return isOffer(code)
    ? "Premium " + catalogue[code].months + " mois"
    : "Mon Mono Premium";
}

export function parisTime(iso: string) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Paris",
  });
}
