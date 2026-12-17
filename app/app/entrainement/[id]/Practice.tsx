"use client";
import { ActivityVideo } from "@/components/ActivityVideo";
import Link from "next/link";
import { suiviPath } from "@/lib/journal/paths";
import type { Exercise } from "@/lib/catalog";
import { ExercisePlayer } from "@/components/ExercisePlayer";
import { useStudent } from "@/components/Student";
import { CallButton } from "@/components/vocal/CallButton";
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
          afterCorrection={(answer) => (
            <>
              <ActivityVideo kind="exercise" id={answer.exercise_id} />
              <CallButton
                label="Paco, explique-moi"
                target={{
                  mode: "exercise",
                  id: answer.exercise_id,
                  version: answer.version,
                  attemptId: answer.id,
                }}
              />
            </>
          )}
        />
        {exercise.type === "card" && (
          <ActivityVideo kind="exercise" id={exercise.id} />
        )}
      </section>
      <Link className="secondary" href={suiviPath}>
        Retour à mon suivi
      </Link>
    </div>
  );
}
