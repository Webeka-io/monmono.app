function reference(url: string) {
  const source = new URL(url);
  const code = source.pathname.split("/").filter(Boolean).at(-1);
  const page = source.hash.match(/^#page=(\d+)$/)?.[1];
  if (code === "LEGIARTI000031911477")
    return "Objectif du livret B · annexe III";
  if (source.hostname === "www.user-manual.renault.com")
    return (
      "Notice Renault · exemple propre au véhicule" +
      (page ? ", p. " + page : "")
    );
  if (source.hostname === "www.securite-civile.interieur.gouv.fr")
    return "Sécurité civile" + (page ? " · p. " + page : "");
  if (source.hostname === "www.legifrance.gouv.fr")
    return "Légifrance · " + code;
  return source.hostname.replace(/^www\./, "");
}

export function Sources({ urls }: { urls: string[] }) {
  return (
    <details>
      <summary>Sources</summary>
      <ul>
        {urls.map((url) => (
          <li key={url}>
            <a href={url} target="_blank" rel="noopener noreferrer">
              {reference(url)}
            </a>
          </li>
        ))}
      </ul>
      <small>Formulation Mon Mono.</small>
    </details>
  );
}
