"""Final targeted inserts. Purely local, using the existing take cache."""

from pathlib import Path
import concurrent.futures, json, os, math
from PIL import Image, ImageDraw
import paco_film as film
from interactive import (
    font,
    navy as N,
    white as W,
    orange as O,
    blue as B,
    gray as G,
    cream as C,
    sha,
    save,
)
from check_paco_mix import check

base = film.personalize
lights = {
    "ve-14": "Clignotant",
    "ve-16": "Brouillard",
    "ve-18": "Détresse",
    "ve-20": "Appel bref",
    "ve-26": "Portée",
    "ve-28": "Reflet",
    "ve-30": "Distance",
    "ve-40": "Plaque",
    "ve-44": "Recul",
    "ve-46": "Freinage",
    "ve-52": "De jour",
    "ve-56": "Avant",
    "ve-58": "Arrière",
    "vi-51": "Croisement",
    "vi-47": "Témoin",
}
calls = {
    "ps-22": "Radio ou écran ?",
    "ps-10": "Qui appeler ?",
    "ps-27": "Précisions",
    "ps-09": "Arrivée",
    "ps-21": "Zone concernée",
    "ps-16": "Batterie vide",
    "ps-15": "Quels détails ?",
}
targets = (
    set(lights) | set(calls) | {"vi-33", "vi-57", "ve-66", "ve-50", "vi-05", "ve-60"}
)


