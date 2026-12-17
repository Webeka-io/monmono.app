"use client";
import { useState, useEffect } from "react";
import { useStudent } from "@/components/Student";
import type { StudentVideos, VideoCommand } from "@/lib/videos";

export async function command<T>(
  userId: string,
  body: VideoCommand,
): Promise<T> {
  const res = await fetch("/api/videos", {
    method: "POST",
    cache: "no-store",
    headers: { "content-type": "application/json", "x-student": userId },
    body: JSON.stringify(body),
    keepalive: body.action === "watch",
  });
  if (!res.ok)
    throw Error(
      res.status === 429
        ? "Limite atteinte. Réessaie un peu plus tard."
        : "La vidéo ou ta connexion est indisponible. Actualise la page.",
    );
  return res.json();
}

// Keep selections and permissions tied to the current session. A change of
// user, access level or gearbox hides the old catalogue before the next fetch.
export function useCatalogue(enabled = true) {
  const { userId, rights, data } = useStudent();
  const scope = [
    userId,
    rights.personalized,
    data.profile.ready,
    data.profile.gearbox,
  ].join("/");
  const [catalogue, set] = useState<{
    scope: string;
    rows: StudentVideos | null;
  }>();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    command<StudentVideos>(userId, { action: "catalogue" })
      .then((rows) => {
        if (active) set({ scope, rows });
      })
      .catch(() => {
        if (active) set({ scope, rows: null });
      });
    return () => {
      active = false;
    };
  }, [scope, userId, enabled]);
  return enabled && catalogue?.scope === scope ? catalogue.rows : undefined;
}
