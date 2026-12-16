"use client";
import { today } from "@/lib/model";
import { useStudent } from "./Student";
import Link from "next/link";
import { type Exercise, skillList, skills, type Skill } from "@/lib/catalog";
import { ChevronRight, Clock3 } from "lucide-react";
export function ThemePicker() {
  const { data, save, busy } = useStudent();
  return (
    <label className="picker">
      Thème
      <select
        disabled={busy}
        value={data.theme || ""}
        onChange={(e) =>
          save({
            ...data,
            themeDate: e.target.value ? today() : undefined,
            theme: (e.target.value || null) as Skill | null,
          })
        }
      >
        <option value="">Choix de Paco</option>
        {skillList(data.profile.gearbox).map((k) => (
          <option value={k} key={k}>
            {skills[k]}
          </option>
        ))}
      </select>
    </label>
  );
}
export function ExerciseCard({ exercise: x }: { exercise: Exercise }) {
  return (
    <Link className="exercise-card" href={"/app/entrainement/" + x.id}>
      <span>
        <small>
          <Clock3 size={15} /> {x.minutes} min ·{" "}
          {x.type === "video"
            ? "Défi vidéo"
            : x.type === "card"
              ? "Fiche"
              : x.type === "preparation"
                ? "Préparation"
                : "Quiz"}
        </small>
        <strong>{x.title}</strong>
      </span>
      <ChevronRight aria-hidden />
    </Link>
  );
}
