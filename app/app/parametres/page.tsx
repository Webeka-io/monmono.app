"use client";
import { CookieControls } from "@/components/marketing/CookieControls";
import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { suiviPath } from "@/lib/journal/paths";
import { ArrowRight, Download, LogOut, ShieldCheck } from "lucide-react";
import { useStudent } from "@/components/Student";
import { announceSignout } from "@/lib/student-session";
import { ProfileFields } from "@/components/ProfileFields";
import { Reminders } from "@/components/Reminders";
import { forgetPush } from "@/lib/pwa-client";
import { Memory } from "@/components/Memory";
import { PacoChoice } from "@/components/PacoConsent";
import { Subscription } from "./Subscription";
import { PremiumDiscovery } from "@/components/PremiumInvite";
import { refreshJournalTabs } from "@/components/useJournal";
import PacoPreferences from "./PacoPreferences";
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
        if (
          !request.signal.aborted &&
          aiLabels.every(
            ([key]) => typeof status?.[key]?.configured === "boolean",
          )
        )
          setServices(status);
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
        Le bilan manuel et l’autocorrection restent possibles.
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
  const { userId, clearReplyAudio } = useStudent();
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
      if (action === "delete") announceSignout();
      const res = await fetch("/api/account", {
        method: "POST",
        headers: { "content-type": "application/json", "x-student": userId },
        body: JSON.stringify({
          action,
          ...(fields && Object.fromEntries(fields)),
        }),
      });
      if (res.ok) {
        if (action !== "forget-practice") {
          clearReplyAudio();
          // Deletion has already closed the session. A journal refresh
          // would now return 401 and compete with the redirect to home.
          if (action === "forget") refreshJournalTabs(userId);
        }
        if (action === "delete") {
          forgetPush();
          location.replace("/");
        } else if (action === "forget-practice") {
          location.replace("/app/parametres?historique=efface");
        } else
          setMessage(
            "Échanges supprimés. Les bilans automatiques, les objectifs proposés et les vocaux de Paco sont effacés. Les éléments validés dans ton suivi sont conservés.",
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
      <CookieControls />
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
              "Supprimer le fil, les vocaux, les objectifs proposés et les bilans automatiques de Paco ? Les éléments validés dans ton suivi resteront disponibles.",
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
            Supprimer ton compte arrête immédiatement ton abonnement et ton
            accès, même s’il reste du temps payé. Cette action efface
            définitivement ton compte, tes leçons, tes résultats et tes
            échanges. Les pièces comptables obligatoires restent conservées
            pendant la durée légale. Pense à exporter tes données. Pour arrêter
            uniquement les prochains prélèvements, va dans{" "}
            <a href="#mon-abonnement">Mon abonnement</a>.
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
  const { userId, email, billing, data, save, busy, clearReplyAudio } =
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
      <Subscription
        key={userId + JSON.stringify(billing)}
        userId={userId}
        email={email}
        initial={billing}
        discovery={<PremiumDiscovery />}
        portalError={status === "error"}
      />
      <form
        className="panel stack"
        onChange={() => notice(false)}
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            data.profile.ai &&
            !profile.ai &&
            !window.confirm(
              "Retirer ton accord IA et supprimer les bilans automatiques, les objectifs proposés et les vocaux de Paco ? Tes échanges, tes notes et les leçons validées resteront disponibles.",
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
            lessonReminder:
              profile.nextLesson !== data.profile.nextLesson
                ? undefined
                : data.lessonReminder,
            prepared:
              profile.nextLesson !== data.profile.nextLesson
                ? undefined
                : data.prepared,
          });
          if (ok && !profile.ai) {
            clearReplyAudio();
            refreshJournalTabs(userId);
          }
          notice(ok);
        }}
      >
        <div className="row spread">
          <h2>Mon profil</h2>
          <Link className="link" href={suiviPath}>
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
        <PacoChoice
          accepted={profile.ai}
          onChange={(ai) => set({ ...profile, ai })}
        />
        {profile.ai !== data.profile.ai && (
          <p role="status">
            Enregistre tes préférences pour{" "}
            {profile.ai ? "activer" : "désactiver"} l’IA.
          </p>
        )}
        {profile.ai === data.profile.ai && <PacoStatus />}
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
      <PacoPreferences key={userId + String(data.profile.ai)} />
      <VoicePrivacy key={userId} userId={userId} />
      <Reminders
        exam={data.profile.exam}
        nextLesson={data.profile.nextLesson}
      />
      <section className="panel stack" id="aide">
        <h2>Aide</h2>
        <details>
          <summary>Comment modifier mon bilan de conduite ?</summary>
          <p>
            Dans{" "}
            <Link href="/app/progression?tab=progression">Progression</Link>,
            ouvre le jour concerné puis « Origine et corrections ». Tu retrouves
            tes heures et tes leçons validées dans{" "}
            <Link href={suiviPath}>ton suivi</Link>.
          </p>
        </details>
        <details>
          <summary>Le micro ne fonctionne pas</summary>
          <p>
            À l’arrêt, vérifie que ton navigateur autorise le micro pour Mon
            Mono. Tu peux continuer à écrire à Paco.
          </p>
        </details>
        <Link href="/app/preparation?fiche=1">
          Fiche de préparation et rappel de leçon
        </Link>
        <Link href="/app/videos">Mes vidéos</Link>
        <Link href="/app/entrainement">Mes exercices</Link>
      </section>
      <Memory />
      <Account />
    </>
  );
}
