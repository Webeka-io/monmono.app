import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Mail, Phone } from "lucide-react";
import { Brand } from "@/components/Brand";
import { seller } from "@/lib/billing/commerce";
import s from "./commerce.module.css";

export const membership = "/app/parametres#mon-abonnement";
const pages = [
  ["/assistance", "Assistance"],
  ["/cgv", "Conditions de vente"],
  ["/retractation", "Rétractation"],
] as const;

export function CommercePage({
  path,
  title,
  lead,
  children,
}: {
  path: (typeof pages)[number][0];
  title: string;
  lead: string;
  children: ReactNode;
}) {
  return (
    <div className={s.page}>
      <a className={s.skip} href="#contenu">
        Aller au contenu
      </a>
      <header className={s.sky}>
        <div className={s.wrap}>
          <div className={s.top}>
            <Brand />
            <Link href="/premium">
              <ArrowLeft size={17} aria-hidden /> Premium
            </Link>
          </div>
          <div className={s.heading}>
            <h1>{title}</h1>
            <p>{lead}</p>
          </div>
        </div>
      </header>
      <div className={s.wrap}>
        <div className={s.body}>
          <nav className={s.nav} aria-label="Aide et abonnement">
            {pages.map(([href, label]) => (
              <Link
                aria-current={path === href ? "page" : undefined}
                key={href}
                href={href}
              >
                {label}
              </Link>
            ))}
            <Link href={membership} prefetch={false}>
              Mon abonnement <ArrowUpRight aria-hidden size={16} />
            </Link>
          </nav>
          <main className={s.copy} id="contenu">
            {children}
          </main>
        </div>
        <footer className={s.footer}>
          <Link href="/">Accueil Mon Mono</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <a href="#contenu">Retour en haut</a>
        </footer>
      </div>
    </div>
  );
}

export function Contact({ subject = "Aide Mon Mono" }: { subject?: string }) {
  const { name, address, email, phone } = seller();
  return (
    <div className={s.contact}>
      {name && <strong>{name}</strong>}
      {address && <p>{address}</p>}
      {email && (
        <a href={"mailto:" + email + "?subject=" + encodeURIComponent(subject)}>
          <Mail size={18} aria-hidden />
          {email}
        </a>
      )}
      {phone && (
        <a href={"tel:" + phone.replace(/[^+0-9]/g, "")}>
          <Phone size={18} aria-hidden />
          {phone}
        </a>
      )}
      {!email && !phone && !address && (
        <p>
          Les coordonnées du service client seront publiées ici avant
          l’ouverture des ventes.
        </p>
      )}
    </div>
  );
}
