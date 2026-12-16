"use client";
import { useState } from "react";
import { reviewDays } from "@/lib/v2/programme-forms";
import { useAction } from "../programme/useAction";

export function Reminders({ days }: { days: number[] }) {
  const [enabled, toggle] = useState(days.length > 0);
  const [value, setValue] = useState(
    days.length ? days.join(", ") : "1, 3, 7, 14",
  );
  const [saved, save] = useState(false);
  const { pending, error, submit } = useAction();
  const result = reviewDays.safeParse(
    enabled
      ? value
          .trim()
          .split(/[, ]+/)
          .map((item) => (/^\d+$/.test(item) ? Number(item) : 0))
      : [],
  );
  return (
    <details className="panel">
      <summary>Régler mes rappels</summary>
      <div className="stack">
        <label className="row">
          <input
            type="checkbox"
            checked={enabled}
            disabled={pending}
            onChange={(event) => {
              toggle(event.target.checked);
              save(false);
            }}
          />
          Me rappeler mes erreurs dans Mon Mono
        </label>
        {enabled && (
          <>
            <label>
              Jours après une erreur
              <input
                value={value}
                maxLength={24}
                disabled={pending}
                onChange={(event) => {
                  setValue(event.target.value);
                  save(false);
                }}
                aria-describedby="intervals"
              />
            </label>
            <p id="intervals" className="muted">
              Choisis de un à quatre nombres croissants entre 1 et 365, séparés
              par des virgules. Le rythme habituel est J+1, J+3, J+7 et J+14.
            </p>
            <button
              className="link"
              disabled={pending}
              onClick={() => {
                setValue("1, 3, 7, 14");
                save(false);
              }}
            >
              Rétablir le rythme habituel
            </button>
          </>
        )}
        {!result.success && (
          <p role="alert">Vérifie les délais et leur ordre.</p>
        )}
        <button
          className="secondary"
          disabled={!result.success || pending}
          onClick={async () => {
            if (
              result.success &&
              (await submit({ action: "reminders", days: result.data }))
            )
              save(true);
          }}
        >
          Enregistrer mes rappels
        </button>
        {error && <p role="alert">{error}</p>}
        {saved && (
          <p role="status">Rappels {enabled ? "mis à jour" : "désactivés"}.</p>
        )}
      </div>
    </details>
  );
}
