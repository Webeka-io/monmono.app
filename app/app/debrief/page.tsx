import { edition } from "@/lib/v2/catalogue";
import Debrief from "./Debrief";

export default async function DebriefPage({
  searchParams,
}: {
  searchParams: Promise<{ objectif?: string | string[] }>;
}) {
  const { objectif } = await searchParams;
  return (
    <Debrief
      edition={edition}
      requested={typeof objectif === "string" ? objectif : null}
    />
  );
}
