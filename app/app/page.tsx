import { Suspense } from "react";
import CoachingHome from "./CoachingHome";

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Ouverture de ton espace…</p>}>
      <CoachingHome />
    </Suspense>
  );
}
