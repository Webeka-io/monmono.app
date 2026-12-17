import { offer } from "@/lib/billing/offer";

export function PremiumTrial({ until }: { until?: string }) {
  return (
    <>
      <strong>
        {until ? (
          <>
            Ton essai se termine le{" "}
            <time dateTime={until}>
              {new Intl.DateTimeFormat("fr-FR", {
                dateStyle: "long",
                timeStyle: "short",
                timeZone: "Europe/Paris",
              }).format(new Date(until))}
            </time>{" "}
            (heure de Paris).
          </>
        ) : (
          <>{offer.trialDays} jours de Premium offerts dès ton inscription.</>
        )}
      </strong>{" "}
      Sans carte ni prélèvement. À la fin de l’essai, tu retrouves
      automatiquement la formule gratuite. Quand les appels à Paco sont
      disponibles, tu as droit à {offer.free / 60} minutes à vie, essai compris.
      Les vocaux du fil utilisent aussi le solde gratuit à vie pendant l’essai.
    </>
  );
}
