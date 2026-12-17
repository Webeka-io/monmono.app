import { catalogue, type OfferCode } from "./catalogue";
import { suiviPath } from "../journal/paths";
// Display and policy share a catalogue. No entry here grants access.
export const offer = {
  trialDays: 7,
  free: 120,
  premium: 1200,
  cents: catalogue.premium_1m.cents,
  currency: "eur",
  price: "9,99 €",
} as const;
export type PremiumContext =
  "home" | "debrief" | "voice" | "video" | "progress" | "exam" | "settings";
export const contexts: Record<
  PremiumContext,
  { title: string; cta: string; alternative: string; href: string }
> = {
  home: {
    title: "Prépare ta prochaine leçon avec Paco.",
    cta: "Découvrir Premium",
    alternative: "Continuer gratuitement",
    href: "/app",
  },
  debrief: {
    title:
      "Ton bilan est prêt. Envie de retrouver tes progrès d’une leçon à l’autre ?",
    cta: "Découvrir le suivi Premium",
    alternative: "Retour à l’accueil",
    href: "/app",
  },
  voice: {
    title: `Tu as utilisé tes ${offer.free / 60} minutes offertes. Avec Premium, tu as ${offer.premium / 60} minutes chaque mois pour appeler Paco.`,
    cta: "Voir Premium",
    alternative: "Continuer par écrit",
    href: "/app/paco",
  },
  video: {
    title: "Envie de voir la suite ?",
    cta: "Débloquer cette vidéo",
    alternative: "Voir les vidéos gratuites",
    href: "/app/videos",
  },
  progress: {
    title:
      "Retrouve tes séances validées, tes heures de conduite et tes exercices.",
    cta: "Découvrir le suivi Premium",
    alternative: "Garder mon aperçu",
    href: suiviPath,
  },
  exam: {
    title: "Entraîne-toi à répondre à l’oral avec Paco.",
    cta: "Voir Premium",
    alternative: "Continuer gratuitement",
    href: "/app/entrainement/examen",
  },
  settings: {
    title: "Mon abonnement",
    cta: "Découvrir Premium",
    alternative: "Retour aux paramètres",
    href: "/app/parametres#mon-abonnement",
  },
};
export type Membership = {
  balancesOffline?: boolean;
  offerCode?: OfferCode | null;
  trialUntil?: string | null;
  checkout: boolean;
  portal: boolean;
  status: string | null;
  subscribed: boolean;
  active: boolean;
  cancellation: boolean;
  end: string | null;
  pending: boolean;
  receipt: boolean;
  pilot: boolean;
  mode: "test" | "live" | null;
  support?: string | null;
  withdrawal?: string | null;
};
