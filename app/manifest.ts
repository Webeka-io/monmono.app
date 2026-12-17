import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mon Mono",
    short_name: "Mon Mono",
    lang: "fr",
    description: "Prépare ton permis B avec Paco entre deux leçons.",
    start_url: "/app",
    shortcuts: [
      { name: "Accueil", url: "/app" },
      { name: "Paco", url: "/app/paco" },
      { name: "Progression", url: "/app/progression" },
    ],
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#FFFAEE",
    theme_color: "#42D9FE",
    icons: [
      { src: "/monmono/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/monmono/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/monmono/icon-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
