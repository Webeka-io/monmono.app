import { exercises, type Exercise } from "./catalog";
import { canPractice, type Plan } from "./billing/policy";
import { today, type Profile } from "./model";
export const publicIds = ["cycliste", "examen", "chiffre"];
export function daily(date = today()) {
  const list = exercises.filter(
    (x) =>
      x.status === "published" &&
      !publicIds.includes(x.id) &&
      x.gearbox === "all" &&
      x.skill !== "examen",
  );
  return list[Math.floor(Date.parse(date) / 86400000) % list.length];
}
export function available(
  x: Pick<Exercise, "status" | "id" | "gearbox">,
  plan: Plan,
  profile: Profile,
  date = today(),
) {
  return (
    x.status === "published" &&
    (x.gearbox === "all" || profile.gearbox === x.gearbox) &&
    canPractice(plan, x.id, daily(date).id, publicIds)
  );
}
