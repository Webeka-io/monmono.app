import Link from "next/link";
import { notFound } from "next/navigation";
import { ExercisePlayer, Film } from "@/components/ExercisePlayer";
import { publicExercises } from "@/lib/catalog";
import { identity } from "@/lib/server";
import styles from "./defis.module.css";

export const metadata = { title: "Défis gratuits de Paco | Mon Mono" };

export default async function Challenges({
  searchParams,
}: PageProps<"/defis">) {
  const { exercice = "cycliste" } = await searchParams;
  if (
    exercice !== "cycliste" &&
    exercice !== "examen" &&
    exercice !== "chiffre" &&
    exercice !== "film"
  )
    notFound();
  const exercise = publicExercises.find(
    (item) => item.id === exercice && item.status === "published",
  );
  if (!exercise && exercice !== "film") notFound();
  const me = await identity().catch(() => null);
  return (
    <main className={`student standalone stack ${styles.challenges}`}>
      <Link href="/" className="link">
        ← Accueil Mon Mono
      </Link>
      <h1>Défis gratuits de Paco</h1>
      <nav className="row" aria-label="Défis gratuits">
        <Link
          href="/defis"
          aria-current={exercice === "cycliste" ? "page" : undefined}
        >
          Le défi
        </Link>
        <Link
          href="/defis?exercice=examen"
          aria-current={exercice === "examen" ? "page" : undefined}
        >
          À l’examen
        </Link>
        <Link
          href="/defis?exercice=chiffre"
          aria-current={exercice === "chiffre" ? "page" : undefined}
        >
          Le chiffre
        </Link>
      </nav>
      <section className="panel stack" aria-labelledby="exercise-title">
        {exercise ? (
          <ExercisePlayer
            key={exercice}
            exercise={exercise}
            guest
            connected={!!me}
          />
        ) : (
          <Film />
        )}
      </section>
      {exercice === "film" && (
        <Link className="secondary" href="/defis">
          Rejouer
        </Link>
      )}
    </main>
  );
}
