"""Private silent interactive proofs. Run at repository root, never in the request path."""

import os, math, hashlib, json, argparse, subprocess, concurrent.futures
from pathlib import Path
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFont

os.umask(0o077)
data = json.loads(
    subprocess.check_output(["node_modules/.bin/tsx", "worker/interactive-source.ts"])
)
assets = Path("public/monmono")


def load(key):
    return data[key]


bank, exam = load("oral"), load("examen")
episodes = {}
base = "/app/entrainement/"


def add(key, kind, title, url, source, steps, **extra):
    episodes[key] = dict(
        id=key,
        kind=kind,
        title=title,
        url=base + url,
        sources=source,
        steps=[dict(id=k, question=q, correction=a) for k, q, a in steps],
        **extra,
    )


for group in ["vehicule", "secours"]:
    for v in bank[group]:
        k = v["id"]
        s = next(s for s in bank["series"] if s[group + "Id"] == k)
        steps = []
        if group == "vehicule":
            q = (
                v["verification"]
                if k != "ve-02"
                else "Contact coupé, capot ouvert en sécurité. Où verserais-tu le lave-glace ?"
            )
            steps.append(("geste-" + k, q, v["repere"]))
        steps.append(
            (
                k,
                v["question"],
                " ".join(v["attendus"] + [v.get("vigilance") or ""]).strip(),
            )
        )
        add(
            k,
            group,
            s["verification" if steps[0][0] != k else "secours"],
            "oral?serie=" + s["numero"],
            v["sources"],
            steps,
            numeros=v["numeros"],
        )
for c in load("programme"):
    for obj in c["objectifs"]:
        for v in [obj, obj["variante"]]:
            k = v["exerciceId"]
            add(
                k,
                "situation",
                v["titre"],
                "programme/" + obj["id"] + "?exercice=" + k,
                v.get("sources", obj["sources"]),
                [(k, v["situation"] + " " + v["question"], v["explication"])],
                objectif=obj["id"],
                skill=v.get("skillV1", obj["skillV1"]),
            )
for v in exam["reperes"]:
    k = v["id"]
    add(
        k,
        "repere",
        v["question"],
        "examen#" + k,
        v["sources"],
        [(k, v["question"], v["reponse"])],
    )
root = Path(os.environ["PACO_KIT_DIR"]).resolve().parent


def verified(dir, file, expected):
    manifest = (root / dir / file).read_bytes()
    assert hashlib.sha256(manifest).hexdigest() == expected
    info = json.loads(manifest)
    for entry in info.get("files", info.get("assets")):
        path = root / dir / (entry.get("path") or entry["file"])
        assert hashlib.sha256(path.read_bytes()).hexdigest() == entry["sha256"]


