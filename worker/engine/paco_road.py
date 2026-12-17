"""Plan views with a separate moving hazard, occlusion or cue per situation."""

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
    def road():
        box(87, 92, 360, 222, G, 1)
        for y in range(110, 315, 57):
            box(262, y, 5, 27, W, 1)

    def bike(x, y):
        for j in (-18, 18):
            box(x - 3, y + j - 7, 6, 14, N, 2)
        line([(x, y - 16), (x, y + 16)], O, 6)
        person(x, y)

    def crossing(y):
        for x in range(103, 434, 49):
            box(x, y, 30, 39, W, 0)

    def triangle(x, y):
        line([(x - 15, y - 13), (x + 15, y - 13), (x, y + 13), (x - 15, y - 13)], R, 4)

    if obj.startswith("man-"):
        family, num = obj[4:].rsplit("-", 1)
        i = int(num)
        stage(
            {
                "bataille": "Stationnement en bataille",
                "epi": "Stationnement en épi",
                "freinage": "Arrêt de précision",
                "creneau": "Créneau",
                "recul-droit": "Marche arrière en ligne droite",
                "recul-courbe": "Recul en courbe",
                "demi-tour": "Demi-tour",
            }[family]
            + "   /   "
            + num
        )
        road()
        if family == "freinage":
            for j, x in enumerate((173, 350)):
                line([(x - 65, 136), (x + 65, 136)], W, 5)
                y = 263 - 84 * (p if not j or i != 2 else p**3)
                car(x, y, B if not j else W)
                if i == 1:
                    for u in (-52, -24, 5, 33):
                        box(x + u, 111, 14, 4, Y, 0)
                if i == 2:
                    dot(
                        x + 10,
                        y - 5 - (15 * math.sin(9 * t) if j and t > 0.7 else 0),
                        8,
                        O,
                    )
                    word(x, 286, "A" if not j else "B", W)
            if i == 3:
                car(173, 380 - 118 * p, O, 0, 0.85)
            if answer:
                arrow(57, 250 if i != 1 else 136, 123, 246 if i != 1 else 136)
        elif family in ("bataille", "epi"):
            a = 0.53 if family == "epi" else 0
            for x in [133, 209, 285, 361]:
                line([(x, 206), (x + 110 * math.sin(a), 206 - 110 * math.cos(a))], W, 4)
            for x in (171, 323):
                car(x + 55 * math.sin(a), 153, W, a)
            x = 248 + 56 * math.sin(a) + (16 * p if i == 2 else 0)
            car(x, 267 - (69 if i == 2 else 28) * p, B, a + math.pi, 0.84)
            if i == 2:
                line([(x - 24, 227), (x + 23, 227)], Y, 4)
            if i == 3:
                if a:
                    person(452 - 111 * p, 183)
                    box(323, 104, 75, 109, N)
                    box(330, 116, 61, 73, W)
                else:
                    x = 457 - 119 * p
                    box(x - 15, 204, 31, 24, O, 3)
                    for b in (-11, 11):
                        dot(x + b, 230, 4)
            if answer:
                ring(331 if i == 3 else 278 + 35 * math.sin(a), 192, 32, O)
        elif family == "creneau":
            for x, h in [(164, 57), (368, 116)]:
                car(x, 123, W, 0, 0.77)
                car(x, 189 + h, W, 0, 0.77)
                word(x, 155 + h / 2, "A" if x == 164 else "B", Y)
            if i == 2:
                car(247 - 33 * p, 155, B, 0, 0.74)
            if answer:
                arrow(426, 203, 381 if i == 1 else 255, 203)
        elif family == "recul-droit":
            x = 335 + (66 * p if i == 1 else 0)
            if i == 2:
                d.polygon([(318, 173), (351, 173), (418, 306), (244, 306)], "#8097af")
            if i == 3:
                crossing(250)
            car(x, 157 + 38 * p)
            if i == 1:
                line([(x + 27, 176 + 38 * p), (445, 176 + 38 * p)], Y, 5)
            else:
                person(465 - 128 * p, 269)
            if answer:
                ring(x + 28 if i == 1 else 339, 224 if i == 1 else 268, 30)
        elif family == "recul-courbe":
            box(308, 193, 194, 103, G, 2)
            a = -0.89 * p
            car(338 + 39 * p, 150 + 68 * p, B, a)
            if i == 1:
                d.arc((286, 107, 470, 281), 38, 142, fill=Y, width=4)
            if i == 2:
                dot(289, 157, 13, O)
            if i == 3:
                box(394, 102, 107, 89, "#387e65")
                person(470, 198)
            if answer:
                arrow(346, 176, 296 if i < 3 else 443, 151 if i < 3 else 204)
        else:
            box(18, 157, 494, 103, G)
            if i == 1:
                triangle(401, 123)
                box(27, 95, 64, 61, "#408166")
            if i == 2:
                d.polygon([(251, 208), (149, 108), (351, 108)], "#a5c7d7")
            car(329 - 87 * p, 246 - 68 * p, B, -p * 1.6)
            if i == 3:
                person(47 + 118 * p, 196)
            if answer:
                ring(184 if i != 1 else 398, 194 if i != 1 else 130, 34)
        return
    code = obj[4:].replace("-s", "").replace("-", "")
    # C1.1.s1 -> 111
    c, o, v = map(int, code)
    stage(
        "C"
        + str(c)
        + "."
        + str(o)
        + "   /   "
        + (e["title"] if answer else "Situation " + str(v))
    )
    if code in ("111", "112", "331", "332", "381", "382"):
        screen(code == "381", code in ("112", "382"))
        if code == "111":
            for x in [110, 400]:
                dot(x, 198, 12 + 10 * p, Y)
        if code in ("331", "332"):
            box(66, 125, 132, 143, "#317658" if code == "331" else G)
            if code == "332":
                dot(335, 149, 18 + 17 * p, Y)
        if code == "382":
            box(69, 131, 393, 130, "#ced4df")
        if answer:
            tag(
                {
                    "111": "Vérification extérieure",
                    "112": "Dégager la vue",
                    "331": "Anticiper la courbe",
                    "332": "Une visibilité réduite",
                    "381": "Adapter les distances",
                    "382": "Se rendre visible",
                }[code]
            )
        return
    if code in ("161", "162"):
        for x, name in [(145, "Manuelle"), (389, "Automatique")]:
            box(x - 97, 111, 194, 182, N)
            word(x, 141, name, W)
            if x == 145:
                for m in (-45, 0, 45):
                    line([(x + m, 176), (x + m, 251)], W, 5)
                line([(x - 45, 213), (x + 45, 213)], W, 5)
                dot(x - 45 + 45 * p, 213, 16, O)
            else:
                word(x, 206, "D" if v == 2 else "R    D", B, 36)
                line([(362, 245), (411, 245)], W, 6)
                if v == 1:
                    dot(386, 245 - 31 * math.sin(math.pi * p), 15, O)
        if answer:
            tag("Vérifier le mode" if v == 1 else "Comparer les réactions")
        return
    if code in ("421", "422", "431", "432", "441", "442", "451", "452", "462", "472"):
        title, opts, result = {
            "421": (
                "Navigation",
                ["Arrivée prévue", "Temps de pause"],
                "Préserver la pause",
            ),
            "422": (
                "Prochaine aire",
                ["Aire fermée", "Arrêt précédent"],
                "Anticiper un autre arrêt",
            ),
            "431": (
                "Retour de soirée",
                ["Une promesse", "Une autre solution"],
                "Conducteur en état de conduire",
            ),
            "432": (
                "Message reçu",
                ["Travail", "Réponse attendue"],
                "Attendre un arrêt sûr",
            ),
            "441": (
                "Lieu protégé",
                ["Point de repère", "Sens du trajet"],
                "Localiser précisément",
            ),
            "442": (
                "Un témoin",
                ["Lieu confirmé", "Lieu supposé"],
                "Distinguer ce qui est certain",
            ),
            "451": (
                "Guidage GPS",
                ["Tourner ici", "Route en travaux"],
                "Suivre la signalisation",
            ),
            "452": (
                "Régulateur",
                ["Allure mémorisée", "Trafic devant"],
                "Adapter son allure",
            ),
            "462": (
                "Panne sur autoroute",
                ["Voie de circulation", "Zone protégée"],
                "Se mettre à l’abri",
            ),
            "472": (
                "Retour de vacances",
                ["Bagages", "Équipement de toit"],
                "Retirer le superflu",
            ),
        }[code]
        document(title, opts + [result if answer else "?"])
        return
    if code == "461":
        wheel(174, 199, 82)
        box(313, 122, 141, 153, N)
        word(382, 164, "bar", W, 22)
        arrow(337, 234, 337 + 79 * p, 202)
        return
    if code == "121":
        box(115, 207, 172, 54, N)
        box(108, 124, 39, 133, N)
        dot(184, 146, 26, O)
        line([(182, 179), (275, 209), (329 + 52 * p, 171)], O, 17)
        line([(394, 121), (340, 211)], N, 14)
        if answer:
            arrow(176, 279, 260, 279)
        return
    if code in ("171", "172", "261", "262"):
        if o == 6:
            box(185, 202, 166, 112, G, 1)
            dot(257, 181, 101, G)
            dot(257, 181, 48, "#62996b")
            car(306, 272)
            triangle(404, 261)
            if v == 2:
                car(205, 251, W, 0, 1.25)
            a = 3.35 - 1.42 * p
            car(257 + 75 * math.cos(a), 181 + 75 * math.sin(a), O, a, 0.67)
        else:
            pts = [
                (185 + 181 * (j / 40) ** (2 if v == 1 else 0.6), 299 - j * 4.2)
                for j in range(41)
            ]
            line(pts, G, 114)
            line(pts, W, 3)
            j = round(p * 36)
            x, y = pts[j]
            car(x, y, B, math.atan2(pts[j + 1][0] - x, 4.2), 0.75)
            if v == 2:
                car(401, 132, W, 0.9, 0.7)
        return
    road()
    if code in ("131", "132"):
        offset = 21 * math.sin(11 * p) if v == 1 else 49 * p
        car(342 + offset, 258 - 94 * p)
        if v == 2:
            box(440, 157, 64, 49, N)
            word(471, 181, "P", W, 24)
        if answer:
            arrow(339, 205, 340, 110)
    elif code in ("151", "152", "311", "312", "452"):
        car(347, 249 - 51 * p)
        if code == "151":
            line([(291, 152), (423, 152)], W, 6)
            dot(347, 222 - 42 * p + 8 * math.sin(14 * p), 8, O)
        elif code == "311":
            car(191 + 155 * p, 137, O, 1 - p, 0.82)
        elif code == "312":
            car(347, 320 - 41 * p, O)
        else:
            car(347, 130 + 19 * math.sin(12 * t), W, 0, 0.76)
        if answer:
            line([(386, 137), (386, 192)], Y, 5)
    elif code in ("122", "141", "142", "181", "182", "241", "242", "251", "252", "192"):
        if code in ("181", "182", "241", "242", "251", "252"):
            box(19, 123, 494, 74, G)
        if code in ("182", "252"):
            box(436, 219, 72, 56, G)
        car(
            343 - 59 * p if code in ("192", "242") else 343,
            224 - 22 * p,
            B,
            -p * 0.75 if code in ("192", "242") else 0,
        )
        if code == "122":
            line([(320, 198), (320 - 46 * p, 233)], B, 7)
            bike(282, 275 - 95 * p)
        elif code == "141":
            person(236 + 71 * p, 146)
        elif code == "142":
            bike(416, 283 - 123 * p)
        elif code == "192":
            dot(242, 161, 13, O)
        elif code == "241":
            bike(405, 290 - 114 * p)
        elif code == "242":
            car(138 + 51 * p, 154, O, 1.57, 0.82)
        elif code == "181":
            bike(397, 244 - 99 * p)
            dot(363, 173, 6, Y)
        elif code == "182":
            dot(363, 176, 7, Y)
            arrow(407, 158, 476, 158)
        else:
            car(494 - 87 * p, 164, O, -1.57, 0.74)
            if code == "252":
                box(433, 205, 55, 53, "#418062")
        if answer:
            ring(384 if code != "192" else 246, 163, 36)
    elif code in ("211", "212", "231", "232", "341", "342", "471"):
        crossing(151)
        car(339, 266 - 26 * p)
        if code in ("211", "231"):
            car(427, 218, W, 0, 1.19)
            person(459 - 75 * p, 145)
        if code == "212":
            for x in (40, 460):
                box(x, 117, 43, 123, O, 0)
            person(459 - 110 * p, 164)
        if code == "232":
            dot(335, 135, 28 + 24 * p, Y)
        if code in ("341", "342"):
            for j in range(1 if v == 1 else 4):
                person(466 - 88 * p + j * 14, 154 + j * 12)
        if code == "471":
            box(427, 100, 51, 110, N)
            dot(452, 126, 15, R)
        if answer:
            line([(285, 208), (406, 208)], Y, 5)
    elif code in ("271", "272"):
        if v == 1:
            box(351, 95, 76, 124, N)
            box(359, 104, 60, 78, W)
            car(271, 148 + 43 * p)
        else:
            for j in range(4):
                line([(142 + 79 * j, 111), (142 + 79 * j, 209)], W, 4)
            car(257 + 17 * p, 261 - 63 * p, B, math.pi)
    elif code in ("321", "322", "361", "362", "221", "222", "352", "412"):
        car(345, 257 - 35 * p)
        if code == "321":
            box(304, 122, 82, 56, O)
            for x in (305, 385):
                box(x, 135, 21, 60, N)
            line([(95, 112), (441, 112)], Y)
        elif code == "322":
            car(183, 276 - 146 * p, O)
        elif code in ("352", "412"):
            box(406, 171, 105, 66, G)
            car(354, 123, W, 0, 0.69)
            arrow(426, 200, 479, 200)
            if code == "412":
                tag("Gare   /   Centre", 232, 120)
        elif code == "221":
            arrow(337, 157, 394, 106)
            arrow(175, 161, 175, 105)
        else:
            if code == "362":
                box(23, 145, 482, 62, G)
            for j in range(3):
                car(177, 285 - 82 * j - 37 * p, W, 0, 0.78)
            car(345, 131 + 14 * p, O, 0, 0.78)
            if code == "362":
                car(278, 172, Y, 1.57, 0.72)
    elif code in ("371", "372"):
        car(345, 207)
        car(170, 170, W)
        bike(255, 259 - 107 * p)
        bike(254 if v == 1 else 277, 312 - 87 * p)
        if v == 2:
            for r in [31, 43]:
                d.arc((260 - r, 228 - r, 260 + r, 228 + r), -60, 60, fill=Y, width=3)
    elif code in ("391", "392"):
        car(342, 268 - 58 * p)
        if v == 1:
            box(114, 98, 307, 74, N, 32)
            box(146, 119, 244, 57, "#1b243d", 14)
        else:
            for j in range(5):
                dot(420 - j * 26, 106 + j * 17, 8, O)
            car(194, 154, W, math.pi, 0.75)
    else:
        raise ValueError(code)
