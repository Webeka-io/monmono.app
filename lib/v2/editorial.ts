import type { Item } from "./editorial-schema";

// Compléments documentaires de l’édition Mon Mono. Les originaux restent
// intacts et consultables dans la relecture. Aucun domaine ajouté à Paco.
const law = (id: string) =>
  "https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI0000" + id;
const order = (id: string) =>
  "https://www.legifrance.gouv.fr/loda/article_lc/LEGIARTI0000" + id;
const service = (id: string) =>
  "https://www.service-public.gouv.fr/particuliers/vosdroits/F" + id;
const psc = (page: number) =>
  "https://www.securite-civile.interieur.gouv.fr/sites/securitecivile/files/medias/documents/2026-07/References-techniques-nationales-PSC_juillet-2026.pdf#page=" +
  page;
const manual = (page: number) =>
  "https://www.user-manual.renault.com/sites/renault/files/GUI_NU_REN_HJBPH2_1466_5_0_LHD-RHD_PRNT-fr-FR.pdf#page=" +
  page;
const alert =
  "https://www.securite-civile.interieur.gouv.fr/reagir/comment-se-preparer-face-aux-risques/systeme-dalerte-des";
const pscPages: Record<string, number[]> = {
  "ps-01": [10],
  "ps-02": [9],
  "ps-03": [8],
  "ps-04": [11, 12],
  "ps-05": [27],
  "ps-06": [36, 26],
  "ps-07": [10],
  "ps-09": [11],
  "ps-10": [11],
  "ps-11": [15, 17],
  "ps-14": [10],
  "ps-15": [11, 12],
  "ps-16": [11],
  "ps-17": [27],
  "ps-18": [10],
  "ps-21": [8],
  "ps-22": [8, 9],
  "ps-24": [26, 30],
  "ps-27": [11],
  "ps-28": [11],
  "ps-29": [36],
  "ps-30": [36, 37],
  "ps-35": [36, 37],
  "ps-36": [33, 35],
  "ps-41": [15],
  "ps-42": [15, 26],
  "ps-43": [26],
  "ps-44": [35],
  "ps-47": [26],
  "ps-48": [26],
};

export const notes: Record<string, string> = {
  "mm-c2-1-s2": "La signalisation temporaire relève de R411-25.",
  "mm-c2-4-s2":
    "Le changement de direction à gauche relève de R415-4. Le lien du kit portait sur la droite.",
  "mm-c3-9-s2":
    "Correction de la référence du feu rouge. R412-30, version depuis le 12 décembre 2019.",
  "vi-09":
    "09 reprend uniquement le contrôle et la sécurité de 11. L’arrêté du 15 avril 2010 précise que le téléphone doit être éteint.",
  "ve-34":
    "La banque indique de ne pas téléphoner. L’arrêté du 15 avril 2010 précise que le téléphone doit être éteint.",
  "vi-17":
    "17 et 77. La banque évoque la présence de l’éthylotest. Service Public F19459 confirme que sa possession n’est plus obligatoire. F36485 confirme le seuil inclus de 0,2 g/l de sang en probatoire.",
  "vi-33":
    "Retenir le frein, exemple commun compatible avec une boîte automatique. Pas de consigne d’embrayage.",
  "vi-41":
    "41 reprend uniquement la vérification et la sécurité de 43. Pas de question sur l’attestation d’assurance.",
  "vi-53":
    "La banque indique cinq jours sans précision. L113-2, 4° et F2149 distinguent le minimum de cinq jours ouvrés du délai contractuel pour déclarer cet accident.",
  "ps-13":
    "Hors autoroute seulement. La sécurité de la personne prime sur toute distance.",
  "ps-18":
    "18 renvoie uniquement aux secours de 19. Aucun déplacement de routine après un choc.",
  "ps-22":
    "22, 58, 80, 97 et 98. La mention de l’ancienne application SAIP dans la banque est obsolète. Les sirènes SAIP restent en service. FR-Alert fonctionne sans application.",
  "ps-23":
    "Le seuil de dix ans pour le PSC concerne le public visé par l’habilitation de l’organisme. Arrêté du 15 juin 2024, version du 1er octobre 2026.",
  "ps-30":
    "Risque respiratoire seulement. La mise sur le côté n’est pas systématique après un choc. PSC, p. 36–37.",
  "ps-35":
    "Le mécanisme d’obstruction est distinct d’une conduite à tenir en cas de traumatisme. PSC, p. 36–37.",
  "ps-36":
    "59 renvoie vers les secours de 60. Reformulation autour de l’analyse et des indications du DAE.",
  "ve-30":
    "La visibilité par nuit claire est précisée séparément par R313-4 (avant) et R313-5 (arrière).",
  "ps-15":
    "Le PSC demande aussi le nombre de victimes en cas de victimes multiples. La question est limitée explicitement à une victime.",
  "ve-40":
    "La banque généralise la contre-visite à tout défaut. Arrêté du 18 juin 1991, annexe I, 4.7.1 b.1 (partielle, mineure) et b.2 (défectueuse, majeure), article 7 (contre-visite).",
  "ve-54":
    "La question exclut de s’exposer sur autoroute. Distinction entre présence du triangle à bord et mise en place.",
  "exam-autonomie":
    "L’expert donne les indications pendant l’épreuve. Article 20 pour le fractionnement.",
  "exam-points-oral":
    "Article 28. L’exception des trois points automatiques a pris fin le 31 décembre 2022.",
  "exam-manoeuvres":
    "L’article 25 en vigueur confie le choix de la marche arrière à l’expert. La mention d’une initiative du candidat dans le préambule du livret est dépassée.",
};

