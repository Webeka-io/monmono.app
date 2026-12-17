import { bootstrap } from "@/lib/student-server";
import { StudentProvider } from "@/components/Student";
import Welcome from "./Welcome";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const premium = (await searchParams).next === "/premium";
  const initial = await bootstrap(true);
  return (
    <StudentProvider key={initial.userId} initial={initial} welcome>
      <Welcome premium={premium} />
    </StudentProvider>
  );
}
