import { Interactive } from "@/components/Interactive";
import { ActivityVideo } from "@/components/ActivityVideo";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { frenchDate } from "@/lib/model";
import { edition, examen } from "@/lib/v2/catalogue";
import { objectiveLabel } from "@/lib/v2/objectives";
import { helpLabels } from "@/lib/v2/programme-forms";
import { Access, Header, base, training } from "../programme/Training";
import { Sources } from "../programme/Sources";
import { Practice } from "./Practice";

const href = base + "/manoeuvres";
function report(value: unknown) {
  if (typeof value === "string" && Object.hasOwn(helpLabels, value))
    return helpLabels[value as keyof typeof helpLabels];
  return "Retour enregistré";
}

export default async function Manoeuvres({
  searchParams,
}: {
  searchParams: Promise<{ fiche?: string; scene?: string }>;
}) {
  const student = await training(true);
  if (!student.allowed || !student.practice)
    return (
      <>
        <Header title="Manœuvres" />
        <Access allowed={student.allowed} />
      </>
    );
  const { fiche, scene } = await searchParams;
  const { manoeuvres } = examen();
  const history = student.practice.attempts.filter(
    (a) => a.kind === "manoeuvre",
  );
  const card = manoeuvres.find((m) => m.id === fiche);
  if (!card)
    return (
      <div className="stack">
        <Header title="Manœuvres" />
        <p>
          Choisis ta fiche avant la leçon. Pratique avec ton moniteur, puis
          reviens ici une fois la voiture arrêtée.
        </p>
        {fiche && <p role="status">Cette fiche est indisponible.</p>}
        {!manoeuvres.length && <p>Les fiches sont en cours de vérification.</p>}
        {["Freinage de précision", "Manœuvres avec recul"].map(
          (title, index) => {
            const group = manoeuvres.filter(
              (m) => (m.id === "freinage") === (index === 0),
            );
            if (!group.length) return null;
            return (
              <section key={title} className="stack">
                <h2>{title}</h2>
                <div className="fields">
                  {group.map((m) => {
                    const last = history.find((a) => a.itemId === m.id);
                    return (
                      <Link
                        key={m.id}
                        href={href + "?fiche=" + m.id}
                        className="exercise-card"
                      >
                        <div>
                          <small>
                            {last
                              ? (last.details.action === "prepare"
                                  ? "Préparée"
                                  : report(last.details.help)) +
                                " · " +
                                frenchDate(last.createdAt)
                              : m.objectifId}
                          </small>
                          <strong>{m.titre}</strong>
                        </div>
                        <ChevronRight size={22} aria-hidden />
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          },
        )}
        <Link href={base + "/examen"} className="link">
          Préparer le jour J
        </Link>
      </div>
    );
  const records = history.filter((a) => a.itemId === card.id);
  return (
    <div className="narrow stack">
      <Header title={card.titre} back={{ href, label: "Manœuvres" }} />
      <section className="panel stack">
        <span className="eyebrow">
          {fiche === "freinage" ? "Freinage de précision" : "Avec recul"}
        </span>
        <Interactive
          id={
            "man-" +
            card.id +
            "-" +
            (scene && /^[123]$/.test(scene)
              ? scene
              : card.id === "creneau"
                ? "3"
                : "1")
          }
          practice
        />
        <h2>{card.question}</h2>
        <p>{card.observation}</p>
        <div>
          <h3>
            {fiche === "freinage"
              ? "Avant le ralentissement"
              : "Si une zone est masquée"}
          </h3>
          <p>
            {fiche === "freinage"
              ? "Avec ton moniteur, repère ce qui t’empêche de voir devant ou derrière. Si les conditions changent, la sécurité passe avant la marque à atteindre."
              : "Interromps la manœuvre si un usager disparaît de ta vue, si quelqu’un s’approche ou si tu doutes de l’espace disponible. Avant chaque reprise, refais les contrôles tout autour de la voiture avec ton moniteur."}
          </p>
        </div>
        <p className="quote">
          <b>À demander à ton moniteur</b>« {card.avecMonMoniteur} »
        </p>
        <Sources urls={[card.source]} />
        <ActivityVideo kind="manoeuvre" id={card.id} />
      </section>
      <Practice
        key={card.id}
        itemId={card.id}
        version={edition}
        prepared={records[0]?.details.action === "prepare"}
      />
      {!!records.length && (
        <details className="panel">
          <summary>Mes préparations et mes essais</summary>
          <ul>
            {records.map((a) => (
              <li key={a.id}>
                {frenchDate(a.createdAt)} ·{" "}
                {a.details.action === "prepare"
                  ? "Préparation"
                  : report(a.details.help)}
              </li>
            ))}
          </ul>
        </details>
      )}
      <Link className="secondary" href={base + "/programme/" + card.objectifId}>
        Revoir l’objectif · {objectiveLabel(card.objectifId)}
      </Link>
    </div>
  );
}
