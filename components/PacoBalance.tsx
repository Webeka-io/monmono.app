"use client";
import { useEffect, useState } from "react";
import type { ReplyBalance } from "@/lib/reply-types";
import { useNavigationReads } from "./NavigationReads";
import { parisTime } from "@/lib/billing/presentation";
import {
  quotaVersion,
  type QuotaState,
  type QuotaSummary,
  type Resource,
} from "@/lib/billing/quotas";
import "./paco-balance.css";

const titles = {
  chat: "Questions écrites",
  analysis: "Analyses IA",
  transcribe: "Dictées",
};
const resources = Object.keys(titles) as Resource[];
type Balances = QuotaSummary & {
  replyAudio?: boolean;
  replies?: (ReplyBalance & { configured: boolean }) | null;
};
type Snapshot = Balances | null | undefined;

export function refreshBalances() {
  window.dispatchEvent(new Event("paco-quota-change"));
}

// Refresh when this device finishes an operation or comes back to the app.
// Only the server can decide whether a request is still permitted.
export function usePacoQuotas(
  student: string,
  enabled = true,
  includeReplies = false,
): Snapshot {
  const reads = useNavigationReads();
  const [record, setRecord] = useState<{
    student: string;
    balances: Snapshot;
  }>();
  useEffect(() => {
    if (!enabled) return;
    const lifecycle = new AbortController();
    let pending: AbortController | undefined;
    let timer: number | undefined;
    async function read() {
      if (document.hidden) return;
      pending?.abort();
      window.clearTimeout(timer);
      pending = new AbortController();
      const signal = AbortSignal.any([pending.signal, lifecycle.signal]);
      try {
        const res =
          // A navigation read never includes the private reply balance.
          (includeReplies
            ? undefined
            : await reads?.take("/api/quotas", student)) ??
          (await fetch("/api/quotas", {
            cache: "no-store",
            redirect: "error",
            headers: {
              "x-student": student,
              ...(includeReplies && { "x-paco-replies": "1" }),
            },
            signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
          }));
        if (!res.ok) throw Error();
        const balances: Balances = await res.json();
        if (
          balances?.version !== quotaVersion ||
          resources.some(
            (key) => !Number.isSafeInteger(balances[key]?.remaining),
          )
        )
          throw Error();
        if (signal.aborted) return;
        setRecord({ student, balances });
        const now = Date.parse(res.headers.get("date") || "") || Date.now();
        const soonest = Math.min(
          balances.replies?.end
            ? Date.parse(balances.replies.end) - now
            : Infinity,
          ...resources
            .flatMap((key) => [balances[key].day, balances[key].month])
            .map((entry) =>
              entry?.resetAt ? Date.parse(entry.resetAt) - now : Infinity,
            ),
        );
        if (soonest > 0 && Number.isFinite(soonest))
          timer = window.setTimeout(read, Math.min(soonest + 1000, 2147483647));
      } catch {
        if (!signal.aborted) setRecord({ student, balances: null });
      }
    }
    void read();
    for (const event of ["paco-quota-change", "focus", "online"])
      window.addEventListener(event, read, { signal: lifecycle.signal });
    document.addEventListener("visibilitychange", read, {
      signal: lifecycle.signal,
    });
    return () => {
      lifecycle.abort();
      window.clearTimeout(timer);
    };
  }, [student, enabled, includeReplies, reads]);
  return record?.student === student && enabled ? record.balances : undefined;
}

export function aiReady(balance?: QuotaState) {
  return (
    balance?.configured === true && balance.enabled && balance.remaining > 0
  );
}

export function quotaReached(balance?: QuotaState) {
  return !!balance && (!balance.enabled || balance.remaining === 0);
}
export function exhaustedMessage(state: QuotaState) {
  if (!state.enabled) return "Fonction désactivée pour le moment.";
  if (state.lifetime) return "Ton essai unique a déjà été utilisé.";
  return (
    "Limite atteinte." +
    (state.resetAt
      ? " Nouveau solde le " + parisTime(state.resetAt) + " (heure de Paris)."
      : "")
  );
}
type Props = { quotas: Snapshot; resource?: Resource };
export function PacoBalance({ quotas, resource }: Props) {
  if (!quotas)
    return (
      <small className="muted" role="status">
        {quotas === null
          ? "Solde temporairement indisponible."
          : "Vérification de tes limites…"}
      </small>
    );
  return (
    <div className="paco-usage" role="status">
      {(resource ? [resource] : resources).map((key) => {
        const state = quotas[key];
        const exhausted = quotaReached(state);
        const label = titles[key];
        return (
          <div
            key={key}
            className={state.warning || exhausted ? "quota-warning" : undefined}
          >
            <strong>{label}</strong>
            <div>
              {state.lifetime && !exhausted && (
                <span>1 essai à vie sur ce compte</span>
              )}
              {[state.day, state.month].map(
                (balance, index) =>
                  balance && (
                    <div key={index}>
                      <b>
                        {balance.remaining} sur {balance.limit}
                      </b>{" "}
                      {index === 0 ? "aujourd’hui" : "ce mois"}
                      {balance.resetAt && !exhausted && (
                        <> · jusqu’au {parisTime(balance.resetAt)}</>
                      )}
                    </div>
                  ),
              )}
              {state.configured === false ? (
                <b>Fonction indisponible pour le moment.</b>
              ) : exhausted ? (
                <b>{exhaustedMessage(state)}</b>
              ) : state.warning ? (
                <b>Tu as utilisé au moins 80 % de ton solde.</b>
              ) : null}
            </div>
          </div>
        );
      })}
      {!resource && quotas.replies !== undefined && (
        <ReplyQuotas balance={quotas.replies} />
      )}
    </div>
  );
}

function ReplyQuotas({ balance }: { balance: Balances["replies"] }) {
  if (!balance)
    return (
      <div>
        <strong>Vocaux du fil</strong>Solde temporairement indisponible.
      </div>
    );
  const remaining = Math.max(0, balance.countLimit - balance.count);
  const characters = Math.max(0, balance.characterLimit - balance.characters);
  const exhausted = !remaining || !characters;
  return (
    <div className={exhausted ? "quota-warning" : undefined}>
      <strong>Vocaux du fil</strong>
      <div>
        <div>
          <b>
            {remaining} sur {balance.countLimit}
          </b>{" "}
          pour les nouveaux vocaux
        </div>
        <div>
          <b>
            {characters.toLocaleString("fr-FR")} sur{" "}
            {balance.characterLimit.toLocaleString("fr-FR")}
          </b>{" "}
          caractères
        </div>
        <div>
          {balance.tier === "free" ? (
            "À vie sur ce compte"
          ) : balance.start && balance.end ? (
            <>
              Du {parisTime(balance.start)} au {parisTime(balance.end)} exclu
            </>
          ) : (
            "Période à vérifier"
          )}
        </div>
        {exhausted ? (
          <b>Limite atteinte. Tu peux toujours lire les transcriptions.</b>
        ) : (
          !balance.configured && (
            <b>Nouveaux vocaux indisponibles pour le moment.</b>
          )
        )}
      </div>
    </div>
  );
}
