import { createHash } from "node:crypto";

// Seuls les domaines immuables de déploiement Mon Mono sont admis, jamais
// le domaine personnalisé ni un alias flottant de branche.
export function previewTarget(url: string, id: string) {
  return (
    /^https:\/\/monmono(?:app)?-[a-z0-9]{9}-webeka\.vercel\.app$/.test(url) &&
    /^dpl_[a-zA-Z0-9]{20,40}$/.test(id)
  );
}

export function previewFingerprint(ref: string) {
  const hash = createHash("sha256").update(ref).digest("hex");
  // Même une inversion simultanée de la référence et de l’URL ne doit
  // jamais autoriser les tests sur le projet principal de Mon Mono.
  if (
    !/^[a-z]{20}$/.test(ref) ||
    hash === "8377ba9c44764d02efd4a0c0c716b87042fd9831b62af1a3c16590308093ae6f"
  )
    return null;
  return hash;
}