const complements: Record<string, string[]> = {
  "mm-c1-1-s1": [manual(136)],
  "mm-c1-1-s2": [manual(334)],
  "mm-c1-2-s1": [manual(69)],
  "mm-c1-6-s1": [manual(162), manual(163)],
  "mm-c1-6-s2": [manual(164)],
  "mm-c1-9-s1": [manual(294), manual(295)],
  "mm-c2-1-s2": [law("06842087")],
  "mm-c2-2-s1": [law("06842087")],
  "mm-c2-2-s2": [law("06842087")],
  "mm-c2-4-s2": [law("45025541"), law("50965688")],
  "mm-c3-9-s2": [law("39478725")],
  "mm-c4-4-s1": [psc(11), psc(12)],
  "mm-c4-4-s2": [psc(10), psc(11)],
  "mm-c4-6-s1": [manual(381), manual(382)],
  "vi-05": [manual(143)],
  "vi-09": [order("35650394"), manual(150), manual(118)],
  "vi-15": [manual(364), manual(127)],
  "vi-17": [service("36485/0"), service("19459")],
  "vi-23": [manual(371), manual(127)],
  "vi-25": [manual(127)],
  "vi-27": [manual(129)],
  "vi-29": [manual(56)],
  "vi-31": [law("06842278"), law("30582704"), manual(142)],
  "vi-35": [law("06842256"), manual(142)],
  "vi-37": [service("628"), manual(101)],
  "vi-39": [service("628"), manual(70)],
  "vi-41": [law("06842263"), manual(139)],
  "vi-45": [manual(62)],
  "vi-51": [law("06842262"), manual(137)],
  "vi-53": [service("2149"), law("35731302")],
  "vi-59": [manual(147)],
  "vi-63": [manual(379), manual(188)],
  "vi-75": [manual(127)],
  "ve-04": [manual(381)],
  "ve-16": [law("06842263"), manual(139)],
  "ve-18": [law("06842278"), law("30582704"), manual(142)],
  "ve-20": [law("06842258"), manual(142)],
  "ve-22": [manual(364)],
  "ve-28": [law("39278008")],
  "ve-26": [manual(140)],
  "ve-30": [law("50678242"), law("51682590")],
  "ve-32": [manual(379)],
  "ve-34": [order("35650394"), manual(149), manual(150)],
  "ve-36": [manual(365)],
  "ve-38": [manual(381), manual(382)],
  "ve-40": [order("53003556"), order("34159611")],
  "ve-44": [law("06841638")],
  "ve-46": [law("50678264")],
  "ve-50": [manual(370), manual(146)],
  "ve-52": [law("32401290"), manual(136)],
  "ve-54": [service("19459")],
  "ve-56": [law("42266177"), manual(403)],
  "ve-58": [law("51682590"), manual(404)],
  "ve-60": [manual(381), manual(60)],
  "ve-62": [manual(60)],
  "ve-66": [manual(370), manual(146)],
  "ps-02": [alert],
  "ps-03": [alert],
  "ps-08": [service("19459"), law("30582704")],
  "ps-10": [service("33954")],
  "ps-13": [service("19459"), law("30582704")],
  "ps-21": [alert],
  "ps-22": [alert],
  "ps-23": [order("54606901")],
  "exam-duree": [order("35825917")],
  "exam-autonomie": [order("21901067")],
  "exam-oral": [order("44404590")],
  "exam-points-oral": [order("45902421")],
  "exam-expression": [order("45902421")],
  "exam-manoeuvres": [order("29209267")],
  "exam-resultat": [order("21901121")],
  "exam-bilan": [order("21901121")],
};
const replaceSources = new Set([
  "vi-09",
  "vi-35",
  "vi-37",
  "vi-39",
  "vi-41",
  "vi-51",
  "ve-16",
  "ve-20",
  "ve-34",
  "ve-40",
  "mm-c2-1-s2",
  "mm-c2-4-s2",
  "mm-c3-9-s2",
  "vi-17",
  "vi-31",
  "vi-53",
  "ve-18",
  "ve-30",
  "ve-46",
  "ve-50",
  "ve-52",
  "ve-54",
  "ve-56",
  "ve-58",
  "ve-66",
]);

