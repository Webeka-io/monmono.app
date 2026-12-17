"use client";
import { useState } from "react";
import type { CoverageKind } from "@/lib/library/coverage";
import { useStudent } from "./Student";

export function RecapPlayer({ file, title }: { file: string; title: string }) {
  const [error, setError] = useState(false);
  if (error)
    return (
      <p role="status">
        Aperçu indisponible. Actualise la page pour vérifier cette version.
      </p>
    );
  return (
    <video
      key={file}
      controls
      playsInline
      preload="none"
      aria-label={title}
      style={{
        width: "100%",
        maxWidth: 350,
        aspectRatio: "9/16",
        background: "#091436",
        borderRadius: 18,
        display: "block",
        margin: "0.8rem auto",
      }}
      onError={() => setError(true)}
      src={"/api/studio-paco/recaps?file=" + encodeURIComponent(file)}
    />
  );
}
export function Recap({ kind, id }: { kind: CoverageKind; id: string }) {
  const { previewFiles } = useStudent();
  const file =
    kind +
    "--" +
    (kind === "vehicule" ? id.replace(/^geste-/, "") : id) +
    ".mp4";
  if (!previewFiles?.includes(file)) return null;
  return (
    <details className="panel">
      <summary>Voir le mémo vidéo · Test privé</summary>
      <p>
        Maquette muette réservée à l’administrateur local. Le texte est intégré
        à la vidéo.
      </p>
      <RecapPlayer key={file} file={file} title="Mémo de révision" />
    </details>
  );
}
