from paco_scenes import N, B, O, C, W, G, L, Y, R, math

# Neutral subjects in questions. Explanatory cues appear only on replay.
cues = {
    "vi-03": ("Phares dans le rétroviseur", "Atténuer le reflet"),
    "vi-05": ("Sous une averse", "Des traces persistantes"),
    "vi-07": ("En cas de panne", "Gilet et triangle"),
    "vi-09": ("À la station", "Couper le moteur"),
    "vi-13": ("Matin humide", "Voir derrière soi"),
    "vi-15": ("Avant le départ", "À froid, terrain plat"),
    "vi-17": ("Permis probatoire", "Zéro verre par prudence"),
    "vi-19": ("Position de conduite", "Aisance et visibilité"),
    "vi-21": ("Buée à l’avant", "Air et température"),
    "vi-23": ("Moteur coupé", "Consommation à l’arrêt"),
    "vi-25": ("Frein encore serré", "Échauffement"),
    "vi-27": ("Température en hausse", "Surchauffe"),
    "vi-29": ("Enfants à l’arrière", "Sécurité enfant"),
    "vi-31": ("La file ralentit", "Prévenir les autres"),
    "vi-33": ("Changer d’allure", "Reprendre la main"),
    "vi-35": ("En ville, de jour", "Danger immédiat"),
    "vi-37": ("Dos à la route", "Airbag avant désactivé"),
    "vi-39": ("Place avant", "10 ans, hors dérogations"),
    "vi-41": ("Sous la pluie", "Pas sous la pluie seule"),
    "vi-45": ("Choc arrière", "Soutenir la tête"),
    "vi-47": ("Deux couleurs", "Comparer les alertes"),
    "vi-49": ("Air en circuit fermé", "Risque de buée"),
    "vi-51": ("Croisement de nuit", "Éviter l’éblouissement"),
    "vi-53": ("Après un accident", "Vérifier le contrat"),
    "vi-57": ("Allure programmée", "Limiter la vitesse"),
    "vi-59": ("Vitre arrière embuée", "Désembuer la vitre"),
    "vi-61": ("Choisir un siège", "Vérifier la compatibilité"),
    "vi-63": ("Suivi de la pression", "Contrôle régulier"),
    "vi-75": ("Faire l’appoint", "Respecter les repères"),
    "ve-04": ("Pression recommandée", "Consulter la notice"),
    "ve-06": ("Vélos chargés", "Plaque et feux visibles"),
    "ve-08": ("Niveau sous le minimum", "Freinage compromis"),
    "ve-10": ("Balais sous la pluie", "Visibilité réduite"),
    "ve-12": ("Retour de trajet", "Risque de brûlure"),
    "ve-14": ("Clignotement accéléré", "Contrôler les lampes"),
    "ve-16": ("Quelle météo ?", "Brouillard ou neige"),
    "ve-18": ("Un obstacle devant", "Avertir la file"),
    "ve-20": ("Sur la route de nuit", "Signaler un danger"),
    "ve-22": ("Huile insuffisante", "Risque de casse"),
    "ve-24": ("Batterie à plat", "Assistance au démarrage"),
    "ve-26": ("Orientation du faisceau", "Voir sans éblouir"),
    "ve-28": ("Stationnement de nuit", "Réfléchir la lumière"),
    "ve-30": ("Nuit claire", "Au moins 150 m"),
    "ve-32": ("Chaussée inondée", "Perte d’adhérence"),
    "ve-34": ("Faire le plein", "Pas de flamme ni d’appel"),
    "ve-36": ("Manque d’huile", "Lubrification insuffisante"),
    "ve-38": ("Avant les vacances", "Vérifier la pression"),
    "ve-40": ("Plaque dans le noir", "Contrôle technique"),
    "ve-42": ("Ouverture de l’extérieur", "Accès extérieur conservé"),
    "ve-44": ("Manœuvre de nuit", "Éclairer et avertir"),
    "ve-46": ("Dans une file", "Risque de collision"),
    "ve-48": ("Capot mal fermé", "Vue masquée"),
    "ve-50": ("Réservoir vide", "Pare-brise sale"),
    "ve-52": ("En pleine journée", "Être mieux repéré"),
    "ve-54": ("Autoroute", "Ne pas s’exposer"),
    "ve-56": ("Un seul phare", "Confusion possible"),
    "ve-58": ("Un seul feu arrière", "Largeur mal perçue"),
    "ve-60": ("Départ chargé", "Pression et éclairage"),
    "ve-62": ("Freinage brusque", "Risque de projection"),
    "ve-64": ("Deuxième retenue", "Éviter l’ouverture"),
    "ve-66": ("Projections sur la vitre", "Nettoyage impossible"),
}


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
    g = k.startswith("geste-")
    n = int(obj[-2:])
    v = obj.startswith("vi")
    stage(
        (e["title"] if answer else ("Habitacle" if v else "Tour du véhicule"))
        if g
        else cues[obj][answer]
    )
    if not g and obj in ("vi-09", "ve-34"):
        box(135, 123, 128, 165)
        box(148, 140, 102, 57, B)
        word(199, 166, "L", N, 25)
        line([(258, 159), (301, 182), (302, 254), (355, 254), (355, 164)], N, 10)
        box(336, 135, 36, 64, O)
        if answer:
            tag("Contact coupé" if v else "Téléphone rangé")
    elif not g and obj in (
        "vi-53",
        "vi-17",
        "vi-39",
        "ve-04",
        "ve-38",
        "vi-63",
        "vi-61",
        "vi-47",
        "ve-16",
    ):
        choices = {
            "vi-53": ["Accident", "Contrat", "5 jours ouvrés en général"],
            "vi-17": ["Permis probatoire", "Alcoolémie", "Seuil de 0,2 g/L"],
            "vi-39": ["Place avant", "Hors dérogations", "Retenue adaptée"],
            "ve-04": ["Constructeur", "Charge", "Notice du véhicule"],
            "ve-38": ["Usage habituel", "Grand trajet", "Contrôle avant départ"],
            "vi-63": ["Témoin éteint", "Pneumatiques", "Une fois par mois"],
            "vi-61": ["Notice du siège", "Notice du véhicule", "Ancrages compatibles"],
            "vi-47": ["Rouge", "Orange", "Consulter la notice"],
            "ve-16": ["Pluie", "Brouillard", "Neige"],
        }[obj]
        document("À vérifier", choices if answer else choices[:2] + ["?"])
    elif obj in (
        "vi-05",
        "ve-10",
        "vi-13",
        "vi-21",
        "vi-49",
        "vi-59",
        "ve-66",
        "ve-50",
    ) or (not g and obj == "ve-48"):
        screen(
            obj in ("vi-05", "ve-10", "vi-59"),
            obj in ("vi-13", "vi-21", "vi-49", "vi-59"),
            obj in ("vi-13", "vi-59"),
        )
        if obj in ("ve-50", "ve-66"):
            if g:
                for x in (167, 348):
                    for j in (-1, 1):
                        line(
                            [
                                (x, 278),
                                (x + 18 * j, 262 - 44 * p),
                                (x + 57 * j, 251 - 96 * p),
                            ],
                            W,
                            5,
                        )
            else:
                for j in range(round(22 * p)):
                    dot(
                        95 + (j * 71) % 333,
                        139 + (j * 39) % 115,
                        7 + (j % 8),
                        "#855338",
                    )
        if obj == "ve-48":
            box(65, 274 - 148 * p, 398, 149 * p, G)
        if obj == "vi-21":
            for x in [173, 260, 347]:
                arrow(x, 278, x, 258 - 76 * p)
        if obj == "vi-49":
            d.arc((197, 141, 329, 258), 10, 20 + 320 * p, fill=N, width=7)
        if obj == "ve-10":
            line([(92, 168), (325, 202), (407, 190)], G, 6)
    elif obj in (
        "vi-03",
        "vi-51",
        "ve-26",
        "ve-20",
        "ve-28",
        "ve-30",
        "ve-52",
        "ve-56",
        "ve-58",
        "ve-44",
        "ve-18",
        "ve-14",
        "ve-16",
        "vi-41",
        "vi-47",
        "ve-46",
        "ve-06",
        "ve-40",
    ):
        dark = not g and obj not in ("ve-52", "ve-06", "ve-18", "ve-46", "ve-14")
        if dark:
            box(27, 102, 480, 199, N, 24)
        if obj == "vi-03":
            box(41, 138, 454, 119, G, 39)
        scale = 1 - 0.29 * p if obj == "ve-30" and not g else 1
        x = 267
        w = 280 * scale
        box(x - w * 0.4, 119, w * 0.8, 120, G, 35)
        box(x - w * 0.34, 133, w * 0.68, 44, B, 14)
        box(x - w / 2, 179, w, 85, G, 24)
        box(216, 221, 99, 29, W if obj != "ve-40" or answer else N)
        front = obj in ("vi-03", "vi-51", "ve-20", "ve-26", "ve-52", "ve-56")
        for sign in (-1, 1):
            lx = x + sign * w * 0.38
            on = (
                not (sign == 1 and not g and obj in ("ve-56", "ve-58", "ve-14"))
            ) and not (obj == "ve-46" and not g and not answer)
            col = W if front or obj == "ve-44" else R
            if obj in ("ve-14", "ve-18") and (obj == "ve-18" or sign > 0):
                col = O if int(t * (20 if not g else 10)) % 2 == 0 else N
            if front and on and (not g or p > 0.4):
                radius = 13 + int(16 * p) if not answer else 13
                dot(lx, 202, radius, Y)
                dot(lx, 202, radius - 6, W)
            box(lx - 20, 191, 40, 22, col if on else N)
            if obj == "ve-28":
                box(lx - 15, 240, 30, 9, Y if p > 0.6 else R)
        if obj == "ve-06" and not g:
            for xx in (157, 366):
                ring(xx, 202 + 48 * p, 44, N)
            line([(157, 202 + 48 * p), (253, 154 + 48 * p), (366, 202 + 48 * p)], N, 6)
        if obj == "ve-40" and g:
            box(227, 211, 79, 6, Y)
        if obj == "ve-44":
            arrow(267, 252, 267, 254 + 48 * p)
        if obj == "ve-26":
            line([(99, 157 - 44 * p), (429, 157 - 44 * p)], O, 5)
        if obj in ("vi-41", "ve-16"):
            for j in range(5):
                line([(60, 116 + j * 33), (146 + 67 * p, 116 + j * 33)], W, 5)
        if answer:
            ring(
                267 if obj in ("ve-06", "ve-40") else 267 + w * 0.38,
                234 if obj in ("ve-06", "ve-40") else 201,
                42,
            )
    elif obj in ("ve-32", "ve-38", "ve-04", "vi-63", "vi-25"):
        wheel(248, 196, 86)
        if obj == "ve-32" and not g:
            box(38, 281 - p * 14, 455, 14 * p + 7, B, 3)
        if obj == "vi-25":
            ring(248, 196, 49, R if p > 0.5 else Y)
        if obj == "ve-04":
            ring(248, 196, 67, O if answer else B)
        if obj in ("ve-38", "vi-63"):
            gauge(0.28 + 0.39 * p, "bar")
        if obj == "ve-32" and g:
            arrow(419, 177, 390 - 58 * p, 192)
    elif obj in ("ve-08", "ve-12", "ve-22", "ve-36", "vi-75", "vi-15", "vi-27"):
        hot = obj in ("vi-27", "ve-12")
        if hot and not g:
            gauge(0.35 + 0.64 * p, "°C", R)
        else:
            box(140, 126, 180, 167, N, 20)
            box(149, 136, 162, 149, W, 12)
            h = 110 - 80 * p if not g else 65 + 12 * p
            box(151, 282 - h, 158, h, B if hot else Y, 4)
            box(194, 109, 69, 27, G)
            for yy, name in [(158, "MAX"), (237, "MIN")]:
                line([(278, yy), (344, yy)], N, 3)
                word(380, yy, name)
            if obj == "ve-22":
                line([(203, 107), (203, 265 - 119 * p)], G, 8)
            if obj in ("vi-75", "ve-36"):
                ring(229, 120, 28, O)
            if obj == "ve-08":
                box(100, 164, 29, 100, G)
            if obj == "vi-15":
                line([(78, 294), (449, 294)], O)
    elif obj in ("vi-23", "ve-24"):
        box(125, 149, 276, 126)
        box(150, 133, 44, 27, G)
        box(330, 133, 44, 27, R)
        word(172, 146, "−", W)
        word(352, 146, "+", W)
        for i in range(5):
            box(143 + 49 * i, 180, 38, 70, B if i < 5 - 4 * p and v else G, 5)
        if not v:
            line([(352, 138), (406, 108), (475, 108 + 49 * p)], R, 6)
    elif obj in ("vi-19", "vi-37", "vi-39", "vi-45", "vi-61", "ve-42", "vi-29"):
        box(110, 146, 45, 129)
        box(120, 236, 198, 45)
        box(104, 100 + 21 * p, 57, 51, G)
        dot(207, 146, 29, O)
        box(172, 176, 77, 62, B)
        if obj == "vi-19":
            line([(207, 193), (289, 212), (351, 176)], O, 16)
            line([(370, 134), (341 - 22 * p, 222)], N, 16)
        if obj == "vi-39":
            line([(164, 156), (250, 239)], G, 12)
        if obj == "vi-45":
            arrow(265, 132, 260 - 95 * p, 132)
        if obj in ("vi-37", "vi-61"):
            line([(157, 226), (239, 226), (282, 136)], G, 26)
            ring(166 if obj == "vi-61" else 311, 233 if obj == "vi-61" else 143, 21)
        if obj in ("ve-42", "vi-29"):
            box(329, 130, 101, 142, G)
            box(351, 187, 57, 13, W)
            arrow(387, 217, 387 + (55 if v else -55) * p, 251)
    elif obj in ("ve-48", "ve-60", "ve-62", "ve-64"):
        box(76, 190, 374, 73, N, 24)
        box(170, 134, 168, 75, G)
        for x in (157, 372):
            wheel(x, 263, 33)
        front = obj in ("ve-48", "ve-64")
        if front:
            line([(175, 186), (73, 186 - (18 if obj == "ve-64" else 76) * p)], O, 10)
        else:
            line([(336, 143), (427, 144 + 44 * p)], N, 10)
            box(358 - (125 * p if obj == "ve-62" and not g else 0), 159, 56, 36, O)
            if obj == "ve-60":
                box(274, 153, 51, 43, B)
    elif obj in ("vi-09", "vi-33", "vi-57"):
        gauge(
            0.75 - 0.5 * p if obj == "vi-09" else 0.18 + 0.5 * p,
            "E    F" if obj == "vi-09" else "km/h",
        )
    elif obj in ("vi-31", "vi-35", "ve-54") and not g:
        box(78, 100, 378, 205, G)
        car(186, 260 - 54 * p)
        car(186, 139, W)
        if obj == "vi-35":
            person(388 - 147 * p, 204)
        if obj == "ve-54":
            line([(284, 100), (284, 305)], W, 6)
            car(365, 213, O)
        if obj == "vi-31":
            ring(186, 138, 53 + 7 * math.sin(13 * t), O)
    elif obj in ("ve-54", "vi-07", "vi-31"):
        pts = [(263, 122), (156, 277), (370, 277), (263, 122)]
        line(pts, R, 18)
        if obj == "vi-07":
            box(84, 166, 108, 121, Y)
            box(84, 221, 108, 18, W)
        if obj == "vi-31":
            ring(263, 206, 92 + 8 * math.sin(t * 18))
    elif obj == "ve-34":
        box(135, 130, 244, 145, B)
        dot(232, 197, 58)
        dot(232, 197, 42, G)
        line([(232, 165), (232, 229)], C, 12)
        box(292 + 71 * p, 124, 81, 151, N)
    elif obj == "vi-35":
        ring(267, 202, 91, N)
        dot(267, 202, 37)
        line([(180, 194), (353, 194)], N, 14)
        for i in range(3):
            d.arc(
                (180 - i * 13, 120 - i * 13, 354 + i * 13, 284 + i * 13),
                -32,
                32,
                fill=O,
                width=5,
            )
    else:
        document(
            "À bord",
            [e["title"] if answer else "Équipement à trouver", "Notice du véhicule"],
        )
