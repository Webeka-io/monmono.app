import { legacySchema } from "@/lib/billing/policy";
import { notFound, redirect } from "next/navigation";
import { authorize } from "@/lib/studio/admin";
import { StudioError } from "@/lib/studio/db";
import Panel from "./Panel";

export const metadata = {
  title: "Rentabilité · Mon Mono",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function ProfitPage() {
  const member = await authorize(undefined, true).catch((error) => {
    if (error instanceof StudioError && error.status === 401)
      redirect("/connexion?next=%2Fadmin");
    if (error instanceof StudioError && error.status === 403) notFound();
    return null;
  });
  if (!member)
    return (
      <main className="standalone">
        <h1>Accès indisponible</h1>
        <p>
          La vérification du rôle administrateur a échoué. Réessayez dans
          quelques instants.
        </p>
      </main>
    );
  if (legacySchema())
    return (
      <main className="standalone">
        <h1>Rentabilité</h1>
        <p>
          Le tableau sera disponible après la mise à jour de la base de
          facturation.
        </p>
        <a href="/admin">Retour à l’administration</a>
      </main>
    );
  return <Panel userId={member.userId} />;
}
