"use client";
import { useState } from "react";
import { useStudent } from "@/components/Student";
import { useJournal } from "@/components/useJournal";

export default function PacoPreferences() {
  const { userId, data, clearReplyAudio } = useStudent();
  const { preferences, updatePreferences, loading, error, refresh } =
    useJournal(userId);
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState("");
  async function change(key: "journal" | "written_only", enabled: boolean) {
    if (pending) return;
    if (
      key === "journal" &&
      !enabled &&
      !window.confirm(
        "Désactiver les bilans automatiques et effacer les bilans, les objectifs proposés et les vocaux conservés par Paco ? Le fil et ton suivi validé resteront disponibles.",
      )
    )
      return;
    setPending(true);
    setFeedback("");
    try {
      if (await updatePreferences({ [key]: enabled })) {
        if (key === "written_only" ? enabled : !enabled) clearReplyAudio();
        setFeedback("Choix enregistré.");
      } else setFeedback("Enregistrement non confirmé.");
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="panel stack" id="journal">
      <h2>Voix et bilans de Paco</h2>
      <label>
        <input
          type="checkbox"
          checked={preferences.written_only}
          disabled={loading || pending}
          onChange={(e) => change("written_only", e.target.checked)}
        />{" "}
        Réponses écrites uniquement
      </label>
      <p className="muted">
        Ce choix retire les vocaux de Paco enregistrés et désactive les appels.
        Tu peux toujours dicter tes messages et lire ses réponses.
      </p>
      <label>
        <input
          type="checkbox"
          checked={preferences.journal}
          disabled={loading || pending || !data.profile.ai}
          onChange={(e) => change("journal", e.target.checked)}
        />{" "}
        Bilans automatiques
      </label>
      <p className="muted">
        Paco utilise tes prochains récits pour préparer un bilan par jour de
        conduite et te proposer un objectif. Avec cette option, il garde aussi
        les vocaux que tu demandes pour les réécouter sur tes appareils. Sans
        elle, la réécoute se limite à cette session. Si tu désactives l’option,
        tu gardes ton fil et ton suivi validé.
      </p>
      {!data.profile.ai && (
        <a className="link" href="#accord-ia">
          Autorise et enregistre d’abord l’aide IA de Paco
        </a>
      )}
      {error && (
        <p role="alert">
          {error}{" "}
          <button type="button" className="link" onClick={refresh}>
            Réessayer
          </button>
        </p>
      )}
      {feedback && <p role="status">{feedback}</p>}
    </section>
  );
}
