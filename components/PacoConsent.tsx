"use client";

import { Sparkles } from "lucide-react";
import { useStudent } from "./Student";
import { refreshBalances } from "./PacoBalance";

function Information() {
  return (
    <div className="muted tw:text-sm">
      <p>
        À ta demande, Paco transmet à OpenAI, via Vercel AI Gateway, ton texte
        et les extraits utiles de ton suivi ou de tes échanges. Pour une dictée,
        tu choisis quand envoyer ton enregistrement. Mon Mono ne garde pas le
        son. Les prestataires ont leurs propres règles de conservation. Évite
        les noms et coordonnées.
      </p>
      <p>
        Tu peux continuer sans IA et retirer ton accord dans tes paramètres. Les
        appels demandent un accord séparé.{" "}
        <a
          className="link"
          href="/confidentialite"
          target="_blank"
          rel="noopener noreferrer"
        >
          Confidentialité (nouvel onglet)
        </a>
      </p>
    </div>
  );
}

// The parent form saves the choice. Never change it on mount or on navigation.
export function PacoChoice({
  accepted,
  onChange,
}: {
  accepted: boolean;
  onChange: (accepted: boolean) => void;
}) {
  return (
    <section className="stack" id="accord-ia">
      <h3>L’aide de Paco</h3>
      <p>
        Quand l’IA est disponible, Paco te propose en premier d’analyser ton
        bilan ou de corriger ta réponse à l’oral. C’est toi qui décides de
        chaque envoi.
      </p>
      <Information />
      <label>
        <input
          type="checkbox"
          checked={accepted}
          onChange={(e) => onChange(e.target.checked)}
        />{" "}
        Autoriser l’IA pour mes questions, mes leçons, l’oral et la dictée
        (facultatif)
      </label>
    </section>
  );
}

// Save only the persisted profile, never a draft currently being edited.
export function ActivatePaco({ onActivated }: { onActivated?: () => void }) {
  const { data, save, busy } = useStudent();
  if (data.profile.ai) return null;
  return (
    <details>
      <summary>Activer l’aide IA de Paco</summary>
      <div className="stack">
        <p>
          Tu peux autoriser l’IA pour tes questions, tes leçons, les corrections
          de l’oral et la dictée. Ce choix n’envoie rien à Paco.
        </p>
        <Information />
        <button
          className="primary"
          type="button"
          disabled={busy}
          onClick={async () => {
            if (
              await save({ ...data, profile: { ...data.profile, ai: true } })
            ) {
              refreshBalances();
              onActivated?.();
            }
          }}
        >
          <Sparkles size={18} aria-hidden />
          J’autorise l’IA de Paco
        </button>
      </div>
    </details>
  );
}
