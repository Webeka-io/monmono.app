import type { Metadata } from "next";
import Landing from "@/components/Landing";
import "./landing.css";
export const metadata: Metadata = {
  alternates: { canonical: "https://www.monmono.app/" },
  robots: {
    index: process.env.VERCEL_ENV === "production",
    follow: process.env.VERCEL_ENV === "production",
  },
  openGraph: {
    title: "Mon Mono – Prépare ton permis B avec Paco",
    description:
      "Relève le défi de Paco et prépare-toi à l’épreuve de conduite.",
    locale: "fr_FR",
  },
};
export default function Page() {
  return (
    <>
      {/* On mobile the landscape is the largest paint. CSS discovers it late. */}
      <link
        rel="preload"
        href="/monmono/paysage.svg"
        as="image"
        media="(max-width: 720px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        href="/api/session"
        as="fetch"
        crossOrigin="anonymous"
        fetchPriority="low"
      />
      <Landing />
    </>
  );
}