def insert(im, e, k, a, t):
    base(im, e, k, a, t)
    id = e["id"]
    g = k.startswith("geste-")
    d = ImageDraw.Draw(im)

    def rect(x, y, w, h, c):
        d.rounded_rectangle((x, y, x + w, y + h), 6, c)

    def line(points, c, w=4):
        d.line(points, fill=c, width=w, joint="curve")

    def label(x, y, s, c=W):
        d.text((x, y), s, font=font(15), fill=c, anchor="mm")

    p = min(t * 1.35, 1)
    if id in ("vi-33", "vi-57"):
        lim = id == "vi-57"
        rect(27, 136, 117, 131, N)
        if g:
            label(84, 157, "Commande")
            for j, s in enumerate(["+", "–"]):
                rect(48 + j * 44, 184, 35, 49, B if a and p > 0.5 and j == 0 else G)
                label(65 + j * 44, 207, s)
        elif lim:
            label(85, 163, "Consigne")
            label(84, 219, "50 km/h", B)
            line([(372, 222), (471, 222)], N, 6)
            rect(383 + 58 * p, 179, 26, 38, O)
        else:
            label(84, 156, "Pédales")
            for j in range(2):
                rect(
                    47 + j * 47,
                    185 + (17 * p if a and j == 0 else 0),
                    35 if not j else 24,
                    47,
                    O if a and j == 0 else G,
                )
        rect(368, 119, 123, 49, N)
        label(
            430, 144, ("Limiteur" if lim else "Régulateur") if a or not g else "Mode ?"
        )
        if lim:
            d.arc((168, 122, 328, 282), -68, -20, fill=O, width=7)
        else:
            line([(217, 207), (267, 207)], B, 4)
    elif id in lights:
        j = list(lights).index(id)
        if not g and id in ("ve-56", "ve-58"):
            rect(371, 187, 45, 29, N)
        if id in ("ve-14", "ve-18"):
            for x in ([421] if id == "ve-14" else [114, 421]):
                if int(t * (20 if not g else 10)) % 2:
                    for y in [183, 202, 221]:
                        line([(x, 202), (x + (28 if x > 200 else -28), y)], O)
        elif id in ("ve-20", "ve-26", "ve-52", "vi-51", "ve-56"):
            if id == "ve-20" and not 0.34 < t < 0.52:
                for x in (161, 373):
                    rect(x - 25, 177, 50, 43, G)
                    rect(x - 19, 191, 38, 21, N)
            if id == "ve-52":
                d.ellipse((56, 116, 94, 154), fill="#faba32")
                for u in range(8):
                    z = u * math.pi / 4 + t
                    line(
                        [
                            (75 + 24 * math.cos(z), 135 + 24 * math.sin(z)),
                            (75 + 31 * math.cos(z), 135 + 31 * math.sin(z)),
                        ],
                        O,
                        3,
                    )
            elif id == "vi-51":
                for j in range(5):
                    line([(174, 202), (68, 140 + j * 30)], "#ffde87", 3)
        elif id == "ve-46":
            rect(224, 128, 88, 10, "#ec392e" if g and t > 0.42 else N)
            rect(64, 211, 37, 54, G)
            rect(69, 215 + 18 * p, 27, 24, W)
        elif id == "ve-30":
            line([(66, 282), (66 + 390 * p, 282)], O, 5)
            for i in range(4):
                line([(66 + 130 * i, 273), (66 + 130 * i, 291)], W)
        elif id == "ve-28":
            line([(60, 285), (160, 244), (57, 225)], "#ffdf72", 5)
        elif id == "ve-16":
            for j in range(18):
                line(
                    [
                        (340 + 5 * j, 116 + (j * 13) % 115),
                        (422 + 55 * p, 116 + (j * 13) % 115),
                    ],
                    "#b9ccdf",
                    2,
                )
        elif id == "vi-47":
            for x, col in [(67, "#e53a27"), (464, O)]:
                d.ellipse((x - 17, 148, x + 17, 182), fill=col if not g or a else G)
        if a:
            rect(185, 268, 163, 36, N)
            label(266, 286, lights[id], B)
    elif id in calls:
        if a:
            return
        rect(205, 124, 281, 157, W)
        label(344, 148, calls[id], N)
        if id == "ps-16":
            rect(260, 188, 153, 49, N)
            rect(413, 202, 11, 22, N)
            rect(267, 194, max(8, 132 - 132 * p), 37, O)
        elif id == "ps-22":
            rect(242, 179, 191, 77, G)
            line([(259, 176), (309, 153)], N)
            for j in range(6):
                rect(258 + 17 * j, 203, 8, 35, B)
            d.ellipse((371, 197, 412, 238), fill=W)
        elif id in ("ps-09", "ps-21"):
            line([(235, 250), (294, 188), (365, 232), (451, 183)], G, 11)
            x = 283 + 87 * p if id == "ps-09" else 354
            r = 12 if id == "ps-09" else 21 + 26 * p
            d.ellipse((x - r, 205 - r, x + r, 205 + r), outline=O, width=6)
        elif id == "ps-10":
            for i in range(9):
                label(
                    285 + 61 * (i % 3),
                    185 + 31 * (i // 3),
                    str(i + 1),
                    O if i == int(8 * p) else N,
                )
        else:
            for j in range(3):
                rect(
                    231,
                    174 + 34 * j,
                    64 + (118 - j * 23) * p,
                    22,
                    B if j % 2 == 0 else G,
                )
    elif id == "ve-60":
        for i in range(3):
            rect(228 + i * 33, 106 - 10 * p, 29, 33, O)
        if a:
            line([(78, 189), (36, 224 - 53 * p)], O, 7)
    elif id in ("ve-50", "ve-66") and not g:
        rect(78, 133, 81, 116, N)
        rect(89, 157 + (76 if id == "ve-50" else 0), 58, 78 if id == "ve-66" else 4, B)
        if id == "ve-66":
            line([(159, 227), (189, 227), (189, 176)], N, 6)
            line([(176, 185), (201, 165)], O, 5)
    elif id == "vi-05" and not g:
        d.arc((97, 147, 392, 373), 202, 222 + 103 * p, fill="#afc3cf", width=15)


if __name__ == "__main__":
    film.personalize = insert
    film.engine += sha(Path(__file__).read_bytes())
    plan = json.loads((film.folder / "plan.json").read_text())
    jobs = [
        (e, s, p)
        for e in plan["episodes"]
        if e["id"] in targets
        for s in e["steps"]
        for p in ["question", "correction"]
    ]
    with concurrent.futures.ProcessPoolExecutor(3) as pool:
        for pending in pool.map(film.render, jobs):
            assert not pending
