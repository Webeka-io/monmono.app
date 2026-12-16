import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { frenchDate, today } from "@/lib/model";
import { oral } from "@/lib/v2/catalogue";
import { needsReview } from "@/lib/v2/oral";
import { activities } from "@/lib/v2/programme";
import { reviewQueue, type ReviewItem } from "@/lib/v2/programme-errors";
import { Access, Header, base, training } from "../programme/Training";
import { Reminders } from "./Reminders";

export default async function Errors() {
  const student = await training();
  const title = <Header title="Mes erreurs" />;
  if (!student.allowed || !student.practice)
    return (
      <>
        {title}
        <Access allowed={student.allowed} />
      </>
    );
  const { attempts, days } = student.practice;
  const visible = new Map<string, ReviewItem>();
  for (const item of activities(student.data.profile.gearbox))
    visible.set(item.exerciceId, {
      title: item.titre,
      href: base + "/programme/" + item.id + "?exercice=" + item.exerciceId,
    });
  for (const item of needsReview(student.practice, oral()))
    visible.set(item.id, {
      title: item.label,
      href: base + "/oral?notion=" + encodeURIComponent(item.id),
    });
  const queue = reviewQueue(student.practice, visible, days.length > 0);
  const day = today();
  const due = queue.filter((item) => item.due && item.due <= day);
  const upcoming = queue.filter((item) => !item.due || item.due > day);
  const groups = [
    { title: "À revoir aujourd’hui", items: due },
    {
      title: days.length ? "À consolider" : "Mes révisions libres",
      items: upcoming,
    },
  ];
  return (
    <div className="stack">
      {title}
      <p>
        {days.length
          ? "À chaque échéance, réponds sans aide pour passer au rappel suivant. Une nouvelle erreur relance le premier délai."
          : "Tes rappels sont en pause. Tu peux reprendre les notions quand tu veux."}
      </p>
      {!queue.length && (
        <div className="quote">
          <b>Rien à revoir pour le moment</b>Retrouve ici les erreurs du
          programme et des questions de l’examen disponibles à la révision.
        </div>
      )}
      {groups.map(
        (group) =>
          !!group.items.length && (
            <section className="stack" key={group.title}>
              <h2>
                {group.title} · {group.items.length}
              </h2>
              {group.items.map((item) => (
                <div key={item.itemId}>
                  <Link
                    className="exercise-card"
                    href={item.href}
                    prefetch={false}
                  >
                    <div>
                      <small>
                        {item.kind === "programme"
                          ? "Programme"
                          : "Questions de l’examen"}
                        {item.due &&
                          " · Rappel " +
                            (item.level + 1) +
                            " le " +
                            frenchDate(item.due)}
                      </small>
                      <strong>{item.title}</strong>
                    </div>
                    <ChevronRight size={20} aria-hidden />
                  </Link>
                  <details>
                    <summary>
                      {item.corrected
                        ? "Déjà corrigé, à consolider"
                        : "À retravailler"}{" "}
                      · Mes essais
                    </summary>
                    <ul>
                      {attempts
                        .filter((a) => a.itemId === item.itemId)
                        .map((a) => (
                          <li key={a.id}>
                            {frenchDate(a.createdAt)} ·{" "}
                            {a.correct === null
                              ? "À vérifier"
                              : a.correct
                                ? "Réussi"
                                : "À revoir"}
                            {a.assisted ? " avec aide" : ""}{" "}
                            <small>v{a.version}</small>
                          </li>
                        ))}
                    </ul>
                  </details>
                </div>
              ))}
            </section>
          ),
      )}
      <Reminders days={days} />
      <div className="fields">
        <Link href={base + "/programme"} className="secondary">
          Mon programme
        </Link>
        <Link href={base + "/oral"} className="secondary">
          Questions de l’examen
        </Link>
      </div>
    </div>
  );
}
