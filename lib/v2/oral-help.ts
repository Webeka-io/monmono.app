// Server-only prompts. Neither a correction nor a generated first-aid instruction.
export const oralHelp: Record<string, [string, string]> = {
  "vi-01": [
    "Quel effet tes phares peuvent-ils avoir sur un conducteur en face ?",
    "Imagine un coffre très chargé. Dans quelle direction pointe le faisceau ?",
  ],
  "vi-03": [
    "À quoi sert la position nuit de ce rétroviseur ?",
    "Pense au reflet des phares dans tes yeux.",
  ],
  "vi-05": [
    "Qu’est-ce qui te ferait changer les balais en regardant le pare-brise ?",
    "Regarde le verre juste après leur passage.",
  ],
  "vi-07": [
    "En plus du gilet, quel objet de signalisation faut-il avoir à bord ?",
    "Pense à l’objet qui prévient les autres conducteurs en amont d’un danger.",
  ],
  "vi-09": [
    "Avant de remplir le réservoir, à quoi fais-tu attention à la station ?",
    "Pense à ta voiture et aux objets que tu pourrais avoir à la main.",
  ],
  "vi-13": [
    "Que verras-tu moins bien si le dégivrage arrière ne marche plus ?",
    "Imagine une voiture restée dehors une nuit d’hiver.",
  ],
  "vi-15": [
    "Où et quand mesurerais-tu le niveau d’huile ?",
    "Pense à la pente du sol et à l’état du moteur.",
  ],
  "vi-17": [
    "Quel est le seuil interdit d’alcool dans le sang avec un permis probatoire ?",
    "Donne une valeur et son unité. Distingue le sang de l’air expiré.",
  ],
  "vi-19": [
    "Qu’est-ce qu’un bon réglage du volant change pour toi ? Cite deux avantages.",
    "Imagine le volant trop près de toi ou trop haut.",
  ],
  "vi-21": [
    "En plus de l’orientation des aérateurs, quels réglages peux-tu modifier pour désembuer ?",
    "Regarde les autres commandes de la ventilation. Donne deux possibilités.",
  ],
  "vi-23": [
    "À l’arrêt, qu’est-ce qui peut décharger la batterie ?",
    "Pense à ce qui continue de fonctionner quand tu quittes la voiture.",
  ],
  "vi-25": [
    "Que peut-il arriver aux freins si tu roules avec le frein de stationnement encore un peu serré ?",
    "Deux surfaces frottent pendant le trajet. Quelle conséquence ?",
  ],
  "vi-27": [
    "Si ce témoin reste allumé et que la température monte, que risque le moteur ?",
    "Imagine que le refroidissement ne suffise plus.",
  ],
  "vi-29": [
    "Quelle fonction empêche les enfants d’ouvrir les portes arrière de l’intérieur ?",
    "Distingue cette fonction du verrouillage centralisé.",
  ],
  "vi-31": [
    "Quand les feux de détresse sont-ils utiles pour prévenir les autres ?",
    "Cherche un exemple à l’arrêt et un autre en circulation.",
  ],
  "vi-33": [
    "Quel geste peut interrompre le régulateur sans toucher à ses boutons ?",
    "Pense aux commandes sous tes pieds, même en boîte automatique.",
  ],
  "vi-35": [
    "Dans quelle circonstance peux-tu utiliser l’avertisseur sonore en ville le jour ?",
    "Distingue l’urgence de l’impatience.",
  ],
  "vi-37": [
    "Avec un siège dos à la route devant, que vérifier du côté passager ?",
    "Quel équipement se déploie lors d’un choc ?",
  ],
  "vi-39": [
    "En règle générale, à partir de quel âge peut-on s’installer devant ?",
    "Pense à l’âge de l’enfant, puis à sa protection.",
  ],
  "vi-41": [
    "Avec seulement de la forte pluie, peux-tu allumer le feu arrière de brouillard ?",
    "Les règles des feux avant et arrière sont-elles identiques ?",
  ],
  "vi-45": [
    "Dans un choc par l’arrière, que protège l’appuie-tête ?",
    "Imagine le mouvement de ta tête par rapport au buste.",
  ],
  "vi-47": [
    "Que peuvent signaler un voyant rouge et un voyant orange ?",
    "Pense au niveau d’urgence et au rôle du dessin.",
  ],
  "vi-49": [
    "Si tu laisses le recyclage actif, qu’est-ce qui peut gêner ta vue ?",
    "Que devient l’humidité de l’air dans l’habitacle ?",
  ],
  "vi-51": [
    "Que peut ressentir la personne en face si tu la croises en pleins phares ?",
    "Mets-toi à sa place et pense à ce qu’elle peut voir.",
  ],
  "vi-53": [
    "Quel délai retient-on habituellement pour transmettre un constat ?",
    "Précise le type de jours et où vérifier ton propre délai.",
  ],
  "vi-57": [
    "Que fait le limiteur avec la vitesse que tu as choisie ?",
    "Compare un plafond à une vitesse de croisière.",
  ],
  "vi-59": [
    "Que peux-tu activer pour enlever la buée à l’intérieur de la vitre arrière ?",
    "L’essuie-glace ne travaille qu’à l’extérieur.",
  ],
  "vi-61": [
    "Un siège enfant convient-il forcément à toute fixation ISOFIX ?",
    "Pense au modèle du siège et à sa place dans la voiture.",
  ],
  "vi-63": [
    "Quand vérifies-tu la pression sans attendre un voyant ?",
    "Pense à la fréquence habituelle et aux départs en vacances.",
  ],
  "vi-75": [
    "Avant de rajouter de l’huile, comment dois-tu trouver la voiture et le moteur ?",
    "Pense au lieu choisi et à la température.",
  ],
  "ve-02": [
    "Pourquoi choisir un lave-glace prévu pour l’hiver ?",
    "Imagine de très basses températures.",
  ],
  "ve-04": [
    "Cite une source fiable de la pression préconisée pour cette voiture.",
    "Où le constructeur donne-t-il ses recommandations ? Un exemple suffit.",
  ],
  "ve-06": [
    "Derrière le porte-vélos, qu’est-ce qui doit rester visible ?",
    "Pense à l’identification du véhicule et aux signaux envoyés aux autres.",
  ],
  "ve-08": [
    "Si ce liquide manque, quel risque rencontres-tu au volant ?",
    "À quelle pédale correspond ce circuit ?",
  ],
  "ve-10": [
    "Que change un mauvais essuyage du pare-brise sous la pluie ?",
    "Imagine devoir repérer un piéton derrière les traces.",
  ],
  "ve-12": [
    "Pourquoi l’ouverture de ce réservoir à chaud est-elle dangereuse ?",
    "Pense à la température et à la pression du circuit.",
  ],
  "ve-14": [
    "Que peut révéler un clignotement beaucoup plus rapide qu’avant ?",
    "Pense aux indicateurs visibles depuis l’extérieur.",
  ],
  "ve-16": [
    "Parmi pluie, neige ou brouillard, quels cas permettent ce feu arrière ?",
    "Vérifie que tu parles bien du feu arrière.",
  ],
  "ve-18": [
    "Quand faut-il prévenir les véhicules derrière avec ces feux ?",
    "Pense à un véhicule immobilisé, puis à une file en mouvement.",
  ],
  "ve-20": [
    "À quoi peut servir un appel de phares de nuit ?",
    "Donne un exemple utile à un autre usager.",
  ],
  "ve-22": [
    "Que peut-il arriver au moteur si le niveau d’huile est trop bas ?",
    "À quoi sert l’huile entre les pièces en mouvement ?",
  ],
  "ve-24": [
    "Que peut proposer un professionnel pour une batterie à plat ?",
    "Pense à la source d’énergie nécessaire pour redémarrer.",
  ],
  "ve-26": [
    "Explique le risque d’un phare réglé trop haut, puis trop bas.",
    "Distingue ta vue de celle des personnes en face.",
  ],
  "ve-28": [
    "Comment ces dispositifs rendent-ils service même à l’arrêt la nuit ?",
    "Imagine le passage d’une autre voiture avec ses phares.",
  ],
  "ve-30": [
    "À quelle distance minimale voit-on ces feux de nuit par temps clair ?",
    "Précise bien l’unité de distance.",
  ],
  "ve-32": [
    "Lors d’un aquaplanage, qu’y a-t-il entre le pneu et la chaussée et que perds-tu ?",
    "Pense au contact de la gomme avec le sol.",
  ],
  "ve-34": [
    "Au moment de remplir le réservoir, quels réflexes as-tu ?",
    "Pense à trois éléments, le moteur, la cigarette et le téléphone.",
  ],
  "ve-36": [
    "Qu’arrive-t-il aux pièces du moteur si l’huile vient à manquer ?",
    "Imagine les pièces mécaniques qui frottent.",
  ],
  "ve-38": [
    "Quand dois-tu vérifier la pression au quotidien et pour les vacances ?",
    "Cherche un intervalle et un moment particulier.",
  ],
  "ve-40": [
    "Au contrôle technique, que se passe-t-il si la plaque arrière n’est plus du tout éclairée ?",
    "Distingue une panne totale d’une anomalie partielle.",
  ],
  "ve-42": [
    "Avec la sécurité enfant, peut-on encore ouvrir de l’extérieur si la voiture est déverrouillée ?",
    "Compare les deux poignées de la porte.",
  ],
  "ve-44": [
    "À quoi servent les feux de recul pour toi et pour les autres ?",
    "Pense à la vue de nuit et à ton intention de déplacement.",
  ],
  "ve-46": [
    "Si tes feux stop ne s’allument plus, quel danger pour la voiture derrière ?",
    "Que saura son conducteur de ce que tu fais ?",
  ],
  "ve-48": [
    "Que risques-tu si le capot se lève pendant que tu roules ?",
    "Imagine la place qu’il prend devant toi.",
  ],
  "ve-50": [
    "Qu’est-ce qui te gêne sur la route quand le lave-glace est vide ?",
    "Pense aux projections laissées par un camion.",
  ],
  "ve-52": [
    "Que changent les feux de jour pour la personne en face ?",
    "Fais la différence entre voir et être vu.",
  ],
  "ve-54": [
    "Faut-il aller poser le triangle à pied sur la bande d’arrêt d’urgence ?",
    "Imagine l’exposition à la circulation rapide.",
  ],
  "ve-56": [
    "Si un seul phare fonctionne, comment vois-tu la route et que peut croire la personne en face ?",
    "Quel véhicule plus étroit peut n’avoir qu’un feu ?",
  ],
  "ve-58": [
    "Comment la personne derrière peut-elle mal interpréter un seul feu arrière la nuit ?",
    "Pense à sa perception de la largeur de ton véhicule.",
  ],
  "ve-60": [
    "Une fois le coffre rempli, que faut-il contrôler sur les pneus et les feux ?",
    "Pense au poids porté à l’arrière et à l’inclinaison de la voiture.",
  ],
  "ve-62": [
    "Un sac sur la plage arrière te gêne comment, à allure stable puis si tu freines fort ?",
    "Pense au rétroviseur et aux objets libres dans l’habitacle.",
  ],
  "ve-64": [
    "À quoi sert le deuxième crochet du capot ?",
    "Imagine que le premier verrou lâche.",
  ],
  "ve-66": [
    "Si le lave-glace ne pulvérise plus, quel risque sur une route boueuse ?",
    "Imagine ce qu’il reste sur le pare-brise.",
  ],
  "ps-01": [
    "Après un accident, pourquoi protège-t-on les lieux et qui doit rester en sécurité ?",
    "Imagine l’arrivée d’autres usagers. Pense aussi au témoin.",
  ],
  "ps-02": [
    "Lors d’une alerte officielle, quelle est ta priorité et qui peut t’informer ?",
    "Distingue les messages fiables d’une rumeur.",
  ],
  "ps-03": [
    "Que remarques-tu dans la sirène au début et à la fin de l’alerte nationale ?",
    "Pense au rythme, aux durées et aux pauses.",
  ],
  "ps-04": [
    "Sur autoroute, quelles précisions aident à trouver l’endroit exact ?",
    "Deux chaussées peuvent se trouver au même niveau.",
  ],
  "ps-05": [
    "Pendant une formation, comment repère-t-on une respiration normale ?",
    "Pense aux sens mobilisés et au rythme.",
  ],
  "ps-06": [
    "Comment différencier une perte de connaissance d’un arrêt cardiaque suspecté ?",
    "Qu’est-ce qui distingue les deux situations au-delà de l’absence de réponse ?",
  ],
  "ps-07": [
    "Lors d’un dégagement exceptionnel, comment reconnaît-on un endroit sûr ?",
    "Qui pourrait encore être exposé au danger ?",
  ],
  "ps-08": [
    "Quel équipement faut-il avoir à portée de main et à quel moment le mettre ?",
    "Pense à la visibilité du conducteur au moment de sortir.",
  ],
  "ps-09": [
    "Qu’apporte une alerte rapide et précise aux équipes de secours ?",
    "Imagine les décisions qu’elles doivent prendre dès le premier appel.",
  ],
  "ps-10": [
    "Quels numéros pour le SAMU, les pompiers et les urgences européennes ?",
    "Associe chaque numéro à son service.",
  ],
  "ps-11": [
    "En formation, comment décrit-on la conduite à tenir en cas de saignement abondant sans objet dans la plaie ?",
    "Pense à la protection et à l’alerte. Reste dans le cadre de l’exercice.",
  ],
  "ps-13": [
    "Hors autoroute, où placer le triangle quand la voiture présente un danger et à quelle condition ?",
    "Pense à la visibilité, à la distance et à ta propre sécurité.",
  ],
  "ps-14": [
    "Dans quelles conditions un dégagement d’urgence est-il possible ?",
    "Pense à la situation de la personne et à l’accès.",
  ],
  "ps-15": [
    "Quelles précisions donner aux secours pour qu’ils puissent te joindre et intervenir ?",
    "Aide-les à comprendre la situation sans rien supposer.",
  ],
  "ps-16": [
    "Comment prévenir les secours sans ton téléphone portable ?",
    "Imagine les personnes et les équipements disponibles autour de toi.",
  ],
  "ps-17": [
    "En formation, quelles priorités cites-tu pour un arrêt cardiaque suspecté chez un adulte ?",
    "Pense à l’appel, au geste appris et au matériel.",
  ],
  "ps-18": [
    "Pourquoi déplacerait-on exceptionnellement une personne blessée ?",
    "Compare les risques de rester sur place et ceux d’un déplacement.",
  ],
  "ps-21": [
    "Quel est le but d’une alerte collective ?",
    "Pense à ce que les habitants doivent savoir puis faire.",
  ],
  "ps-22": [
    "Comment les autorités peuvent-elles prévenir et informer la population ?",
    "Pense aux signaux entendus dehors, aux médias et au téléphone.",
  ],
  "ps-23": [
    "Quel est l’âge minimum pour la formation PSC en France ?",
    "Il s’agit du PSC et non d’une initiation.",
  ],
  "ps-24": [
    "Pourquoi faut-il agir vite lors d’un arrêt cardiaque ?",
    "Pense à ce qui alimente les organes.",
  ],
  "ps-27": [
    "Pourquoi rester en ligne après avoir donné le lieu ?",
    "Que peut encore faire la personne qui reçoit l’appel ?",
  ],
  "ps-28": [
    "Quand peux-tu raccrocher après une alerte ?",
    "Qui sait si tous les renseignements ont été obtenus ?",
  ],
  "ps-29": [
    "En formation, comment cherches-tu une réponse de la personne ?",
    "Pense aux mots et aux gestes simples.",
  ],
  "ps-30": [
    "Quel risque entraîne l’obstruction des voies aériennes chez une personne inconsciente ?",
    "Pense aux fonctions vitales qui peuvent être touchées.",
  ],
  "ps-35": [
    "Qu’est-ce qui peut bloquer le passage de l’air chez une personne inconsciente ?",
    "Pense à la bouche et à la gorge.",
  ],
  "ps-36": [
    "Comment un DAE décide-t-il s’il faut un choc ?",
    "Pense à la phase d’analyse et à la sécurité des personnes présentes.",
  ],
  "ps-41": [
    "Comment décrirais-tu une hémorragie externe ?",
    "Pense à la quantité et à la durée.",
  ],
  "ps-42": [
    "Quelles conséquences peut avoir une perte importante de sang ?",
    "Pense au rôle du sang dans le corps.",
  ],
  "ps-43": [
    "Quels signes permettent de suspecter un arrêt cardiaque ?",
    "Décris les réactions de la personne et sa respiration.",
  ],
  "ps-44": [
    "Que fait un DAE et comment aide-t-il le témoin ?",
    "Distingue l’analyse, l’accompagnement et l’action éventuelle.",
  ],
  "ps-47": [
    "Qu’est-ce qui ne fonctionne plus correctement lors d’un arrêt cardiaque ?",
    "Pense au rôle du cœur pour les autres organes.",
  ],
  "ps-48": [
    "Sans intervention rapide, quelles conséquences peut avoir un arrêt cardiaque ?",
    "Pense aux organes les plus sensibles et au risque vital.",
  ],
};
