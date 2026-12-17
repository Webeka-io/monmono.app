import { redirect } from "next/navigation";
import { authorize } from "@/lib/studio/admin";

// Role checks and redirects must be evaluated for the current session.
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const member = await authorize().catch(() => null);
  if (!member) redirect("/admin/studio-paco");
  return (
    <main
      style={{
        minHeight: "100dvh",
        background: "#091436",
        color: "#FFFAEE",
        padding: "12vh 8vw",
      }}
    >
      <h1>Administration Mon Mono</h1>
      <p>
        Votre rôle · {member.role === "admin" ? "Administrateur" : "Éditeur"}
      </p>
      <a
        style={{
          display: "inline-block",
          marginTop: 24,
          color: "#091436",
          background: "#42D9FE",
          padding: 18,
          borderRadius: 18,
          fontWeight: 700,
        }}
        href="/admin/studio-paco"
      >
        Studio Paco →
      </a>
      {member.role === "admin" && (
        <a
          style={{
            display: "inline-block",
            marginTop: 24,
            marginInlineStart: 16,
            padding: 18,
            color: "#091436",
            background: "#FFFAEE",
            borderRadius: 18,
            fontWeight: 700,
          }}
          href="/admin/rentabilite"
        >
          Rentabilité →
        </a>
      )}
    </main>
  );
}
