"use client";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { Download, LogOut, ShieldCheck } from "lucide-react";
import { useStudent } from "@/components/Student";
import { ProfileFields } from "@/components/ProfileFields";
import { Reminders } from "@/components/Reminders";
import { forgetPush } from "@/lib/pwa-client";
import { Memory } from "@/components/Memory";
import { VoicePrivacy } from "./VoicePrivacy";
import { skillList } from "@/lib/catalog";
const aiLabels = [
  ["chat", "Discussion"],
  ["analysis", "Analyse de leçon"],
  ["oral", "Correction écrite de l’oral"],
  ["transcribe", "Transcription vocale"],
] as const;
type Service = { configured: boolean; allowed: boolean; enabled: boolean };
type Services = Record<(typeof aiLabels)[number][0], Service>;

function PacoStatus() {
  const { userId, data } = useStudent();
  const [services, setServices] = useState<Services | null>(null);
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/ai/status", {
      signal: request.signal,
      cache: "no-store",
      headers: { "x-student": userId },
    })
      .then(async (response) => (response.ok ? response.json() : null))
      .then((status) => {
        if (!request.signal.aborted) setServices(status);
      })
      .catch(() => {
        if (!request.signal.aborted) setServices(null);
      });
    return () => request.abort();
  }, [userId]);
  return (
    <div>
      <p>
        <strong>
          {data.profile.ai
            ? "Tu as autorisé les fonctions IA."
            : "Tu n’as pas autorisé les fonctions IA."}
        </strong>{" "}
        Enregistre tes préférences pour donner ou retirer ton accord. Le bilan
        manuel et l’autocorrection restent possibles.
      </p>
      <details>
        <summary>Disponibilité des services de Paco</summary>
        {services ? (
          <ul>
            {aiLabels.map(([key, label]) => {
              const { configured, allowed, enabled } = services[key];
              return (
                <li key={key}>
                  {label} ·{" "}
                  {!allowed
                    ? "hors de ton offre"
                    : !enabled
                      ? "désactivée"
                      : configured
                        ? "configurée"
                        : "indisponible"}
                </li>
              );
            })}
          </ul>
        ) : (
          <p>État des services indisponible.</p>
        )}
        <p className="muted">
          La configuration indique que le serveur est prêt à essayer. Seule ta
          demande permet de vérifier la réponse du service. L’oral et le bilan
          partagent ta limite d’analyses.
        </p>
      </details>
    </div>
  );
}
function Account() {
  const { userId } = useStudent();
  const erased = useSearchParams().get("historique") === "efface";
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  async function submit(
    action: "delete" | "forget" | "forget-practice",
    fields?: FormData,
  ) {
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
        if (action === "delete") {
          forgetPush();
          location.replace("/");
        } else if (action === "forget-practice") {
          location.replace("/app/parametres?historique=efface");
        } else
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
      {erased && <p role="status">Historique d’entraînement effacé.</p>}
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
        <summary>Effacer mon historique d’entraînement</summary>
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            submit("forget-practice", new FormData(event.currentTarget));
          }}
        >
          <p>
            Cette action efface les séries orales, les situations du programme,
            les manœuvres, les retours du jour J et leurs rappels. Tu gardes tes
            leçons, tes bilans, les défis par thème et ton fil de discussion.
          </p>
          <label>
            Tape EFFACER pour confirmer
            <input
              name="confirmation"
              autoComplete="off"
              pattern="EFFACER"
              required
            />
          </label>
          <button disabled={pending} className="danger">
            Effacer ces entraînements
          </button>
        </form>
      </details>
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
  const { userId, email, plan, billing, data, save, rights, busy } =
    useStudent();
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
              lessonReminder:
                profile.nextLesson !== data.profile.nextLesson
                  ? undefined
                  : data.lessonReminder,
              prepared:
                profile.nextLesson !== data.profile.nextLesson
                  ? undefined
                  : data.prepared,
            }),
          );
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
        <label>
          <input
            type="checkbox"
            checked={profile.ai}
            onChange={(e) => set({ ...profile, ai: e.target.checked })}
          />{" "}
          Autoriser l’IA pour mes questions et l’analyse de mes leçons
        </label>
        <p className="muted">
          Vercel AI Gateway transmet au modèle ta question ou ton récit et les
          extraits utiles de ton suivi. La discussion inclut aussi tes derniers
          échanges. Pour corriger une réponse libre à l’oral, Paco compare ton
          texte aux critères de la question. Il ne note jamais le geste.
        </p>
        <p className="muted">
          Si tu demandes une transcription, OpenAI reçoit ton vocal. Mon Mono
          efface le son après traitement. Tu peux modifier le texte avant de
          l’envoyer. Évite les noms et coordonnées.
        </p>
        <PacoStatus />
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
      <VoicePrivacy key={userId} userId={userId} />
      <Reminders
        exam={data.profile.exam}
        nextLesson={data.profile.nextLesson}
      />
      <section className="panel stack">
        <h2>
          Offre{" "}
          {{ free: "gratuite", pilot: "pilote", premium: "Premium" }[plan]}
        </h2>
        <p>
          {rights.personalized
            ? "Historique complet, exercices personnalisés, préparation à l’examen et dictée si disponible."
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
