import type { Metadata } from "next";
import Landing from "@/components/Landing";
import { identity } from "@/lib/server";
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
export const dynamic = "force-dynamic";
export default async function Page() {
  const me = await identity().catch(() => null);
  return <Landing connected={!!me} />;
}
