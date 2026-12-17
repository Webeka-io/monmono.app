"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { VoiceInfo } from "@/lib/vocal/types";

async function preference(
  userId: string,
  action: "preference" | "revoke",
  signal?: AbortSignal,
) {
  const response = await fetch("/api/voice/session", {
    method: "POST",
    headers: { "content-type": "application/json", "x-student": userId },
    cache: "no-store",
    body: JSON.stringify({ action }),
    signal,
  });
  if (!response.ok) throw Error();
  const data: Pick<VoiceInfo, "consent"> & { ok?: boolean } =
    await response.json();
  if (
    action === "revoke" ? data.ok !== true : typeof data.consent !== "boolean"
  )
    throw Error();
  return data;
}

const labels = {
  loading: "Vérification de l’accord vocal…",
  enabled: "Tu as autorisé les appels avec Paco.",
  disabled: "Aucun accord vocal actif.",
  unavailable: "État de l’accord non confirmé.",
  revoking: "Retrait en cours…",
  revoked:
    "Accord retiré. Pour rappeler Paco, tu devras donner un nouvel accord.",
  failed: "Retrait non confirmé. Vérifie ta connexion et réessaie.",
};

export function VoicePrivacy({ userId }: { userId: string }) {
  const [status, setStatus] = useState<keyof typeof labels>("loading");
  const busy = status === "revoking";
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    const refresh = () => {
      if (document.hidden || busy) return;
      request.current?.abort();
      const controller = new AbortController();
      request.current = controller;
      preference(userId, "preference", controller.signal)
        .then(({ consent }) => {
          if (controller.signal.aborted) return;
          setStatus((previous) => {
            if (consent) return previous === "failed" ? "failed" : "enabled";
            return previous === "revoked" ? "revoked" : "disabled";
          });
        })
        .catch(() => {
          if (!controller.signal.aborted) setStatus("unavailable");
        });
    };
    refresh();
    document.addEventListener("visibilitychange", refresh);
    return () => {
      request.current?.abort();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [userId, busy]);

  async function revoke() {
    request.current?.abort();
    setStatus("revoking");
    window.dispatchEvent(new Event("paco-vocal-revoke"));
    try {
      await preference(userId, "revoke");
      setStatus("revoked");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <section
      id="paco-vocal"
      className="panel stack"
      aria-labelledby="titre-vocal"
    >
      <h2 id="titre-vocal">Appels avec Paco</h2>
      <p>
        Les appels sont facultatifs. Tu donnes ton accord avant chaque appel.
        Vercel AI Gateway transmet ta voix à OpenAI et la réponse à lire à
        ElevenLabs. Mon Mono ne garde pas l’enregistrement. Tu peux retirer ton
        accord ici, y compris pour un appel en cours. La dictée, les rappels et
        les statistiques gardent leurs propres réglages.
      </p>
      <Link href="/confidentialite#paco-vocal">
        Voix, transcription et conservation
      </Link>
      <p role="status">{labels[status]}</p>
      {status !== "disabled" &&
        status !== "revoked" &&
        status !== "loading" && (
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={revoke}
          >
            Retirer mon accord vocal
          </button>
        )}
    </section>
  );
}