verified(
    "kit",
    "manifeste.json",
    "26165da82057a5548006e0782f6de2e2b156f1f7dfd07b7f5daddddc3184587c",
)
verified(
    "Paco-v2",
    "empreintes.json",
    "b3f4d06b3577bbf5ee0e34931b6c5a777d12d682b94bb9afc5688c9b5a283ed3",
)
verified(
    "audio-paco-v4",
    "manifest.json",
    "002fab01387a5c683eb5f31fe5e0f37faf57c27bd43c5fa418812fb9439f83f9",
)
plan = json.loads((root / "plan-video.json").read_text())
assert (
    not plan["autoApprove"]
    and not plan["socialPublish"]
    and plan["destination"] == "app"
)
assert plan["series"] == [
    {field: r[field] for field in ("numero", "vehiculeId", "secoursId")}
    for r in bank["series"]
]
answers = {
    "creneau": [
        "La place B laisse plus de marge. Compare la longueur libre au gabarit de ta voiture.",
        "Le second départ est plus éloigné. Un même repère ne fonctionne pas dans toutes les positions.",
        "Je suspends le créneau. La roue annonce un vélo qui approche. Je le laisse passer et je refais mes contrôles avant de reprendre.",
    ],
    "freinage": [
        "La marque convenue est la ligne continue. Avec ton moniteur, compare ta position et la qualité du ralentissement.",
        "Dans le second essai, le passager bascule à la fin. Atteindre la cible ne suffit pas pour freiner progressivement.",
        "Le véhicule derrière se rapproche. Je prépare mon ralentissement et je garde une marge de sécurité.",
    ],
    "recul-droit": [
        "L’espace diminue à droite sur le schéma. Je vérifie aussi le côté opposé.",
        "Non. Hors du cadre de la caméra, la personne reste peut-être près de la voiture. Je reste à l’arrêt.",
        "Je m’arrête avant le passage du piéton. Je vérifie que la voie est libre avant toute reprise.",
    ],
    "recul-courbe": [
        "Quand l’arrière va à droite, l’avant se déporte à gauche. Je surveille tout le volume balayé.",
        "Le potelet côté avant gauche reste hors du champ arrière. Je vérifie l’espace avant de tourner.",
        "La haie masque une partie de l’allée. Je reste à l’arrêt tant que je ne peux pas lever le doute.",
    ],
    "epi": [
        "La place libre est entre les deux véhicules. Observe l’orientation des deux lignes.",
        "La marge à droite se réduit. Je suspends le mouvement avant la limite pour réévaluer les deux côtés.",
        "Le fourgon masque la personne dans l’allée. Je ne repars pas sans vérifier qu’elle est passée.",
    ],
    "bataille": [
        "Je compare les deux lignes, les véhicules voisins et les espaces latéraux.",
        "Un seul reflet peut cacher le faible espace de l’autre côté. Je contrôle les deux côtés et tout autour.",
        "Le chariot annonce un passage possible. Je m’arrête et j’attends de voir toute la zone.",
    ],
    "demi-tour": [
        "Je vérifie la signalisation, la visibilité et l’espace avec mon moniteur. La largeur seule ne suffit pas.",
        "Cette vue ne montre ni les côtés ni l’arrière. Je reste à l’arrêt le temps de refaire mes contrôles.",
        "Un usager vient d’entrer dans la zone. Je reste à l’arrêt et je reprends mes observations.",
    ],
}
order = []
for brief in plan["episodes"]:
    k = brief["id"]
    order.append(k)
    if brief["famille"] == "manoeuvre":
        # In revision 1 only these rows put the spoken question in reprise.
        family = brief["manoeuvreId"]
        variant = int(k[-1])
        v = next(x for x in exam["manoeuvres"] if x["id"] == family)
        q = brief["reprise"]
        if k == "man-freinage-1":
            q = "La ligne continue est ta cible. Où dois-tu finir ton arrêt ?"
        if k == "man-epi-1":
            q = "Où se trouve la place libre en épi ?"
        if k == "man-recul-droit-2":
            q = "La personne a disparu de la caméra. Où est-elle maintenant ?"
        add(
            k,
            "manoeuvre",
            brief["titre"],
            "manoeuvres?fiche=" + family + "&scene=" + str(variant),
            [v["source"]],
            [(k, q, answers[family][variant - 1])],
        )
    e = episodes[k]
    assert len(e["steps"]) == len(brief["pauses"])
    e.update(
        lot=brief["lot"],
        plan=brief["plan"],
        reprise=(
            brief["pauses"][0]["question"]
            if brief["famille"] == "manoeuvre"
            else brief["reprise"]
        ),
        revision=plan["revision"],
        source=brief["source"],
    )
assert (
    len(order) == len(set(order)) == len(episodes) == 189
    and order[:10] == plan["pilote"]
)
assert sum(len(e["steps"]) for e in episodes.values()) == 252
for s in bank["series"]:
    s["destinations"] = {
        part: next(x["page"] for x in bank["series"] if x["numero"] == num)
        for part, num in (s["renvoi"] or {}).items()
    }
    assert s["vehiculeId"] in episodes and s["secoursId"] in episodes
W, H = 576, 324
navy = "#091436"
blue = "#42D9FE"
cream = "#FFFAEE"
orange = "#FF6419"
gray = "#455572"
white = "#ffffff"
mint = "#80e1bd"


@lru_cache(None)
def font(size):
    return ImageFont.truetype(str(assets / "Poppins_700Bold.woff"), size)


@lru_cache(None)
def actor(key):
    p = Image.open(root / "Paco-v2" / "Personnage" / ("Paco-" + key + ".png")).convert(
        "RGBA"
    )
    p = p.crop(p.getbbox())
    p.thumbnail((102, 108))
    return p


