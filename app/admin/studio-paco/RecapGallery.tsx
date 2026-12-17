"use client";
import { useState } from "react";
import { RecapPlayer } from "@/components/Recap";
export type PreviewCard = {
  file: string;
  title: string;
  theme: string;
  durationMs: number;
  captions: { label: string; text: string }[];
};
export function RecapGallery({ items }: { items: PreviewCard[] }) {
  const [theme, filter] = useState("");
  const [file, choose] = useState("");
  const [query, search] = useState("");
  const themes = [...new Set(items.map((x) => x.theme))].sort((a, b) =>
    a.localeCompare(b, "fr"),
  );
  const normalize = (text: string) =>
    text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const list = items.filter(
    (x) =>
      (!theme || x.theme === theme) &&
      normalize(x.file + " " + x.title).includes(normalize(query)),
  );
  const current = list.find((x) => x.file === file) ?? list[0];
  return (
    <details className="panel">
      <summary>
        <strong>Mémos de révision · {items.length} aperçus locaux</strong>
      </summary>
      <p>
        Essais muets réservés à l’administration. La diffusion et la validation
        sont désactivées.
      </p>
      <div
        style={{
          display: "grid",
          gap: 12,
          gridTemplateColumns: "repeat(auto-fit,minmax(min(100%, 220px),1fr))",
        }}
      >
        <label>
          Thème
          <select
            style={{ width: "100%" }}
            value={theme}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">Tous les thèmes</option>
            {themes.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          Rechercher une fiche
          <input
            style={{ width: "100%" }}
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      {current ? (
        <>
          <label>
            Fiche ou quiz · {list.length} résultat{list.length !== 1 ? "s" : ""}
            <select
              style={{ display: "block", width: "100%" }}
              value={current.file}
              onChange={(e) => choose(e.target.value)}
            >
              {list.map((x) => (
                <option key={x.file} value={x.file}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <div
            style={{
              display: "grid",
              gridTemplateColumns:
                "repeat(auto-fit,minmax(min(100%,260px),1fr))",
              gap: 18,
              alignItems: "center",
            }}
          >
            <RecapPlayer
              key={current.file}
              file={current.file}
              title={current.title}
            />
            <div>
              <h3>{current.title}</h3>
              <p>
                {current.theme} · {Math.ceil(current.durationMs / 1000)} s
              </p>
              {current.captions.map((c, i) => (
                <p key={i}>
                  <strong>{c.label}</strong>
                  <br />
                  {c.text}
                </p>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p role="status">Aucun mémo ne correspond à cette recherche.</p>
      )}
    </details>
  );
}
