import type { Metadata } from "next";
import Landing from "@/components/Landing";
import { configured } from "@/lib/server";
import { trialOpen } from "@/lib/billing/trial";
import { title, description } from "./metadata";
import "./landing.css";

const url = "https://www.monmono.app/";
const images = [url + "monmono/icon-512.png"];
export const metadata: Metadata = {
  alternates: { canonical: url },
  robots: {
    index: process.env.VERCEL_ENV === "production",
    follow: process.env.VERCEL_ENV === "production",
  },
  openGraph: {
    title,
    description,
    url,
    images,
    locale: "fr_FR",
    type: "website",
  },
  twitter: { card: "summary", title, description, images },
};
export default function Page() {
  return (
    <>
      {/* The mobile landscape is only discovered after the CSS loads. */}
      <link
        rel="preload"
        href="/monmono/paysage.svg"
        as="image"
        media="(max-width: 800px)"
        fetchPriority="high"
      />
      <link
        rel="preload"
        href="/api/session"
        as="fetch"
        crossOrigin="anonymous"
        fetchPriority="low"
      />
      <Landing discovery={configured() && trialOpen()} />
    </>
  );
}
