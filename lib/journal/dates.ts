import { z } from "zod";
import { today } from "../model";

const months =
  "janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(
    " ",
  );
const calendar = new RegExp(
  "\\b(\\d{4})-(\\d{2})-(\\d{2})\\b|\\b(\\d{1,2})(?:/(\\d{1,2})|(?:er)? (" +
    months.join("|") +
    "))(?:[ /](\\d{4}))?\\b",
  "g",
);
const relative =
  /\b(avant[- ]hier|hier|aujourd'hui|aujourdhui|ce matin|cet apres[- ]midi|ce soir|a l'instant|je viens de|je sors de)\b/g;
const vague =
  /\b(demain|la semaine|le mois|derniere fois|l'autre (?:jour|fois)|un jour|il y a|jadis|autrefois|la derniere lecon)\b/;
const weekday = /\b(?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)\b/;

export function localDay(at: string) {
  return today(new Date(at));
}

function previous(day: string, count: number) {
  // Subtract on a civil calendar. An elapsed Paris day can be 23 or 25 hours.
  const date = new Date(day + "T12:00Z");
  date.setUTCDate(date.getUTCDate() - count);
  return date.toISOString().slice(0, 10);
}

/** null = no date mentioned. "?" = unsafe to inherit a preceding date. */
export function practiceDate(words: string, day: string) {
  const dates = new Set<string>();
  for (const match of words.matchAll(calendar)) {
    const [, year, month, date, d, m, monthName, y] = match;
    const iso = year
      ? [year, month, date].join("-")
      : [
          y || day.slice(0, 4),
          (m || String(months.indexOf(monthName) + 1)).padStart(2, "0"),
          d.padStart(2, "0"),
        ].join("-");
    if (!z.iso.date().safeParse(iso).success || iso > day) return "?";
    dates.add(iso);
  }
  for (const [label] of words.matchAll(relative)) {
    dates.add(
      label.startsWith("avant")
        ? previous(day, 2)
        : label === "hier"
          ? previous(day, 1)
          : day,
    );
  }
  if (
    dates.size > 1 ||
    vague.test(words) ||
    (!dates.size && (weekday.test(words) || /\d+[/-]\d+/.test(words)))
  )
    return "?";
  return [...dates][0] ?? null;
}
