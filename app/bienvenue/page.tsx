import { bootstrap } from "@/lib/student-server";
import { StudentProvider } from "@/components/Student";
import Welcome from "./Welcome";
export default async function Page() {
  const initial = await bootstrap(true);
  return (
    <StudentProvider key={initial.userId} initial={initial} welcome>
      <Welcome />
    </StudentProvider>
  );
}
