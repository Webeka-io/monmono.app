import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getPlan, permissions } from "@/lib/access";
import { renderProfile } from "@/lib/server";
import { requireStudent } from "@/lib/student-server";
import { getReviewDays, readPractice } from "@/lib/v2/store";

export const base = "/app/entrainement";

export async function training(exam = false) {
  const me = await requireStudent();
  const rights = permissions(await getPlan(me));
  if (!rights.personalized || (exam && !rights.exam))
    return { allowed: false } as const;
  const { data } = await renderProfile(me.userId, me.db);
  if (!data.profile.ready) redirect("/bienvenue");
  const practice = await Promise.all([
    readPractice(me.userId),
    getReviewDays(me.userId),
  ])
    .then(([history, days]) => ({ ...history, days }))
    .catch(() => null);
  return { allowed: true, data, practice } as const;
}

export function Header({
  title,
  back,
}: {
  title: string;
  back?: { label: string; href: string };
}) {
  return (
    <header>
      <Link className="link" href={back?.href ?? base}>
        <ArrowLeft aria-hidden size={18} />
        {back?.label ?? "Entraînement"}
      </Link>
      <h1>{title}</h1>
    </header>
  );
}

export function Access({ allowed }: { allowed: boolean }) {
  return (
    <section className="panel stack">
      {allowed ? (
        <>
          <h2>Suivi temporairement indisponible</h2>
          <p>
            Réessaie un peu plus tard. Tes réponses ont besoin d’une connexion à
            ton suivi.
          </p>
        </>
      ) : (
        <>
          <h2>Avec Pilote ou Premium</h2>
          <p>
            Les activités personnalisées sont réservées à ces deux offres. Tu
            peux toujours faire le défi du jour.
          </p>
          <Link className="link" href="/app/parametres">
            Voir mon offre
          </Link>
        </>
      )}
      <Link href={base} className="secondary">
        Retour aux entraînements
      </Link>
    </section>
  );
}
