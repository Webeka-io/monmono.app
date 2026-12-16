"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStudent } from "@/components/Student";
import type { ProgrammeAction } from "@/lib/v2/programme-forms";

// Après une coupure, rejouer la même saisie sous le même UUID. La réponse
// privée reste en mémoire uniquement, jamais dans l’URL ou le stockage local.
export function useAction() {
  const { userId } = useStudent();
  const router = useRouter();
  const previous = useRef<{ input: string; requestId: string } | null>(null);
  const locked = useRef(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function submit<T = unknown>(body: ProgrammeAction): Promise<T | null> {
    if (locked.current) return null;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      const input = JSON.stringify(body);
      if (previous.current?.input !== input)
        previous.current = { input, requestId: crypto.randomUUID() };
      const res = await fetch("/api/programme", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-student": userId },
        body: JSON.stringify({
          ...body,
          requestId: previous.current.requestId,
        }),
      });
      if (!res.ok) {
        setError(
          res.status === 409
            ? "Ton suivi ou l’exercice a changé. Recharge la page avant de continuer."
            : res.status === 429
              ? "Limite atteinte. Réessaie dans une minute ou demain."
              : res.status === 404
                ? "Cette activité est en cours de vérification."
                : res.status === 403
                  ? "Vérifie ton accès dans les paramètres."
                  : "Enregistrement impossible. Vérifie ta session et réessaie.",
        );
        return null;
      }
      const result: T = await res.json();
      previous.current = null;
      router.refresh();
      return result;
    } catch {
      setError(
        "Connexion interrompue. Réessaie avec la même réponse pour vérifier son enregistrement.",
      );
      return null;
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return { submit, pending, error };
}
