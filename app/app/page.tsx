import { homeSummary } from "@/lib/v2/coaching-server";
import CoachingHome from "./CoachingHome";
export default async function Home() {
  return <CoachingHome initial={await homeSummary()} />;
}
