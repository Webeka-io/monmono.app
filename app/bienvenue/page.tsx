import { bootstrap } from "@/lib/student-server";
import { StudentProvider } from "@/components/Student";
import Welcome from "./Welcome";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const destination =
    next === "/premium" || next === "/app/paco" ? next : "/app";
  const initial = await bootstrap(true);
  return (
    <StudentProvider key={initial.userId} initial={initial} welcome>
      <Welcome destination={destination} />
    </StudentProvider>
  );
}
