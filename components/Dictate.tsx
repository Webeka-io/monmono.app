"use client";
import { useState } from "react";
import { useStudent } from "./Student";
import { usePacoQuotas } from "./PacoBalance";
import { Voice } from "./Voice";
// Optional fields mount their recorder only on demand. No audio on disclosure.
export function Dictate({
  value,
  change,
  max = 2000,
}: {
  value: string;
  change: (value: string) => void;
  max?: number;
}) {
  const { data, userId, rights } = useStudent();
  const [open, show] = useState(false);
  const quotas = usePacoQuotas(userId, open);
  if (!data.profile.ai || !rights.voice || !rights.perMinute) return null;
  return (
    <details onToggle={(e) => show(e.currentTarget.open)}>
      <summary style={{ minHeight: 44 }}>Dictée</summary>
      {open && (
        <Voice
          quotas={quotas}
          onText={(text) =>
            change([value, text].filter(Boolean).join(" ").slice(0, max))
          }
        />
      )}
    </details>
  );
}
