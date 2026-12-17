"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { LockKeyhole, X } from "lucide-react";
import { useStudent } from "./Student";
import { contexts, type PremiumContext } from "@/lib/billing/offer";
import {
  claimInvitation,
  declineInvitation,
  eligibleOffer,
  invitationKey,
} from "@/lib/billing/invites";
import { frenchDate } from "@/lib/model";
import type { Skill } from "@/lib/catalog";
import styles from "./premium-invite.module.css";

export function usePremiumMetrics(
  userId: string | null,
  analytics: boolean,
  context: PremiumContext,
) {
  const send = useCallback(
    (action: "view" | "click") => {
      if (!userId || !analytics) return;
      void fetch("/api/billing/metrics", {
        method: "POST",
        cache: "no-store",
        keepalive: true,
        redirect: "error",
        headers: { "content-type": "application/json", "x-student": userId },
        body: JSON.stringify({ action, context }),
      }).catch(() => {});
    },
    [userId, analytics, context],
  );
  useEffect(() => {
    if (!userId || !analytics) return;
    const timer = window.setTimeout(() => send("view"), 0);
    return () => clearTimeout(timer);
  }, [userId, analytics, send]);
  return () => send("click");
}

type Video = { title: string; version: string; skill: Skill };
type Reserved = "progress" | "video" | "exam";

function Discover({
  context,
  video,
}: {
  context: PremiumContext;
  video?: Video;
}) {
  const { userId, data } = useStudent();
  const clicked = usePremiumMetrics(userId, data.profile.analytics, context);
  const voice = context === "voice";
  return (
    <form
      className={styles.form}
      action="/api/billing/intent"
      method="post"
      target={voice ? "_blank" : undefined}
      rel={voice ? "noopener" : undefined}
      onSubmit={clicked}
    >
      <input type="hidden" name="student" value={userId} />
      <input type="hidden" name="context" value={context} />
      {video && <input type="hidden" name="video" value={video.version} />}
      <button type="submit" className="primary">
        {contexts[context].cta}
      </button>
      {voice && (
        <small>
          L’offre s’ouvre à part pour garder tes mots sur cet écran.
        </small>
      )}
    </form>
  );
}

export function PremiumDiscovery() {
  const { plan, billing } = useStudent();
  return eligibleOffer(plan, billing) ? <Discover context="settings" /> : null;
}

function Invitation({
  context,
  video,
  close,
  onText,
}: {
  context: Reserved | "debrief" | "voice";
  video?: Video;
  close: () => void;
  onText?: () => void;
}) {
  const entry = contexts[context];
  const title = video
    ? video.skill === "giratoires"
      ? "Envie de voir la suite sur les giratoires ?"
      : "Envie de voir « " + video.title + " » ?"
    : entry.title;
  return (
    <section className={styles.card} aria-label="Découvrir Mon Mono Premium">
      <div className={styles.heading}>
        <strong>Mon Mono Premium</strong>
        <button
          className={styles.close}
          type="button"
          aria-label="Fermer la proposition Premium"
          onClick={close}
        >
          <X size={20} aria-hidden />
        </button>
      </div>
      <p>{title}</p>
      <Discover context={context} video={video} />
      {context === "exam" ? (
        <Link href="/app/entrainement/cycliste">
          {entry.alternative} · Le défi du cycliste
        </Link>
      ) : (
        <button
          type="button"
          className={styles.alternative}
          onClick={() => {
            close();
            if (onText) onText();
            if (context === "video")
              document.getElementById("videos-gratuites")?.focus();
          }}
        >
          {entry.alternative}
        </button>
      )}
    </section>
  );
}

type Access = { exam?: boolean; video?: Video };
export function ReservedOption({ context }: { context: Reserved }) {
  const { plan, billing, userId, voiceEnabled } = useStudent();
  const eligible =
    eligibleOffer(plan, billing) && (context !== "exam" || voiceEnabled);
  const [access, set] = useState<Access>();
  const [open, toggle] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!eligible || context === "progress") return;
    const ctl = new AbortController();
    void fetch("/api/billing/availability", {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: ctl.signal,
      headers: { "content-type": "application/json", "x-student": userId },
      body: JSON.stringify({ context }),
    })
      .then(async (r) => {
        if (r.ok) {
          const data: Access = await r.json();
          if (!ctl.signal.aborted) set(data);
        }
      })
      .catch(() => {});
    return () => ctl.abort();
  }, [eligible, userId, context]);
  if (!eligible) {
    if (
      context === "progress" &&
      plan === "free" &&
      !billing.pilot &&
      ["unpaid", "incomplete", "past_due"].includes(billing.status ?? "")
    )
      return (
        <Link href="/app/parametres#mon-abonnement">
          Régulariser mon abonnement
        </Link>
      );
    return null;
  }
  if (
    (context === "exam" && !access?.exam) ||
    (context === "video" && !access?.video)
  )
    return null;
  const label =
    context === "video"
      ? access?.video?.title
      : context === "progress"
        ? "Voir mon historique complet"
        : "Simulation orale avec Paco";
  return (
    <div className="stack">
      <button
        ref={trigger}
        type="button"
        className={styles.lock}
        aria-expanded={open}
        onClick={() => toggle(!open)}
      >
        <LockKeyhole aria-hidden size={18} />
        <span>{label}</span>
        <b>Premium</b>
      </button>
      {open && (
        <Invitation
          context={context}
          video={access?.video}
          close={() => {
            toggle(false);
            trigger.current?.focus();
          }}
        />
      )}
    </div>
  );
}

function Once({
  context,
  onText,
}: {
  context: "debrief" | "voice";
  onText?: () => void;
}) {
  const { userId } = useStudent();
  const [key, show] = useState("");
  useEffect(() => {
    let active = true;
    void invitationKey(userId)
      .then((name) => {
        if (
          !active ||
          document.hidden ||
          (context === "debrief" && document.querySelector("dialog[open]"))
        )
          return;
        if (claimInvitation(name, sessionStorage, localStorage)) show(name);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId, context]);
  if (!key) return null;
  return (
    <Invitation
      context={context}
      onText={onText}
      close={() => {
        show("");
        try {
          declineInvitation(key, localStorage);
        } catch {
          /* local storage blocked */
        }
      }}
    />
  );
}

export function VoiceInvitation({ onText }: { onText: () => void }) {
  const { plan, billing } = useStudent();
  return eligibleOffer(plan, billing) ? (
    <Once context="voice" onText={onText} />
  ) : null;
}

export function FirstDebrief() {
  const { data, firstLessonId, plan, billing } = useStudent();
  const lesson = data.lessons[0];
  if (
    !lesson ||
    firstLessonId !== lesson.id ||
    data.lessons.length !== 1 ||
    !eligibleOffer(plan, billing)
  )
    return null;
  return (
    <section className="panel stack">
      <h2>Mon bilan du {frenchDate(lesson.date)}</h2>
      {lesson.minutes && <p>{lesson.minutes} minutes</p>}
      {lesson.work && <p>{lesson.work}</p>}
      {lesson.success && (
        <p>
          <strong>Ma réussite</strong> · {lesson.success}
        </p>
      )}
      {lesson.difficulty && (
        <p>
          <strong>À retravailler</strong> · {lesson.difficulty}
        </p>
      )}
      {lesson.goal && (
        <p>
          <strong>Mon objectif</strong> · {lesson.goal}
        </p>
      )}
      <Once context="debrief" />
    </section>
  );
}
