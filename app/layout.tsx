import { GuestExpiry } from "@/components/GuestExpiry";
import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Mon Mono – Prépare ton permis B avec Paco",
  description:
    "Entre deux leçons de conduite, entraîne-toi avec Paco. Relève un défi vidéo, comprends tes erreurs et prépare l’examen du permis B.",
  robots: { index: false, follow: false },
  icons: { icon: "/monmono/cone.svg" },
};
export const viewport: Viewport = {
  themeColor: "#42D9FE",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <GuestExpiry />
        {children}
      </body>
    </html>
  );
}
