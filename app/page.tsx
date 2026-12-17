import type { Metadata } from "next";
import Landing from "@/components/Landing";
import { configured, identity } from "@/lib/server";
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
export const dynamic = "force-dynamic";
export default async function Page() {
  const me = await identity().catch(() => null);
  return (
    <Landing connected={!!me} discovery={!me && configured() && trialOpen()} />
  );
}
