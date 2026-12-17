import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { catalogue } from "@/lib/billing/catalogue";
import type { Evidence } from "@/lib/profit/contracts";
import type {
  CostFilter,
  Feature,
  LearnerRow,
  Tier,
} from "@/lib/profit/learners";
import s from "./panel.module.css";
import a from "./learners.module.css";

export const access: Record<Tier, string> = {
  free: "Freemium",
  trial: "Ancien essai Premium",
  pilot: "Pilote",
  premium: "Premium",
};
export const features: Record<Feature, string> = {
  chat: "Questions",
  analysis: "Débriefs",
  oral: "Corrections orales",
  transcribe: "Dictées",
  voice: "Appels et vocaux",
};
export const states: Record<CostFilter, string> = {
  actual: "Confirmé",
  estimated: "Estimé",
  incomplete: "Incomplet",
  pending: "En attente",
};
export const steps = {
  text: "Texte",
  transcription: "Transcription",
  speech: "Synthèse",
};
export function formula(row: LearnerRow) {
  return (
    [
      ...row.tiers
        .filter((tier) => tier !== "premium" || !row.offers.length)
        .map((tier) => access[tier]),
      ...row.offers.map((code) => catalogue[code].label),
    ].join(" · ") || "—"
  );
}
export function Badge({ state }: { state: Evidence }) {
  return (
    <span className={s.badge} data-kind={state}>
      {states[state]}
    </span>
  );
}

export type Session = { userId: string; expired: () => void };
export const endpoint = "/api/admin/rentabilite/ia?";
export async function readAdmin(
  url: string,
  session: Session,
  options: RequestInit = {},
) {
  const response = await fetch(url, {
    ...options,
    headers: { ...options.headers, "x-studio-user": session.userId },
    cache: "no-store",
    redirect: "error",
  });
  if (!response.ok) {
    if (
      (response.status === 401 || response.status === 403) &&
      !options.signal?.aborted
    )
      session.expired();
    throw response.status;
  }
  return response;
}
// A filter or session change must remove the previous response immediately.
export function useReport<T>(
  query: string,
  revision: string,
  { userId, expired }: Session,
) {
  const [stamp, retry] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  const key = JSON.stringify([userId, query, revision, stamp]);
  useEffect(() => {
    const controller = new AbortController();
    const signal = controller.signal;
    readAdmin(endpoint + query, { userId, expired }, { signal })
      .then((response) => response.json())
      .then((data) => {
        if (!signal.aborted) setResult({ key, data });
      })
      .catch((status) => {
        if (!signal.aborted)
          setResult({
            key,
            error:
              status === 400
                ? "Filtres invalides. Vérifiez la référence et la période."
                : "Données indisponibles. Totaux et export de cette vue suspendus.",
          });
      });
    return () => controller.abort();
  }, [key, userId, expired, query]);
  return {
    ...(result?.key === key ? result : {}),
    retry: () => retry((n) => n + 1),
  };
}

export function Pager({
  page,
  pageSize,
  total,
  move,
  title,
}: {
  page: number;
  pageSize: number;
  total: number;
  move: (page: number) => void;
  title: string;
}) {
  const last = Math.ceil(total / pageSize);
  if (last < 2) return null;
  return (
    <nav aria-label={title} className={a.pager}>
      <button
        type="button"
        className={s.outline}
        disabled={page <= 1}
        onClick={() => move(page - 1)}
      >
        <ChevronLeft size={16} aria-hidden /> Précédent
      </button>
      <span aria-live="polite">
        {page} / {last}
      </span>
      <button
        type="button"
        className={s.outline}
        disabled={page >= last}
        onClick={() => move(page + 1)}
      >
        Suivant <ChevronRight size={16} aria-hidden />
      </button>
    </nav>
  );
}

export function Unavailable({
  error,
  retry,
}: {
  error?: string;
  retry: () => void;
}) {
  return error ? (
    <div role="alert" className={s.warning}>
      {error}{" "}
      <button type="button" onClick={retry} className={s.outline}>
        Réessayer
      </button>
    </div>
  ) : (
    <p role="status" className={s.note}>
      Lecture des coûts IA…
    </p>
  );
}

export function decimal(value?: string | null) {
  return value == null ? "—" : value.replace(".", ",");
}
export function usd(value?: string | null) {
  return value == null ? "—" : decimal(value) + " USD";
}