export function reviewed(item: Item): Item {
  if (item.kind === "serie") return item;
  if (item.kind === "manoeuvre")
    return { ...item, data: { ...item.data, source: order("29209267") } };
  const id = item.kind === "situation" ? item.data.exerciceId : item.data.id;
  const sources = [
    ...(pscPages[id] ?? []).map(psc),
    ...(complements[id] ?? []),
  ];
  if (!replaceSources.has(id) && (item.kind !== "secours" || id === "ps-23"))
    sources.push(...item.data.sources);
  if (item.kind === "secours") {
    if (id === "ps-15")
      return {
        ...item,
        data: {
          ...item.data,
          sources,
          question:
            "Dans un exercice avec une seule victime, quelles trois informations permettent aux secours de te rappeler et d’intervenir ?",
        },
      };
    if (id === "ps-22")
      return {
        ...item,
        data: {
          ...item.data,
          sources,
          attendus: [
            "Les sirènes du SAIP et les médias publics, notamment radio et télévision, relaient l’alerte.",
            "FR-Alert complète ces canaux sur les téléphones compatibles situés dans la zone, sans application à installer. L’ancienne application SAIP n’est plus utilisée.",
          ],
        },
      };
    return { ...item, data: { ...item.data, sources } };
  }
  if (item.kind === "vehicule") {
    const data = { ...item.data, sources };
    if (id === "vi-09" || id === "ve-34")
      data.attendus = [
        data.attendus[0],
        data.attendus[1],
        "Éteindre et ranger le téléphone avant le remplissage.",
      ];
    if (id === "ve-40") {
      data.attendus = [
        "Une panne totale de l’éclairage de plaque est une défaillance majeure. Elle impose une contre-visite. Une source lumineuse seulement partiellement défectueuse est classée mineure.",
      ];
      data.vigilance =
        "Le point 4.7.1 distingue l’éclairage totalement défectueux d’une source lumineuse partiellement défectueuse, classée mineure.";
    }
    if (id === "vi-17")
      data.vigilance =
        "L’éthylotest personnel est facultatif dans une voiture ordinaire.";
    if (id === "vi-33")
      data.attendus = [
        "Appuyer sur la pédale de frein met le régulateur en veille.",
      ];
    if (id === "vi-53") {
      data.attendus = [
        "Le délai habituel est de cinq jours ouvrés. Préviens ton assureur dès que tu as connaissance de l’accident. Le délai de déclaration prévu par ton contrat peut être plus long, sans être inférieur à cinq jours ouvrés.",
      ];
      data.vigilance = "Vérifie le délai dans ton contrat.";
    }
    return { ...item, data };
  }
  if (item.kind === "situation")
    return { ...item, data: { ...item.data, sources } };
  if (id === "exam-autonomie")
    return {
      ...item,
      data: {
        ...item.data,
        sources,
        question:
          "Que se passe-t-il quand l’expert me demande de conduire en autonomie ?",
      },
    };
  return { ...item, data: { ...item.data, sources } };
}