def frame(e, k, solution, t):
    im = Image.new("RGB", (W, H), cream)
    d = ImageDraw.Draw(im)

    def box(x, y, w, h, c, r=10):
        d.rounded_rectangle((x, y, x + w, y + h), r, c)

    def dot(x, y, r, c):
        d.ellipse((x - r, y - r, x + r, y + r), c)

    def line(points, c, w=4):
        d.line(points, c, w, joint="curve")

    def label(x, y, s, size=18, c=navy):
        d.text((x, y), s, font=font(size), anchor="mm", fill=c)

    def car(x, y, a=0, c=blue):
        def points(p):
            return [
                (
                    x + u * math.cos(a) - v * math.sin(a),
                    y + u * math.sin(a) + v * math.cos(a),
                )
                for u, v in p
            ]

        for w, h, l, col in [
            (29, 53, 0, navy),
            (26, 50, 0, c),
            (22, 32, 1, navy),
            (19, 16, 5, c),
            (18, 3, -42, cream),
        ]:
            d.polygon(points([(-w, l - h), (w, l - h), (w, l + h), (-w, l + h)]), col)

    p = min(1, t * 1.35)
    p = p * p * (3 - 2 * p)
    u = 1 if solution else 0
    key = e["id"].removeprefix("man-")
    num = int(k[-2:]) if k[-2:].isdigit() else 0
    box(0, 0, W, 44, navy, 0)
    label(91, 22, "MON MONO  /  " + ("REJEU" if solution else "À TOI"), 15, cream)
    label(452, 22, "TEST PRIVÉ   •   " + k.upper(), 13, blue)
    if key == "mm-c2-6-s1":
        box(245, 179, 128, 144, gray, 0)
        box(256, 313, 105, 6, white, 0)
        dot(280, 160, 119, gray)
        dot(280, 160, 54, mint)
        box(82, 124, 134, 74, gray, 0)
        car(314, 273, 0, blue)
        a = 3.35 - 1.42 * p
        x = 280 + 86 * math.cos(a)
        y = 160 + 86 * math.sin(a)
        if solution:
            d.arc((194, 74, 366, 246), 68, 194, orange, 5)
        car(x, y, a, white)
        if int(t * 12) % 2:
            dot(x + 37 * math.cos(a), y + 37 * math.sin(a), 9, orange)
    elif key in ("mm-c1-9-s1", "recul-droit-2"):
        box(53, 63, 426, 243, gray, 10)
        d.polygon([(237, 133), (290, 133), (403, 305), (120, 305)], "#829ab1")
        car(263, 115, 0.1)
        x = 268 + (1 if key == "mm-c1-9-s1" else -1) * 172 * p
        if p < 0.58 or solution:
            dot(x, 218, 23, orange)
            dot(x, 218, 12, cream)
        if solution:
            line([(260, 180), (x, 218)], blue, 3)
    elif key == "mm-c3-5-s1":
        box(103, 46, 203, 278, gray, 0)
        line([(283, 48), (397, 323)], gray, 85)
        y1 = 87 - 30 * p
        y2 = 294 - 105 * p
        car(205, y1, 0, cream)
        car(205, y2, 0, cream)
        car(373 - 48 * p, 268 - 96 * p, -0.39, blue)
        if int(t * 10) % 2:
            dot(325 - 48 * p, 242 - 96 * p, 9, orange)
        if solution:
            line([(205, y1 + 54), (205, y2 - 54)], orange, 6)
            for y in (y1 + 54, y2 - 54):
                line([(176, y), (234, y)], orange, 4)
    elif key == "exam-manoeuvres":
        box(29, 66, 443, 238, gray)
        for i in range(4):
            line([(254 + i * 65, 79), (254 + i * 65, 186)], white, 3)
        line([(56, 119), (192, 119)], cream, 5)
        car(122, 250 - 78 * p)
        car(354, 246 - 77 * p, -0.42 * (1 - p), white)
        if solution:
            label(120, 94, "Arrêt", 18, white)
            label(352, 281, "Recul", 18, white)
    elif key == "ps-01":
        box(41, 49, 414, 270, gray)
        for x in range(65, 442, 61):
            box(x, 182, 32, 5, white, 2)
        car(354, 133, 1.26, orange)
        car(127 + 113 * p, 235, 1.57, blue)
        if solution:
            d.ellipse((257, 70, 445, 192), outline=cream, width=5)
        dot(486, 94, 12, navy)
    elif k == "geste-vi-01":
        box(68, 163, 379, 81, blue, 23)
        box(108, 105, 233, 86, navy, 24)
        for x in (136, 354):
            dot(x, 241, 35, navy)
            dot(x, 241, 20, gray)
        for i in range(2):
            box(263 + 47 * i, 60 + 84 * p, 42, 45, orange)
        if solution:
            box(97, 74, 285, 58, cream)
            label(240, 102, "Portée des phares", 23)
    elif k == "geste-ve-02":
        # Relative layout from DHN, illustration 61489. No colour cue or copied artwork.
        box(40, 57, 446, 246, navy, 42)
        box(58, 70, 409, 213, gray, 32)
        for i in range(4):
            line(
                [(234 + i * 24, 125), (218 + i * 24, 189), (243 + i * 24, 232)],
                navy,
                14,
            )
        box(229, 100, 172, 78, navy, 16)
        for i in range(5):
            box(249 + i * 27, 111, 12, 53, gray, 5)
        for x, y, n in [(164, 121, 1), (342, 206, 2), (152, 232, 3)]:
            box(x - 49, y - 29, 99, 62, "#bed2dc", 22)
            dot(x, y, 27, navy)
            dot(x, y, 22, orange if solution and n == 3 else cream)
            label(x + 39, y, str(n), 16)
            if n == 3:
                line(
                    [
                        (x - 15, y - 2),
                        (x - 11, y + 10),
                        (x + 11, y + 10),
                        (x + 15, y - 2),
                        (x - 15, y - 2),
                    ],
                    navy,
                    2,
                )
                for j in [-1, 1]:
                    line([(x, y + 5), (x + 6 * j, y - 9)], navy, 2)
                    dot(x + 10 * j, y - 11, 2, navy)
            else:
                for j in range(3):
                    line([(x - 9, y - 6 + 6 * j), (x + 9, y - 6 + 6 * j)], gray, 2)
        if solution:
            r = int(26 + 35 * p)
            dot(152, 232, r + 4, navy)
            dot(152, 232, r, orange)
            d.polygon(
                [
                    (152 - r * 0.7, 223),
                    (152 - r * 0.51, 250),
                    (152 + r * 0.51, 250),
                    (152 + r * 0.7, 223),
                ],
                outline=navy,
                width=4,
            )
            for i in [-1, 1]:
                line([(152, 240), (152 + 12 * i, 217), (152 + 21 * i, 211)], navy, 3)
                dot(152 + 29 * i, 209, 3, navy)
        label(343, 266, "DHN   •   schéma", 14, cream)
        if not solution and p < 1:
            h = int(150 * (1 - p))
            box(40, 57, 446, h, gray, 10)
            line([(50, 57 + h), (470, 57 + h)], blue, 4)
        if p < 1 and not solution:
            for j in range(11):
                x = 55 + j * 40
                line([(x, 66), (x + 12, 76), (x + 22, 65)], white, 2)
    elif k == "ve-02":
        box(96, 75, 43, 168, navy, 21)
        dot(117, 241, 32, navy)
        dot(117, 241, 21, blue)
        box(108, 96 + 95 * p, 18, 144 - 95 * p, blue)
        label(193, 124, str(round(6 - 11 * p)) + " °C", 27)
        for x in [282, 398]:
            box(x, 92, 82, 181, navy, 18)
            box(x + 6, 98, 70, 169, cream, 12)
            box(x + 18, 75, 45, 20, gray)
            box(
                x + 7,
                155,
                68,
                110,
                "#a8c6df" if solution and x == 282 and p > 0.7 else blue,
            )
            for i in range(4):
                if solution and x == 282 and p > 0.7:
                    for a in range(3):
                        line(
                            [
                                (
                                    x + 41 + 16 * math.cos(a * 1.05),
                                    208 + 16 * math.sin(a * 1.05),
                                ),
                                (
                                    x + 41 - 16 * math.cos(a * 1.05),
                                    208 - 16 * math.sin(a * 1.05),
                                ),
                            ],
                            white,
                            3,
                        )
                else:
                    dot(x + 22 + i * 12, 232 + 12 * math.sin(t * 9 + i), 5, white)
            label(x + 41, 126, "Été" if x == 282 else "Hiver", 18)
    elif k == "ps-02" or (
        key.startswith("ps") and num in [3, 9, 10, 15, 16, 21, 22, 27, 28]
    ):
        box(189, 57, 158, 255, navy, 22)
        box(197, 75, 142, 214, white, 12)
        for i in range(3):
            r = 41 + i * 18 + int(t * 18)
            for a in [0, 180]:
                d.arc((268 - r, 166 - r, 268 + r, 166 + r), a - 31, a + 31, orange, 5)
        box(152, 216 - p * 53, 232, 70, blue)
        label(268, 237 - p * 53, "Préfecture" if num == 2 else "Alerte", 21)
        label(
            268,
            266 - p * 53,
            (
                ("Suivre les consignes" if num == 2 else "Mise en sécurité")
                if solution
                else "•   •   •"
            ),
            16,
        )
        if k == "ps-02":
            label(268, 94, "EXERCICE", 15)
            for i in range(3):
                if p > i * 0.22:
                    box(25 + i * 7, 135 + i * 42, 97, 32, gray)
                    label(71 + i * 7, 149 + i * 42, "•••", 16, cream)
            if solution:
                line([(124, 193), (154, 193)], orange, 5)
    elif k.startswith("ps") and num in [
        5,
        6,
        11,
        17,
        24,
        29,
        30,
        35,
        36,
        41,
        42,
        43,
        44,
        47,
        48,
    ]:
        box(68, 86, 394, 183, "#d7e9ef", 30)
        dot(142, 177, 38, gray)
        box(190, 136, 137, 84, navy, 30)
        for y in [143, 190]:
            box(310, y, 119, 30, gray)
        for y in [113, 225]:
            box(198, y, 135, 18, gray)
        x = (
            253
            if num in [17, 24, 36, 43, 44, 47, 48]
            else 147 if num not in [11, 41, 42] else 327
        )
        r = 40 + int(10 * math.sin(t * 9))
        d.ellipse((x - r, 174 - r, x + r, 174 + r), outline=orange, width=5)
        label(x, 170, "?" if not solution else "!", 32, cream)
    elif k.startswith("exam"):
        if k in ["exam-duree", "exam-autonomie"]:
            dot(217, 180, 118, navy)
            dot(217, 180, 105, white)
            for i in range(12):
                dot(
                    217 + 92 * math.cos(i * 0.524),
                    180 + 92 * math.sin(i * 0.524),
                    4,
                    gray,
                )
            a = (
                math.pi
                * 2
                * p
                * ((25 if k == "exam-duree" else 5) / 60 if solution else 0.75)
            )
            line(
                [(217, 180), (217 + 79 * math.sin(a), 180 - 79 * math.cos(a))],
                orange,
                7,
            )
            label(
                399,
                178,
                ("≥ 25 min" if k == "exam-duree" else "≈ 5 min") if solution else "?",
                26,
            )
        else:
            box(105, 86, 326, 187, white)
            for i in range(3):
                y = 121 + i * 57
                dot(147, y, 19, navy)
                label(147, y, str(i + 1) if solution else "?", 18, cream)
                box(
                    187,
                    y - 8,
                    20 + min(1, max(0, 3 * t - i)) * (180 - i * 26),
                    16,
                    [blue, orange, mint][i],
                )
    elif (
        key in ["vi-01", "mm-c1-1-s1"]
        or key[3:]
        in [
            "14",
            "16",
            "18",
            "20",
            "26",
            "28",
            "30",
            "40",
            "44",
            "46",
            "52",
            "56",
            "58",
        ]
        and key.startswith("ve")
    ):
        box(21, 62, 467, 245, navy, 25)
        for x in [208, 306]:
            h = (120 if solution else 55 + 95 * p) if key == "vi-01" else 114
            if (x == 208 or key != "mm-c1-1-s1") and p > 0.08:
                d.polygon([(x, 230), (x - 62, 230 - h), (x + 50, 230 - h)], "#ffe897")
        box(161, 208, 190, 67, blue, 24)
        box(183, 181, 144, 50, gray, 20)
        for x in [208, 306]:
            dot(x, 237, 17, cream if x == 208 or key != "mm-c1-1-s1" else gray)
        if solution:
            line([(94, 110), (418, 110)], orange, 3)
    elif key in ["ve-04", "ve-32", "ve-38", "vi-63", "mm-c4-6-s1"]:
        for x in [165, 370]:
            dot(x, 181, 102, navy)
            dot(x, 181, 66, gray)
            dot(x, 181, 42, cream)
            for i in range(12):
                a = i * 0.524 + p * 0.6
                dot(x + 84 * math.sin(a), 181 + 84 * math.cos(a), 8, gray)
            if x == 370:
                line(
                    [(439, 172), (450, 164), (458, 179)],
                    orange if solution else cream,
                    5,
                )
    elif key in ("ve-08", "ve-12", "ve-22", "ve-36", "vi-15", "vi-27", "vi-75"):
        box(147, 90, 189, 193, navy, 22)
        box(155, 98, 173, 177, white, 16)
        box(206, 66, 70, 30, gray)
        level = 158 + int(82 * p)
        box(160, level, 163, 269 - level, blue)
        for h, tag in [(133, "MAX"), (228, "MIN")]:
            line([(266, h), (342, h)], orange if solution else gray, 5)
            label(384, h, tag, 20)
        if key in ["vi-27", "ve-12"]:
            for j in range(3):
                line(
                    [
                        (404 + j * 20, 195),
                        (414 + j * 20, 174 - 46 * p),
                        (404 + j * 20, 130 - 42 * p),
                    ],
                    orange,
                    5,
                )
    elif key in (
        "ve-06",
        "ve-40",
        "ve-42",
        "ve-48",
        "ve-60",
        "ve-62",
        "ve-64",
        "vi-07",
        "ve-54",
    ):
        box(105, 144, 307, 123, navy, 25)
        box(143, 85, 231, 123, gray, 22)
        box(158, 95, 201, 65, blue)
        for x in (132, 349):
            box(x, 181, 37, 29, orange)
        box(206, 219, 104, 27, cream)
        if key in ("ve-06", "ve-40"):
            for x in (162, 355):
                d.ellipse(
                    (x - 46, 130 + 67 * p, x + 46, 222 + 67 * p), outline=gray, width=9
                )
            line([(162, 176 + 67 * p), (355, 176 + 67 * p)], gray, 8)
        else:
            box(173, 112, 162, 94, navy)
            for x in [188, 252]:
                box(x, 146, 56, 47, orange)
            box(164, 96, 184, 100 - 88 * p, gray)
    elif key in ("vi-19", "vi-45", "vi-39", "vi-37", "vi-61", "mm-c1-2-s1"):
        box(99, 200, 215, 44, navy)
        box(101, 94, 31, 132, navy)
        box(93, 56 + 25 * p, 45, 57, gray)
        dot(180, 111, 31, orange)
        box(146, 145, 67, 55, blue)
        line([(185, 159), (255, 179), (303, 134)], orange, 19)
        line([(314, 111), (293, 169)], navy, 14)
        line([(152, 132), (213, 195)], navy, 9)
        if solution:
            line([(105, 107), (211, 107)], cream, 3)
    elif key.startswith(("vi", "ve")) and key not in ["ve-54"] or key == "mm-c1-1-s2":
        box(34, 66, 454, 224, navy, 27)
        box(54, 80, 414, 122, "#93c4d2", 20)
        for i in range(14):
            x = 66 + i * 29
            y = 92 + (i * 19 + 68 * p) % 84
            line([(x, y), (x - 5, y + 13)], cream, 3)
        if key in [
            "vi-05",
            "vi-59",
            "ve-10",
            "ve-66",
            "ve-50",
            "vi-21",
            "vi-13",
            "vi-49",
            "mm-c1-1-s2",
        ]:
            for x in [156, 353]:
                a = p * 2 - 1
                line(
                    [(x, 201), (x + 104 * math.sin(a), 201 - 104 * math.cos(a))],
                    navy,
                    7,
                )
        else:
            for x in [173, 357]:
                dot(x, 202, 71, gray)
                dot(x, 202, 63, navy)
                d.arc((x - 51, 151, x + 51, 253), 154, 385, blue, 6)
                a = 3 + p * (1 + num % 4 * 0.6)
                line(
                    [(x, 202), (x + 46 * math.cos(a), 202 + 46 * math.sin(a))],
                    orange,
                    6,
                )
            label(262, 120, "?", 29)
    else:
        road = e["kind"] == "manoeuvre"
        box(66, 46, 403, 276, gray, 0)
        for i in range(5):
            box(263, 48 + i * 67, 5, 34, white, 0)
        if road:
            family = key[:-2]
            variant = int(key[-1])
            a = {
                "epi": -0.72,
                "bataille": -1.57,
                "demi-tour": 2.65,
                "recul-courbe": -1.3,
                "creneau": -0.55,
            }.get(family, 0)
            for j in range(3):
                if family in ["epi", "bataille"]:
                    line(
                        [
                            (352, 54 + j * 99),
                            (469, 54 + j * 99 - (52 if family == "epi" else 0)),
                        ],
                        cream,
                    )
            if family == "freinage":
                line([(86, 75), (249, 75)], white, 6)
            if family == "creneau":
                car(393, 108, 0, cream)
            x = 218 + abs(a) * 48 * p * p
            y = 260 - p * 130 if family == "freinage" else 107 + 100 * p
            if solution and family != "freinage":
                line([(218, 107), (x, y)], blue, 5)
            car(x, y, a * p)
            for side in (-1, 1):
                ax = x + side * 27 * math.cos(a * p) + 30 * math.sin(a * p)
                ay = y + side * 27 * math.sin(a * p) - 30 * math.cos(a * p)
                angle = a * p - (0.38 if a < 0 else -0.38 if a > 0 else 0)
                dx, dy = 9 * math.sin(angle), -9 * math.cos(angle)
                line([(ax - dx, ay - dy), (ax + dx, ay + dy)], navy, 7)
            if key == "creneau-3":
                yy = 372 - (174 if solution else 72) * p
                for j in [-22, 22]:
                    dot(315, yy + j, 14, navy)
                    dot(315, yy + j, 9, white)
                line([(315, yy - 22), (315, yy + 22)], orange, 7)
                dot(315, yy, 12, orange)
                if family == "creneau":
                    under = im.crop((0, 160, 174, H))
                    box(12, 65, 161, 95, navy, 28)
                    box(19, 72, 147, 81, "#bcdde8", 22)
                    z = 225 - (111 if solution else 56) * p
                    dot(99, z, 28, navy)
                    dot(99, z, 21, "#bcdde8")
                    line([(99, z), (121, z - 32)], orange, 6)
                    box(39, 154, 119, 6, navy, 2)
                    im.paste(under, (0, 160))
            elif variant == 3:
                dot(475 - 162 * p, 248, 20, orange)
                dot(475 - 162 * p, 248, 11, cream)
        else:
            car(188, 260 - 51 * p)
            if key == "mm-c2-1-s1":
                for y0 in (101, 270):
                    car(366, y0, 0, cream)
                x = 452 - (180 if solution else 120) * p
                for j in (0, 41):
                    dot(x + j, 194, 10, navy)
                    dot(x + j, 194, 6, orange)
                line([(x, 185), (x + 40, 185), (x + 40, 164)], orange, 5)
                if solution:
                    line([(182, 157), (x, 194)], blue, 3)
            elif key in ["mm-c3-8-s1", "mm-c3-8-s2", "mm-c2-3-s2"]:
                car(188, 108, 0, cream)
                veil = Image.new(
                    "RGB", (403, 270), white if key.endswith("s2") else "#799dba"
                )
                im.paste(
                    Image.blend(im.crop((66, 46, 469, 316)), veil, 0.72 * p), (66, 46)
                )
                if key.endswith("s1"):
                    for i in range(45):
                        x = 90 + (i * 91) % 352
                        y = 55 + (i * 53 + 200 * p) % 222
                        line([(x, y), (x - 7, y + 16)], blue, 2)
            elif key in ["mm-c3-6-s1", "mm-c3-6-s2", "mm-c3-5-s1", "mm-c2-2-s2"]:
                for y0 in (-70, 59, 188):
                    car(366, y0 + 64 * p, 0, cream)
                car(188, 118 - 43 * p, 0, orange)
            elif key in ["mm-c4-7-s1", "mm-c2-3-s1", "mm-c3-4-s1"]:
                for i in range(6):
                    box(72 + 65 * i, 99, 37, 42, cream, 1)
                if key == "mm-c4-7-s1":
                    box(374, 61, 44, 133, navy)
                    dot(396, 85, 16, orange)
                else:
                    dot(457 - 184 * p, 120, 21, orange)
            elif key == "mm-c3-1-s1":
                car(346 - 156 * p, 75 + 10 * p, -0.38 * (1 - p), orange)
            elif key == "mm-c4-1-s1":
                line([(322, 101), (515, 101)], gray, 85)
                line([(352, 101), (492, 101)], cream)
                car(335, 180 - 88 * p, 0, orange)
                box(392, 56, 173, 36, navy)
                label(478, 74, "Centre-ville →", 17, white)
            else:
                car(365, 104, 0, cream)
                car(365, 272, 0, cream)
                x = 470 - (189 if solution else 124) * p
                y = 187
                if key.endswith("s2"):
                    x = 65 + 98 * p
                    y = 110
                dot(x, y, 18, orange)
                dot(x, y, 10, cream)
                if solution:
                    line([(188, 170), (x, y)], orange, 3)
    pac = actor(
        "conseil"
        if solution
        else "volant" if e["kind"] in ("situation", "manoeuvre") else "complice"
    )
    im.paste(
        pac,
        (W - pac.width - 4, H - pac.height - 3 - int(6 * math.sin(t * math.pi))),
        pac,
    )
    if solution:
        d.rectangle((0, 42, int(W * t), 45), orange)
    return im


