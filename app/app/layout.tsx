import { bootstrap } from "@/lib/student-server";
import { StudentProvider } from "@/components/Student";
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initial = await bootstrap();
  return (
    <StudentProvider key={initial.userId} initial={initial}>
      {children}
    </StudentProvider>
  );
}
