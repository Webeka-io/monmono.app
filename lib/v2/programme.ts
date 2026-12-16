import "server-only";
import type { Profile } from "@/lib/model";
import { programme, type Situation } from "./catalogue";
import { adaptSituation } from "./programme-cases";

export { adaptSituation, practiceTip } from "./programme-cases";

export function activities(gearbox: Profile["gearbox"]): Situation[] {
  return programme().flatMap((block) =>
    block.objectifs.flatMap(({ variante, ...primary }) => [
      adaptSituation(primary, gearbox),
      adaptSituation(variante, gearbox),
    ]),
  );
}
