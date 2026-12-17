"use client";
import { useState } from "react";
import { useStudent } from "@/components/Student";
import { useJournal } from "@/components/useJournal";

export default function PacoPreferences() {
  const { userId, data, setReplyAudio } = useStudent();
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
        "Désactiver les bilans automatiques et supprimer les bilans de Paco ? Le fil et tes leçons validées resteront disponibles.",
      )
    )
      return;
    setPending(true);
    setFeedback("");
    try {
      if (await updatePreferences({ [key]: enabled })) {
        if (key === "written_only" && enabled) setReplyAudio(null);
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
        Tu peux toujours dicter tes messages. Si une réponse vocale est
        proposée, sa lecture ne démarre qu’à ta demande.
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
        Paco utilisera tes prochains récits envoyés pour préparer un bilan
        modifiable par jour de conduite. Désactiver cette option efface ces
        bilans. Tu peux continuer à discuter avec Paco.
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
