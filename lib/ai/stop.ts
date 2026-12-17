export const parked =
  "Laisse ton téléphone de côté. Reprends cet échange une fois stationné en sécurité.";

const driving =
  /(?:je suis (?:en train de (?:conduire|rouler)|en pleine conduite|au volant|sur (?:la route|l'autoroute))|je (?:conduis|roule)(?:[.!?,…]|$| (?:la\b|sur |actuellement|maintenant|en ce moment|et |encore|a (?:l'instant|\d)|une voiture|ma voiture|au moment|en direct|dans la circulation))|(?:la|actuellement|maintenant|en ce moment)[, ]+je (?:conduis|roule)|j'ecris en conduisant|i(?:'m| am) driving)/;

const emergency =
  /je viens (?:d.avoir|d.assister a|d.etre temoin d.un|de voir) (?:un |l.)?accident|urgence reelle|c.est une urgence|au secours|accident en (?:cours|direct)|il y a (?:eu )?un accident|je suis (?:blesse|sur (?:les lieux|place)|en danger)|quelqu.un (?:est blesse|vient de (?:tomber|perdre connaissance)|saigne)|(?:il|elle|mon ami|ma mere|mon pere|un homme|une femme|une personne) (?:ne respire (?:pas|plus)|saigne|est inconscient)|(?:ici|devant moi|maintenant|a l.instant).*(?:victime|saigne|accident|inconscient|respire plus)|(?:victime|saigne|accident|inconscient|respire plus).*(?:ici|devant moi|maintenant|a l.instant)/;
export function fold(text: string) {
  return text
    .normalize("NFKC")
    .replace(/\p{Cf}/gu, "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replaceAll("œ", "oe")
    .replaceAll("’", "'")
    .replace(/\s+/gu, " ")
    .trim();
}

export function stopNotice(text: string): {
  text: string;
  emergency?: boolean;
  source?: { id: string; url: string };
  stop: true;
} | null {
  const clean = fold(text);
  if (emergency.test(clean))
    return {
      stop: true,
      emergency: true,
      text: "Si le danger est réel, mets-toi en sécurité et appelle tout de suite le 112 en France ou dans l’Union européenne. Si tu conduis, demande à un passager d’appeler ou arrête-toi en sécurité. Suis les consignes des secours. N’attends pas de réponse de Paco.",
      source: {
        id: "urgences",
        url: "https://www.service-public.gouv.fr/particuliers/vosdroits/F33954",
      },
    };
  if (driving.test(clean)) return { text: parked, stop: true };
  return null;
}
