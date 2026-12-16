import { z } from "zod";
import { StudioError } from "./db";
import type { MetricInput } from "./types";

const keys = [
  "views",
  "retention",
  "reactions",
  "shares",
  "comments",
  "clicks",
] as const;
const columns = ["platform", "external_id", "collected_at", ...keys];

// A narrow CSV format: quoted scalars are accepted, free text and formulas are not.
export function parseMetrics(csv: string): MetricInput[] {
  if (typeof csv !== "string" || new TextEncoder().encode(csv).length > 128000)
    throw new StudioError("CSV trop volumineux. Limite de 128 ko.");
  const [header, ...lines] = csv
    .replace(/^\uFEFF/, "")
    .trimEnd()
    .split(/\r?\n/);
  const separator = header.includes(";") ? ";" : ",";
  const fields = (line: string) =>
    line.split(separator).map((v) => v.trim().replace(/^"([^"]*)"$/, "$1"));
  if (
    fields(header).join("|") !== columns.join("|") ||
    fields(header).length !== columns.length
  )
    throw new StudioError("En-tête CSV attendu : " + columns.join(separator));
  if (!lines.length || lines.length > 500)
    throw new StudioError("Prévois entre 1 et 500 lignes de statistiques.");
  const seen = new Set<string>();
  return lines.map((row, index) => {
    const fail = (reason: string): never => {
      throw new StudioError("Ligne " + (index + 2) + " · " + reason);
    };
    const values = fields(row);
    if (values.length !== columns.length) fail("Nombre de colonnes incorrect.");
    const [name, external_id, ts, ...data] = values;
    const platform = z
      .enum(["instagram", "facebook", "youtube", "tiktok"])
      .safeParse(name);
    if (!platform.success) return fail("Plateforme inconnue.");
    const format =
      name === "youtube"
        ? /^[A-Za-z0-9_-]{11}$/
        : name === "tiktok"
          ? /^[a-zA-Z0-9_-]{1,128}$/
          : /^[1-9]\d{0,29}$/;
    if (!format.test(external_id)) fail("Identifiant de publication invalide.");
    if (
      !z.iso.datetime({ offset: true }).safeParse(ts).success ||
      !Number.isFinite(Date.parse(ts)) ||
      Date.parse(ts) > Date.now() + 60_000
    )
      fail("Date de collecte ISO avec fuseau requise, sans date future.");
    const collected_at = new Date(ts).toISOString();
    const id = [name, external_id, collected_at].join("/");
    if (seen.has(id)) fail("Publication déjà saisie pour cet instant.");
    seen.add(id);
    const metric: MetricInput = {
      platform: platform.data,
      external_id,
      collected_at,
      views: null,
      retention: null,
      reactions: null,
      shares: null,
      comments: null,
      clicks: null,
    };
    if (!data.some(Boolean)) fail("Renseigne au moins une mesure.");
    keys.forEach((key, i) => {
      if (data[i] === "") return;
      if (key === "retention") {
        const value = data[i].replace(",", ".");
        if (!/^\d{1,3}(?:\.\d{1,4})?$/.test(value) || Number(value) > 100)
          fail("Rétention attendue entre 0 et 100 %.");
        metric.retention = Number(value);
      } else {
        if (
          !/^\d{1,16}$/.test(data[i]) ||
          !Number.isSafeInteger(Number(data[i]))
        )
          fail("Chaque compteur doit être un entier positif ou nul.");
        metric[key] = Number(data[i]);
      }
    });
    return metric;
  });
}
