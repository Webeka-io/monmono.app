import { GuestExpiry } from "@/components/GuestExpiry";
import { PublicAnalytics } from "@/components/WebAnalytics";
import { authConfig } from "./auth/config";
import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Mon Mono – Prépare ton permis B avec Paco",
  description:
    "Entre deux leçons de conduite, entraîne-toi avec Paco. Relève un défi vidéo, comprends tes erreurs et prépare l’examen du permis B.",
  robots: { index: false, follow: false },
  icons: { icon: "/monmono/cone.svg", apple: "/monmono/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "Mon Mono", statusBarStyle: "default" },
};
export const viewport: Viewport = {
  themeColor: "#42D9FE",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="fr"
      data-app-origin={
        process.env.SUPABASE_ENV === "production"
          ? "https://www.monmono.app"
          : authConfig()?.APP_URL
      }
    >
      <body>
        <GuestExpiry />
        {children}
        {process.env.VERCEL_ENV === "production" && <PublicAnalytics />}
      </body>
    </html>
  );
}
