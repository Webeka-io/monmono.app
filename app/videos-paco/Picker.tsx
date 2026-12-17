"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import s from "./videos.module.css";
export function Picker({
  items,
  current,
  group,
}: {
  items: { title: string; href: string; group: string }[];
  current: string;
  group: string;
}) {
  const router = useRouter();
  const [category, set] = useState(group);
  return (
    <aside className={s.picker}>
      <h2>Choisis ta vidéo</h2>
      <label>
        Thème
        <select value={category} onChange={(e) => set(e.target.value)}>
          {Array.from(new Set(items.map((i) => i.group))).map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
      </label>
      <label>
        {category === group && current.startsWith("?serie") ? "Série" : "Sujet"}
        <select
          value={category === group ? current : ""}
          onChange={(e) => router.push("/videos-paco" + e.target.value)}
        >
          <option disabled value="">
            Choisir…
          </option>
          {items
            .filter((i) => i.group === category)
            .map((i) => (
              <option key={i.href} value={i.href}>
                {i.title}
              </option>
            ))}
        </select>
      </label>
      <p>
        Regarde la scène à l’arrêt et réponds à voix haute. Compare ensuite ta
        réponse avec celle de Paco.
      </p>
      <small>
        Les illustrations sont simplifiées. Vérifie les commandes de ton
        véhicule avec ton moniteur.
      </small>
    </aside>
  );
}
