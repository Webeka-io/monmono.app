import { redirect } from "next/navigation";

export default function LegacyLink() {
  redirect("/app/progression?tab=progression");
}
