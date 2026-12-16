"use client";
import { useState } from "react";
import { helpLabels } from "@/lib/v2/programme-forms";
import { useAction } from "../programme/useAction";

export function Practice({
  itemId,
  version,
  prepared,
}: {
  itemId: string;
  version: string;
  prepared: boolean;
}) {
  const [after, toggle] = useState(prepared);
  const [help, setHelp] = useState<keyof typeof helpLabels | null>(null);
  const [message, setMessage] = useState("");
  const { pending, error, submit } = useAction();
  const [saved, save] = useState(false);
  async function record() {
    if (after && !help) return;
    const result = await submit(
      after && help
        ? { action: "return", itemId, version, help }
        : { action: "prepare", itemId, version },
    );
    if (result) {
      setMessage(
        after
          ? "Retour enregistré pour cette manœuvre."
          : "Fiche préparée. Reviens après ta leçon pour noter ton essai.",
      );
      save(true);
    }
  }
  return (
    <section className="panel stack">
      <h2>Ma leçon</h2>
      <div className="fields">
        {["Avant ma leçon", "Après ma leçon"].map((label, i) => (
          <button
            key={label}
            className="choice"
            aria-pressed={after === (i === 1)}
            disabled={pending}
            onClick={() => {
              if (after !== (i === 1)) {
                toggle(i === 1);
                setMessage("");
                save(false);
                setHelp(null);
              }
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {after ? (
        <div className="stack" role="group" aria-labelledby="help">
          <h3 id="help">Que s’est-il passé pendant la séance ?</h3>
          {(Object.keys(helpLabels) as (keyof typeof helpLabels)[]).map(
            (value) => (
              <button
                className="choice"
                key={value}
                aria-pressed={value === help}
                disabled={pending}
                onClick={() => {
                  setHelp(value);
                  setMessage("");
                  save(false);
                }}
              >
                {helpLabels[value]}
              </button>
            ),
          )}
          <small>
            Ce retour décrit un essai. Il ne valide pas toute la compétence et
            ne détermine pas une faute éliminatoire.
          </small>
        </div>
      ) : (
        <p>
          Relis la question de la fiche avec ton moniteur avant de démarrer.
          Range ensuite ton téléphone.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div role="status">{message}</div>
      {!saved && (
        <button
          className="primary"
          disabled={pending || (after && !help)}
          onClick={record}
        >
          {pending
            ? "Enregistrement…"
            : after
              ? "Enregistrer mon retour"
              : "Préparer cette manœuvre"}
        </button>
      )}
      {saved && after && (
        <button
          className="link"
          onClick={() => {
            setHelp(null);
            save(false);
            setMessage("");
          }}
        >
          Noter un autre essai
        </button>
      )}
    </section>
  );
}
