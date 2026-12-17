"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Download, LogOut, ShieldCheck } from "lucide-react";
import { useStudent } from "@/components/Student";
import { ProfileFields } from "@/components/ProfileFields";
import { PacoChoice } from "@/components/PacoConsent";
import { refreshJournalTabs } from "@/components/useJournal";
import { VoicePrivacy } from "./VoicePrivacy";
import PacoPreferences from "./PacoPreferences";
import { Memory } from "@/components/Memory";
import { skillList } from "@/lib/catalog";
function Account() {
  const { userId, setReplyAudio } = useStudent();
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
        setReplyAudio(null);
        refreshJournalTabs(userId);
        if (action === "delete") location.replace("/");
        else
          setMessage(
            "Échanges supprimés. Les bilans automatiques sont effacés. Les éléments validés dans ton suivi sont conservés.",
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
              "Supprimer tout le fil de discussion et les bilans automatiques de Paco ? Les éléments validés dans ton suivi resteront disponibles.",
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
  const {
    email,
    plan,
    billing,
    data,
    save,
    rights,
    busy,
    userId,
    setReplyAudio,
    voiceEnabled,
  } = useStudent();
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
          if (
            data.profile.ai &&
            !profile.ai &&
            !window.confirm(
              "Retirer ton accord IA et supprimer les bilans automatiques de Paco ? Tes échanges, tes notes et les leçons validées resteront disponibles.",
            )
          )
            return;
          const theme =
            data.theme && skillList(profile.gearbox).includes(data.theme)
              ? data.theme
              : null;
          const ok = await save({
            ...data,
            profile,
            theme,
            prepared:
              profile.nextLesson !== data.profile.nextLesson
                ? undefined
                : data.prepared,
          });
          if (ok && !profile.ai) {
            setReplyAudio(null);
            refreshJournalTabs(userId);
          }
          notice(ok);
        }}
      >
        <h2>Mon profil</h2>
        <p>{email}</p>
        <ProfileFields profile={profile} update={set} />
        <small>
          Les heures déclarées à l’arrivée sont distinctes des leçons ajoutées
          depuis.
        </small>
        <h2>Mes préférences</h2>
        <PacoChoice
          accepted={profile.ai}
          onChange={(ai) => set({ ...profile, ai })}
        />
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
      <PacoPreferences key={String(data.profile.ai)} />
      {voiceEnabled && <VoicePrivacy userId={userId} />}
      <section className="panel stack" id="mon-abonnement">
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
      <section className="panel stack" id="aide">
        <h2>Aide</h2>
        <details>
          <summary>Comment modifier mon bilan de conduite ?</summary>
          <p>
            Dans <Link href="/app/progression">Progression</Link>, ouvre le jour
            concerné puis « Origine et corrections ». Tes heures et tes leçons
            validées se gèrent séparément.
          </p>
        </details>
        <details>
          <summary>Le micro ne fonctionne pas</summary>
          <p>
            À l’arrêt, vérifie que ton navigateur autorise le micro pour Mon
            Mono. Tu peux continuer à écrire à Paco.
          </p>
        </details>
        <Link href="/app/suivi">Mes leçons et heures de conduite</Link>
        <Link href="/app/entrainement">Mes exercices</Link>
      </section>
      <Memory />
      <Account />
    </>
  );
}
