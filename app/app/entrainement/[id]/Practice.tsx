"use client";
import Link from "next/link";
import type { Exercise } from "@/lib/catalog";
import { ExercisePlayer } from "@/components/ExercisePlayer";
import { useStudent } from "@/components/Student";
export default function Practice({ exercise }: { exercise: Exercise }) {
  const { attempt } = useStudent();
  return (
    <div className="narrow stack">
      <Link className="link" href="/app/entrainement">
        ← Entraînement
      </Link>
      <section className="panel stack">
        <ExercisePlayer
          key={exercise.id}
          exercise={exercise}
          onAnswer={attempt}
        />
      </section>
      <Link className="secondary" href="/app/progression">
        Retour à mon suivi
      </Link>
    </div>
  );
}
