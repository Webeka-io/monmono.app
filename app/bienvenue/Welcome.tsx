"use client";
import { useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { useStudent } from "@/components/Student";
import { ProfileField } from "@/components/ProfileFields";
import { PacoChoice } from "@/components/PacoConsent";

const subscribe = () => () => {};

export default function Welcome({
  destination,
}: {
  destination: "/app" | "/premium" | "/app/paco";
}) {
  const readyToEdit = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const { data, busy, save } = useStudent();
  const [profile, update] = useState(data.profile);
  return (
    <form
      className="stack"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await save({ ...data, profile: { ...profile, ready: true } }))
          location.replace(destination);
      }}
    >
      <div className="greeting">
        <Image
          src="/monmono/paco-complice.webp"
          alt="Paco"
          unoptimized
          width={112}
          height={140}
          loading="eager"
        />
        <div>
          <h1>Bienvenue chez Mon Mono</h1>
          <p>Tout est facultatif. Tu pourras compléter ton profil plus tard.</p>
        </div>
      </div>
      <section className="panel stack">
        <ProfileField field="name" profile={profile} update={update} />
        <div className="fields">
          <ProfileField field="stage" profile={profile} update={update} />
          <ProfileField field="gearbox" profile={profile} update={update} />
        </div>
        <PacoChoice
          accepted={profile.ai}
          onChange={(ai) => update({ ...profile, ai })}
        />
        <button
          type="submit"
          className="primary"
          disabled={busy || !readyToEdit}
        >
          Accéder à mon espace <ArrowRight size={20} aria-hidden />
        </button>
      </section>
    </form>
  );
}