def sha(b):
    return hashlib.sha256(b).hexdigest()


def save(p, obj):
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(obj, ensure_ascii=False, indent=2))
    tmp.replace(p)


def stamp(ms):
    return "00:%02d:%02d.%03d" % (ms // 60000, ms // 1000 % 60, ms % 1000)


def cues(script):
    chunks = [""]
    for word in script.split():
        if len(chunks[-1]) + len(word) > 55:
            chunks.append("")
        chunks[-1] = (chunks[-1] + " " + word).strip()
    return chunks


def render(task):
    e, s, phase = task
    k = s["id"]
    name = k + "-" + phase
    path = folder / (name + ".mp4")
    meta = folder / (name + ".json")
    vtt = path.with_suffix(".vtt")
    poster = path.with_suffix(".jpg")
    script = s[phase]
    finger = sha((engine + name + script + json.dumps(e, sort_keys=True)).encode())
    if meta.exists():
        m = json.loads(meta.read_text())
        if m["fingerprint"] == finger and all(
            f.exists() and sha(f.read_bytes()) == m[f.suffix]
            for f in [path, vtt, poster]
        ):
            return
    lines = cues(script)
    seconds = max(5, len(lines) * 3)
    frames = seconds * 30
    target = folder / (name + ".part.mp4")
    args = "ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 576x324 -r 30 -i pipe:0 -an -c:v libx264 -preset ultrafast -crf 20 -threads 1 -pix_fmt yuv420p -movflags +faststart -metadata comment=PACO_TEST_ONLY".split()
    with subprocess.Popen(args + [str(target)], stdin=subprocess.PIPE) as proc:
        for i in range(frames):
            image = frame(e, k, phase == "correction", i / (frames - 1))
            if i == frames - 1:
                image.save(poster, quality=91)
            proc.stdin.write(image.tobytes())
        proc.stdin.close()
        if proc.wait():
            raise ValueError(name)
    target.replace(path)
    dt = seconds * 1000 // len(lines)
    vtt.write_text(
        "WEBVTT\n\n"
        + "".join(
            f"{stamp(i*dt)} --> {stamp((i+1)*dt)}\n{line}\n\n"
            for i, line in enumerate(lines)
        )
    )
    save(
        meta,
        dict(
            fingerprint=finger,
            script=script,
            duration=seconds,
            frames=frames,
            testOnly=True,
            **{f.suffix: sha(f.read_bytes()) for f in [path, vtt, poster]},
        ),
    )
    print(name, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--lot", type=int, choices=range(1, 20))
    parser.add_argument("--render", action="store_true")
    args = parser.parse_args()
    selected = [
        episodes[k] for k in order if not args.lot or episodes[k]["lot"] == args.lot
    ]
    tasks = [
        (e, s, f)
        for e in selected
        for s in e["steps"]
        for f in ["question", "correction"]
    ]
    phrases = set(s[f] for _, s, f in tasks)
    print(
        len(selected),
        "épisodes",
        len(tasks),
        "clips",
        len(phrases),
        "prises distinctes",
        sum(map(len, phrases)),
        "caractères avant cache. Aucun appel fournisseur.",
        flush=True,
    )
    if not args.render:
        quit()
    folder = Path(os.environ["PACO_APP_DIR"]).resolve()
    if folder.is_relative_to(Path.cwd()) or folder == Path("/"):
        raise ValueError("Répertoire privé hors dépôt requis")
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    engine = sha(
        (root / "Paco-v2/empreintes.json").read_bytes()
        + Path(__file__).read_bytes()
        + b"".join((assets / n).read_bytes() for n in ["Poppins_700Bold.woff"])
    )
    save(
        folder / "plan.json",
        dict(
            testOnly=True, episodes=[episodes[k] for k in order], series=bank["series"]
        ),
    )
    with concurrent.futures.ProcessPoolExecutor(3) as pool:
        for lot in sorted(set(e["lot"] for e in selected)):
            jobs = [pool.submit(render, t) for t in tasks if t[0]["lot"] == lot]
            for j in jobs:
                try:
                    j.result()
                except Exception as ex:
                    print("BLOCAGE", ex, flush=True)
            print("Lot", lot, "traité", flush=True)
