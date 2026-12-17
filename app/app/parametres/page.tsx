"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Download, LogOut, ShieldCheck } from "lucide-react";
import { useStudent } from "@/components/Student";
import { ProfileFields } from "@/components/ProfileFields";
import { Memory } from "@/components/Memory";
import { skillList } from "@/lib/catalog";
function Account() {
  const { userId } = useStudent();
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(action: "delete" | "forget", fields?: FormData) {
    setPending(true);
    setMessage("");
    try {
      const res = await fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json", "x-student": userId },
        body: JSON.stringify({
          action,
          ...(fields && Object.fromEntries(fields)),
        }),
      });
      if (res.ok) {
        if (action === "delete") location.replace("/");
        else
          setMessage(
            "Échanges supprimés. Les éléments validés dans ton suivi sont conservés.",
          );
      } else if (res.status === 403)
        setMessage("Mot de passe incorrect. Réessaie.");
      else if (res.status === 409)
        setMessage(
          "Arrêt de la facturation impossible à confirmer. Ton compte reste accessible.",
        );
      else setMessage("Opération impossible. Vérifie ta session et réessaie.");
    } catch {
      setMessage(
        "Connexion interrompue. Vérifie ton compte avant de réessayer.",
      );
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="panel stack">
      <h2>
        <ShieldCheck /> Vie privée
      </h2>
      <Link href="/confidentialite">Tes données et tes droits</Link>
      <a href="/api/export" download className="secondary">
        <Download size={18} />
        Exporter mes données
      </a>
      <button
        className="link"
        disabled={pending}
        onClick={() => {
          if (
            confirm(
              "Supprimer tout le fil de discussion avec Paco ? Les éléments validés dans ton suivi resteront disponibles.",
            )
          )
            submit("forget");
        }}
      >
        Effacer mes échanges avec Paco
      </button>
      <details>
        <summary>Supprimer mon compte</summary>
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            submit("delete", new FormData(e.currentTarget));
          }}
        >
          <p>
            Cette action arrête immédiatement tout abonnement de test puis
            efface définitivement ton compte, tes leçons, tes résultats et tes
            échanges. Pense à exporter tes données avant de continuer.
          </p>
          <label>
            Mot de passe actuel
            <input
              name="password"
              autoComplete="current-password"
              type="password"
              required
            />
          </label>
          <label>
            Tape SUPPRIMER pour confirmer
            <input name="confirmation" pattern="SUPPRIMER" required />
          </label>
          <button disabled={pending} className="danger">
            Supprimer définitivement mon compte
          </button>
        </form>
      </details>
      {message && <p role="status">{message}</p>}
    </section>
  );
}
export default function Settings() {
  const { email, plan, billing, data, save, rights, busy } = useStudent();
  const [profile, set] = useState(data.profile);
  const [saved, notice] = useState(false);
  const status = useSearchParams().get("billing");
  return (
    <>
      <div className="row spread">
        <h1>Paramètres</h1>
        <form action="/auth/logout" method="post">
          <button className="link">
            <LogOut size={18} /> Se déconnecter
          </button>
        </form>
      </div>
      <form
        className="panel stack"
        onChange={() => notice(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          const theme =
            data.theme && skillList(profile.gearbox).includes(data.theme)
              ? data.theme
              : null;
          notice(
            await save({
              ...data,
              profile,
              theme,
              prepared:
                profile.nextLesson !== data.profile.nextLesson
                  ? undefined
                  : data.prepared,
            }),
          );
        }}
      >
        <div className="row spread">
          <h2>Mon profil</h2>
          <Link className="link" href="/app/suivi">
            Mon suivi <ArrowRight aria-hidden size={18} />
          </Link>
        </div>
        <p>{email}</p>
        <ProfileFields profile={profile} update={set} />
        <small>
          Les heures déclarées à l’arrivée sont distinctes des leçons ajoutées
          depuis.
        </small>
        <h2>Mes préférences</h2>
        <label>
          <input
            type="checkbox"
            checked={profile.ai}
            onChange={(e) => set({ ...profile, ai: e.target.checked })}
          />{" "}
          Autoriser l’IA pour mes questions et l’analyse de mes leçons
        </label>
        <p className="muted">
          Si le service est disponible, un extrait du suivi et des échanges
          récents est transmis via Vercel AI Gateway. La voix, sur demande, est
          transcrite par OpenAI. Le bilan manuel reste disponible.
        </p>
        <label>
          <input
            type="checkbox"
            checked={profile.analytics}
            onChange={(e) => set({ ...profile, analytics: e.target.checked })}
          />{" "}
          Participer à la mesure d’usage du pilote
        </label>
        <p className="muted">
          Les étapes terminées sont comptées sans le contenu de tes réponses. Tu
          peux te retirer à tout moment.
        </p>
        <Link href="/confidentialite">
          En savoir plus sur la confidentialité
        </Link>
        <button className="primary" disabled={busy}>
          Enregistrer mes préférences
        </button>
        {saved && <p role="status">Préférences enregistrées.</p>}
      </form>
      <section className="panel stack">
        <h2>
          Offre{" "}
          {{ free: "gratuite", pilot: "pilote", premium: "Premium" }[plan]}
        </h2>
        <p>
          {rights.personalized
            ? "Historique complet, exercices personnalisés, préparation à l’examen et vocal si disponible."
            : "Premier bilan, défi quotidien, débrief texte et dernier objectif."}{" "}
          Jusqu’à {rights.chatLimit} questions par jour si l’IA est disponible.
        </p>
        {status && (
          <p role="status">
            {status === "returned"
              ? "Retour de Stripe. Seul le statut vérifié détermine ton accès."
              : status === "cancelled"
                ? "Paiement de test annulé."
                : "Service de paiement indisponible."}
          </p>
        )}
        {billing.checkout && (
          <form method="post" action="/api/billing/checkout">
            <button className="secondary">
              Premium à 9,99 € par mois · test uniquement
            </button>
          </form>
        )}
        {billing.portal && (
          <form method="post" action="/api/billing/portal">
            <button className="secondary">Gérer mon abonnement test</button>
          </form>
        )}
      </section>
      <Memory />
      <Account />
    </>
  );
}
