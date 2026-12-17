import { progressSummary } from "@/lib/v2/coaching-server";
import Progression from "./Progress";

export default async function ProgressPage() {
  return <Progression initial={await progressSummary()} />;
}
