"""Non-graphic first-aid training cues and examination sequences."""

from paco_scenes import N, B, O, C, W, G, L, Y, R, math


def draw(
    *,
    obj,
    k,
    e,
    answer,
    p,
    t,
    d,
    box,
    dot,
    ring,
    line,
    word,
    stage,
    arrow,
    car,
    person,
    wheel,
    gauge,
    screen,
    tag,
    document,
    **kw
):
    if obj.startswith("exam"):
        key = obj[5:]
        if key in ["duree", "autonomie"]:
            stage("Temps de conduite" if key == "duree" else "Conduite autonome")
            dot(160, 202, 91, N)
            dot(160, 202, 78, C)
            for i in range(12):
                dot(
                    160 + 68 * math.cos(i * math.pi / 6),
                    202 + 68 * math.sin(i * math.pi / 6),
                    4,
                    N,
                )
            a = p * (25 if key == "duree" else 5) * math.pi / 30 if answer else p * 4.8
            line([(160, 202), (160 + 59 * math.sin(a), 202 - 59 * math.cos(a))], O, 6)
            if key == "duree":
                word(378, 159, "Épreuve")
                word(378, 191, "32 min" if answer else "?", N, 25)
                word(378, 240, "Conduite")
                word(378, 270, "≥ 25 min" if answer else "?", N, 24)
            else:
                line(
                    [
                        (280, 134),
                        (397, 134),
                        (397, 201),
                        (324, 201),
                        (324, 272),
                        (449, 272),
                    ],
                    N,
                    10,
                )
                dot(280, 134, 12, B)
                dot(449, 272, 12, O)
                if answer:
                    tag("Environ 5 min", 363, 204)
        elif key in ("oral", "points-oral"):
            stage("À l’arrêt" if key == "oral" else "Les points à l’oral")
            for j, label in enumerate(["Geste", "Sécurité", "Secours"]):
                x = 122 + 145 * j
                if p > j * 0.22:
                    box(x - 62, 130, 124, 138, N)
                    dot(x, 173, 27, O if key == "points-oral" and not j else B)
                    word(
                        x,
                        173,
                        (
                            ("1 pt" if key == "points-oral" else str(j + 1))
                            if answer
                            else "?"
                        ),
                        N,
                        19,
                    )
                    word(x, 232, label if answer else "• • •", W, 17)
        else:
            title, items = {
                "bilan": (
                    "Après l’épreuve",
                    ["Le contexte", "Mes décisions", "À retravailler"],
                ),
                "expression": (
                    "Mes propres mots",
                    ["Écouter", "Reformuler", "Expliquer l’idée"],
                ),
                "resultat": (
                    "Les critères",
                    [
                        "20 points minimum",
                        "Aucune erreur éliminatoire",
                        "Les deux conditions",
                    ],
                ),
            }[key]
            stage(title)
            document(
                "À retenir" if answer else "À ton avis ?",
                items if answer else ["Premier indice", "Deuxième indice", "?"],
            )
        return
    n = int(obj[-2:])
    themes = {
        3: "Un signal retentit",
        4: "Une panne sur autoroute",
        5: "Un doute sur le souffle",
        6: "Une personne immobile",
        7: "Un danger à proximité",
        8: "Avant de sortir",
        9: "Des secours en route",
        10: "Un appel urgent",
        11: "Une plaie accessible",
        13: "Hors autoroute",
        14: "Un passage à évaluer",
        15: "Au téléphone",
        16: "Portable déchargé",
        17: "Une urgence vitale",
        18: "Une menace immédiate",
        21: "Un message collectif",
        22: "Une information à vérifier",
        23: "Une formation au PSC",
        24: "Chaque seconde compte",
        27: "Le service pose une question",
        28: "À la fin de l’appel",
        29: "Auprès d’une victime",
        30: "Sur le dos",
        35: "Les voies respiratoires",
        36: "Le boîtier analyse",
        41: "Une perte de sang",
        42: "La circulation du sang",
        43: "Une respiration inhabituelle",
        44: "Un défibrillateur arrive",
        47: "Le rôle du cœur",
        48: "Le temps passe",
    }
    stage(e["title"] if answer else themes[n])
    if n == 3:
        line([(53, 206), (472, 206)], G, 2)
        for i in range(round(405 * p)):
            x = 59 + i
            if i % 137 < 115:
                line(
                    [
                        (x, 206),
                        (
                            x,
                            206
                            + math.sin(i * 0.68)
                            * (19 + 48 * math.sin((i % 137) * 0.026)),
                        ),
                    ],
                    N,
                    3,
                )
        if answer:
            tag("3 cycles  •  fin continue", 269, 276)
    elif n in (4, 7, 8, 13, 14, 18):
        box(38, 122, 456, 122, G, 6)
        for j in range(7):
            box(48 + 65 * j, 178, 35, 5, W, 2)
        car(345, 211, O, 1.57, 0.79)
        car(82 + 112 * p, 149, B, 1.57, 0.78)
        if n == 4:
            box(236, 98, 195, 37, N)
            word(333, 116, "A7     Lyon   →", W)
            if answer:
                tag("Repère et direction")
        elif n == 8:
            box(151, 133, 109, 117, Y)
            box(151, 206, 109, 13, W)
            d.polygon([(174, 132), (239, 132), (205, 172)], G)
            if answer:
                tag("Avant de sortir")
        elif n == 13:
            if answer:
                line([(151, 196), (128, 232), (174, 232), (151, 196)], R, 6)
                tag("30 m ou plus, si sans danger")
            else:
                word(150, 211, "?", W, 28)
        else:
            person(301, 242)
            ring(352, 212, 47 + 11 * math.sin(t * 9), O)
            if n == 14:
                box(231, 231, 53, 45, N)
            if n == 18:
                dot(391, 182, 13 + 17 * p, Y)
            if answer:
                tag(
                    {
                        7: "À l’abri du danger",
                        14: "Passage libre et sûr",
                        18: "Danger réel et immédiat",
                    }[n]
                )
    elif n in (9, 10, 15, 16, 21, 22, 23, 27, 28):
        cues = {
            9: ["Où ?", "Quoi ?", "Moyens adaptés"],
            10: ["15     SAMU", "18     Pompiers", "112     Urgence"],
            15: ["Numéro de rappel", "Lieu précis", "Événement"],
            16: ["Témoin", "Téléphone fixe", "Borne accessible"],
            21: ["Menace", "Population", "Consignes"],
            22: ["Sirènes", "Médias publics", "FR-Alert"],
            23: ["Formation PSC", "Dès 10 ans", "Vérifier la formation"],
            27: ["Rester en ligne", "Préciser", "Suivre les instructions"],
            28: ["Écouter", "Attendre le feu vert", "Puis raccrocher"],
        }[n]
        if n == 23:
            document("PSC", cues if answer else ["Inscription", "Âge minimum", "?"])
            return
        box(51, 109, 135, 187, N, 19)
        box(62, 124, 113, 143, W, 12)
        for j in range(8):
            h = 9 + 22 * abs(math.sin(j * 1.35 + t * 19))
            box(71 + 12 * j, 191 - h / 2, 7, h, B if j % 2 else N)
        dot(117, 239, 14, O if n == 28 else B)
        for i, text in enumerate(cues):
            if p > i * 0.25:
                box(205, 124 + i * 57, 281, 43, N if answer else W)
                word(
                    346,
                    145 + i * 57,
                    text if answer else ["•", "•  •", "•  •  •"][i],
                    W if answer else N,
                    17,
                    260,
                )
    elif n in (36, 44):
        box(70, 116, 181, 165, N, 22)
        box(87, 132, 147, 74, B)
        word(160, 169, "DAE", N, 29)
        dot(121, 243, 18, Y)
        dot(199, 243, 18, W)
        for j in range(3):
            d.arc(
                (197 - 15 * j, 139 - 20 * j, 279 + 40 * j, 248 + 20 * j),
                -35,
                35,
                fill=O,
                width=5,
            )
        word(407, 185, "Analyse" if n == 36 else "Guidage", N, 20)
        if answer:
            tag("Suivre les consignes du DAE")
    elif n in (24, 42, 47, 48):
        dot(266, 139, 32, G)
        box(207, 177, 116, 109, N, 28)
        dot(277, 213, 17 + 4 * math.sin(t * 33), R)
        for j in range(6):
            q = (t * 2 + j / 6) % 1
            dot(
                261 + 26 * math.sin(q * math.pi * 2),
                178 + 44 * math.cos(q * math.pi * 2),
                5,
                B,
            )
        if answer:
            tag(
                {
                    24: "Entretenir la circulation",
                    42: "Détresse vitale possible",
                    47: "Circulation inefficace",
                    48: "Oxygène indispensable",
                }[n],
                266,
                282,
            )
        if n == 48:
            ring(266, 139, 38 + 14 * p)
        if n == 42:
            arrow(347, 139, 347, 145 + 75 * p)
    else:
        dot(109, 196, 31, G)
        box(149, 163, 150, 65, N, 23)
        for y in (134, 237):
            box(153, y, 139, 21, G)
        for y in (166, 203):
            box(288, y, 152, 26, G)
        focus = {
            5: (196, 196),
            6: (106, 194),
            11: (262, 144),
            17: (213, 194),
            29: (158, 157),
            30: (138, 194),
            35: (129, 195),
            41: (240, 246),
            43: (193, 191),
        }[n]
        ring(*focus, 29 + 6 * math.sin(t * 10))
        if n in [5, 43]:
            line(
                [
                    (161, 191),
                    (181, 191),
                    (194, 191 - 14 * math.sin(t * 13)),
                    (210, 191),
                    (248, 191),
                ],
                B,
                4,
            )
        if n in (11, 41):
            box(focus[0] - 17, focus[1] - 13, 34, 26, W)
            line([(focus[0] - 8, focus[1]), (focus[0] + 8, focus[1])], O, 4)
        if n in (29, 6):
            word(94, 135, "Ça va ?", N, 17)
        if answer:
            tag(
                {
                    5: "Observer, écouter, sentir",
                    6: "Sans réponse, respiration normale",
                    11: "Compression directe protégée",
                    17: "Alerte, massage, DAE",
                    29: "Une question, un ordre simple",
                    30: "Surveiller la respiration",
                    35: "Risque d’obstruction",
                    41: "Perte abondante ou persistante",
                    43: "Absence de respiration normale",
                }[n],
                268,
                284,
            )
