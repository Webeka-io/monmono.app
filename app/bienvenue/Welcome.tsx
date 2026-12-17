"use client";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { PacoChoice } from "@/components/PacoConsent";
import { useStudent } from "@/components/Student";
import {
  ProfileField,
  ProfileFields,
  fields,
  type Field,
} from "@/components/ProfileFields";
import { today } from "@/lib/model";
import { detectSkill } from "@/lib/coach";
const observations = {
  success: "Qu’est-ce que tu as déjà réussi ?",
  difficulty: "Sur quoi as-tu besoin d’aide ?",
  feeling: "Comment te sens-tu au volant ?",
  feedback: "Que t’a dit ton moniteur ?",
};
type Kind = keyof typeof observations;
const flow: (Field | Kind | "review")[] = [
  "name",
  "stage",
  "gearbox",
  "initialMinutes",
  "success",
  "difficulty",
  "feeling",
  "feedback",
  "nextLesson",
  "exam",
  "review",
];
const subscribe = () => () => {};
export default function Welcome({ premium = false }: { premium?: boolean }) {
  const readyToEdit = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { data, busy, save, plan } = useStudent();
  const [p, set] = useState(data.profile);
  const [ai, chooseAI] = useState(data.profile.ai);
  const [notes, edit] = useState(data.notes);
  const beginner = p.stage === "beginner";
  const questions = {
    ...observations,
    ...fields,
    name: "Comment tu veux que je t’appelle ?",
    gearbox: "Tu conduis sur quelle boîte ?",
    initialMinutes: "Tu as déjà conduit combien d’heures ?",
    nextLesson: "Tu connais la date de ta prochaine leçon ?",
    exam: "Ton examen est déjà prévu ?",
    review: "Ton premier bilan",
  };
  if (beginner)
    questions.feeling = "Comment te sens-tu avant ta première leçon ?";
  if (p.stage === "retry")
    questions.difficulty =
      "Quel point voudrais-tu reprendre après ton examen ?";
  if (p.stage === "exam")
    questions.feedback = "Que te conseille ton moniteur avant l’examen ?";
  const list = beginner
    ? flow.filter(
        (k) =>
          !["success", "initialMinutes", "difficulty", "feedback"].includes(k),
      )
    : flow;
  const index = Math.min(p.step, list.length - 1);
  const field = list[index];
  function note(kind: Kind) {
    const n = notes.find((n) => n.kind === kind);
    return (
      <label key={kind}>
        {questions[kind]}
        <textarea
          rows={3}
          maxLength={2000}
          value={n?.text || ""}
          onChange={(e) => {
            const text = e.target.value;
            edit([
              ...notes.filter((n) => n.kind !== kind),
              {
                kind,
                id: n?.id || crypto.randomUUID(),
                date: today(),
                text,
                origin: "welcome",
                skill: detectSkill(text, p.gearbox),
              },
            ]);
          }}
        />
      </label>
    );
  }
  async function advance(to: number, skip = false) {
    const ready = to >= list.length;
    const profile = {
      ...p,
      ai: ready ? ai : data.profile.ai,
      step: ready ? index : to,
      ready,
    };
    if (skip && field in fields)
      Object.assign(profile, {
        [field]: field === "initialMinutes" ? null : "",
      });
    const clean = notes.filter(
      (n) =>
        n.text.trim() &&
        (!skip || n.kind !== field) &&
        (!beginner || n.kind === "feeling"),
    );
    if (profile.stage === "beginner") profile.initialMinutes = 0;
    if (await save({ ...data, profile, notes: clean })) {
      if (ready) {
        location.replace(premium ? "/premium" : "/app");
        return;
      }
      set(profile);
      edit(clean);
      window.scrollTo(0, 0);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        advance(index + 1);
      }}
    >
      <div className="row">
        <span className="eyebrow">
          Bienvenue · {index + 1} / {list.length}
        </span>
        <progress
          aria-label="Étapes du premier bilan"
          value={index + 1}
          max={list.length}
        />
      </div>
      <div className="greeting">
        <Image
          src="/monmono/paco-complice.webp"
          alt="Paco"
          unoptimized
          width={112}
          height={140}
          loading="eager"
        />
        <h1 aria-live="polite">{questions[field]}</h1>
      </div>
      <section className="panel stack" key={field}>
        {field === "review" ? (
          <>
            <p>
              Vérifie et modifie tes réponses. Ce bilan reprend ce que tu
              déclares, sans déduire ton niveau.
            </p>
            <ProfileFields
              profile={p}
              update={(v) =>
                set({
                  ...v,
                  step: v.stage === "beginner" ? list.length : flow.length - 1,
                })
              }
            />
            {(Object.keys(observations) as Kind[])
              .filter((k) => list.includes(k))
              .map(note)}
            <PacoChoice accepted={ai} onChange={chooseAI} />
            {plan === "pilot" && (
              <label>
                <input
                  type="checkbox"
                  checked={p.analytics}
                  onChange={(e) => set({ ...p, analytics: e.target.checked })}
                />{" "}
                Participer à la mesure d’usage du pilote sans texte libre
                (facultatif)
              </label>
            )}
          </>
        ) : field in fields ? (
          <ProfileField
            profile={p}
            update={set}
            field={field as Field}
            choices
          />
        ) : (
          note(field as Kind)
        )}
        {field === "name" && (
          <p className="muted">
            Moi, c’est Paco ! Deux minutes pour préparer ton suivi. Pas besoin
            de ton nom complet.
          </p>
        )}
        {field === "feedback" && (
          <p className="muted">Raconte avec tes mots, sans donner de nom.</p>
        )}
        {field === "initialMinutes" && (
          <p className="muted">
            Un simple repère, sans estimation de ton niveau.
          </p>
        )}
        <button
          type="submit"
          className="primary"
          disabled={busy || !readyToEdit}
        >
          {field === "review" ? "Valider mon bilan" : "Continuer"}
          <ArrowRight size={20} />
        </button>
        <div className="row spread">
          {index > 0 && (
            <button
              type="button"
              disabled={busy || !readyToEdit}
              onClick={() => advance(index - 1)}
              className="link"
            >
              Précédent
            </button>
          )}
          {field !== "review" && (
            <button
              disabled={busy || !readyToEdit}
              type="button"
              className="link"
              onClick={() => advance(index + 1, true)}
            >
              Passer
            </button>
          )}
        </div>
      </section>
    </form>
  );
}
