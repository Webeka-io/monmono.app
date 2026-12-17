"use client";
import { useEffect, useState } from "react";
import { catalogue, type OfferCode } from "@/lib/billing/catalogue";
type Receipt = {
  id: string;
  at: string;
  state: "pending" | "review" | "refund_due" | "refunded" | "closed";
  mode: string;
  decisionAt?: string;
};
type State = {
  available: boolean;
  offer: OfferCode | null;
  version: number;
  ticket: Receipt | null;
};
const labels = {
  pending: "Reçue",
  review: "À l’étude",
  refund_due: "Remboursement à traiter",
  refunded: "Remboursement enregistré",
  closed: "Traitée",
};
const when = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "long",
    timeStyle: "long",
    timeZone: "Europe/Paris",
  });
async function send(
  student: string,
  body: object,
  signal?: AbortSignal,
): Promise<State> {
  const response = await fetch("/api/billing/withdrawal", {
    method: "POST",
    cache: "no-store",
    redirect: "error",
    signal,
    headers: { "content-type": "application/json", "x-student": student },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error();
  return response.json();
}
export function Withdrawal({ student }: { student: string }) {
  const [state, set] = useState<State>();
  const [open, toggle] = useState(false);
  const [busy, wait] = useState(false);
  const [failed, fail] = useState(false);
  useEffect(() => {
    const ctrl = new AbortController();
    send(student, { action: "status" }, ctrl.signal)
      .then(set)
      .catch(() => {
        if (!ctrl.signal.aborted) fail(true);
      });
    return () => ctrl.abort();
  }, [student]);
  async function submit() {
    if (!state || busy) return;
    wait(true);
    fail(false);
    try {
      const next = await send(student, {
        action: "submit",
        version: state.version,
        confirmed: true,
      });
      if (!next.ticket) throw Error();
      set(next);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  if (failed && !state)
    return (
      <p role="alert">
        La rétractation en ligne est temporairement indisponible. Contacte le
        support ou actualise la page.
      </p>
    );
  if (!state?.available) return null;
  const r = state.ticket;
  if (r) {
    const receipt = [
      "Mon Mono Premium · Accusé de réception de rétractation",
      r.mode === "test" ? "Simulation" : "",
      "Demande " + r.id,
      "Reçue le " + when(r.at),
      "État au téléchargement · " + labels[r.state],
      "Cet accusé confirme la réception. Le traitement du contrat et du remboursement fait l’objet d’une vérification distincte.",
    ]
      .filter(Boolean)
      .join("\n");
    return (
      <section className="stack" aria-live="polite">
        <strong>Demande de rétractation · {labels[r.state]}</strong>
        <p>
          Reçue le {when(r.at)}. Cet accusé confirme la réception de ta demande.
        </p>
        <a
          className="link"
          href={"data:text/plain;charset=utf-8," + encodeURIComponent(receipt)}
          download="Mon-Mono-retractation.txt"
        >
          Télécharger mon accusé de réception
        </a>
      </section>
    );
  }
  return (
    <section className="stack">
      <button
        type="button"
        className="link"
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        Renoncer au contrat ici
      </button>
      {open && (
        <>
          <strong>
            Demander la rétractation ·{" "}
            {state.offer ? catalogue[state.offer].label : "Mon Mono Premium"}
          </strong>
          <p>
            Tu demandes à revenir sur la souscription. Mon Mono vérifiera ton
            contrat et le remboursement applicable. Pour arrêter uniquement le
            prochain renouvellement, choisis la résiliation.
          </p>
          <button
            className="secondary"
            type="button"
            disabled={busy}
            onClick={submit}
          >
            Confirmer ma demande de rétractation
          </button>
          <button
            type="button"
            className="link"
            disabled={busy}
            onClick={() => toggle(false)}
          >
            Revenir sans envoyer
          </button>
          {failed && (
            <p role="alert">
              Envoi à vérifier. Recharge cette page pour retrouver ton accusé ou
              contacte le support.
            </p>
          )}
        </>
      )}
    </section>
  );
}
