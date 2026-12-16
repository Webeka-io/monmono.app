"use client";
import Link from "next/link";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="student standalone stack">
      <h1>Impossible d’ouvrir cette page</h1>
      <p>Vérifie ta connexion puis réessaie dans un instant.</p>
      <button className="primary" onClick={() => reset()}>
        Réessayer
      </button>
      <Link href="/">Retour à l’accueil</Link>
    </main>
  );
}
