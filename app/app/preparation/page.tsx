import { redirect } from "next/navigation";
import Preparation from "./Preparation";

export default async function PreparationPage({
  searchParams,
}: {
  searchParams: Promise<{ fiche?: string }>;
}) {
  if ((await searchParams).fiche !== "1") redirect("/app/paco?intent=preparer");
  return <Preparation />;
}
