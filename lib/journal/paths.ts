// Le paramètre survit à la connexion, le fragment fait défiler jusqu’au suivi.
export function journalPath(date?: string, suivi = false) {
  const params = new URLSearchParams({ tab: "progression" });
  if (date) params.set("date", date);
  if (suivi) params.set("section", "suivi");
  return "/app/progression?" + params + (suivi ? "#suivi" : "");
}

export const suiviPath = journalPath(undefined, true);
