"""Small animated teaching diagrams, using the active step as the visual brief."""

import math
from PIL import ImageDraw
from interactive import (
    font,
    navy as N,
    blue as B,
    orange as O,
    cream as C,
    white as W,
    gray as G,
)

L = "#d9e8ef"
R = "#ea3d38"
Y = "#ffcf5a"


def personalize(im, e, k, answer, t):
    if e["lot"] == 1:
        return
    p = min(1, t * 1.35)
    p = p * p * (3 - 2 * p)
    d = ImageDraw.Draw(im)
    obj = e["id"]

    def box(x, y, w, h, c=N, r=10):
        d.rounded_rectangle((x, y, x + w, y + h), radius=r, fill=c)

    def line(pts, c=N, w=4):
        d.line(pts, fill=c, width=w, joint="curve")

    def dot(x, y, r, c=N):
        d.ellipse((x - r, y - r, x + r, y + r), fill=c)

    def word(x, y, text, c=N, size=18, m=454):
        while font(size).getlength(text) > m:
            size -= 1
        d.text((x, y), text, fill=c, font=font(size), anchor="mm")

    def ring(x, y, r, c=O):
        d.ellipse((x - r, y - r, x + r, y + r), width=5, outline=c)

    def stage(title):
        box(0, 46, 540, 278, C, 0)
        box(18, 48, 500, 266, L, 22)
        box(18, 48, 500, 44, N, 18)
        box(18, 72, 500, 20, N, 0)
        word(268, 71, title, B if answer else W, 19)

    def arrow(x, y, x1, y1, c=O):
        a = math.atan2(y1 - y, x1 - x)
        line([(x, y), (x1, y1)], c, 5)
        for b in (-0.6, 0.6):
            line(
                [(x1, y1), (x1 - 15 * math.cos(a + b), y1 - 15 * math.sin(a + b))], c, 5
            )

    def car(x, y, c=B, a=0, s=1):
        def pt(u, v):
            return (
                x + s * (u * math.cos(a) - v * math.sin(a)),
                y + s * (u * math.sin(a) + v * math.cos(a)),
            )

        for w, h, j, col in [
            (24, 44, 0, N),
            (21, 41, 0, c),
            (18, 26, -1, G),
            (16, 13, 1, c),
            (16, 3, -34, W),
        ]:
            d.polygon([pt(-w, j - h), pt(w, j - h), pt(w, j + h), pt(-w, j + h)], col)
        for z in [-17, 17]:
            dot(*pt(z, 36), 3 * s, R)

    def person(x, y, c=O):
        box(x - 16, y - 8, 32, 16, c, 8)
        dot(x, y, 10, N)
        dot(x, y, 7, Y)

    def wheel(x, y, r):
        dot(x, y, r, N)
        dot(x, y, r * 0.64, G)
        dot(x, y, r * 0.38, W)
        for j in range(12):
            a = j * math.pi / 6 + p * 0.9
            line(
                [
                    (x + r * 0.82 * math.cos(a), y + r * 0.82 * math.sin(a)),
                    (x + r * 0.98 * math.cos(a), y + r * 0.98 * math.sin(a)),
                ],
                G,
                3,
            )

    def screen(rain=False, mist=False, rear=False):
        box(55, 113, 423, 176, N, 24)
        box(66, 124, 401, 154, B, 18)
        d.polygon([(200, 173), (303, 173), (441, 278), (86, 278)], G)
        line([(255, 190), (263, 264)], W, 4)
        if mist:
            box(67, 124, 398, 155 - int(136 * p if answer else 0), "#bdd4df", 14)
        if rear:
            for j in range(5):
                line([(83, 148 + 24 * j), (448, 148 + 24 * j)], O if answer else G, 2)
        if rain:
            for j in range(40):
                x = 89 + ((j * 37) % 360)
                y = 140 + (j * 29 + 90 * t) % 110
                line([(x, y), (x - 4, y + 11)], W, 3)
            a = 0.38 + 2.25 * abs(math.sin(t * 7))
            line(
                [(259, 268), (259 + 136 * math.cos(a), 268 - 136 * math.sin(a))], N, 10
            )

    def gauge(value, meaning, col=B):
        dot(248, 202, 94, N)
        dot(248, 202, 80, G)
        for j in range(13):
            a = -3.75 + j * 0.36
            dot(248 + 68 * math.cos(a), 202 + 68 * math.sin(a), 4, W)
        a = -3.75 + 4.32 * value
        line([(248, 202), (248 + 61 * math.cos(a), 202 + 61 * math.sin(a))], col, 6)
        dot(248, 202, 9, W)
        word(248, 244, meaning, W, 16, 104)

    def tag(text, x=267, y=278):
        w = min(448, font(18).getlength(text) + 32)
        box(x - w / 2, y - 19, w, 38, N, 16)
        word(x, y, text, W, 18, w - 15)

    def document(title, lines):
        box(116, 109, 304, 189, W, 14)
        word(268, 138, title, N, 20, 275)
        for i, s in enumerate(lines):
            if p > i * 0.28:
                box(
                    139,
                    164 + 41 * i,
                    257,
                    33,
                    B if answer and i == len(lines) - 1 else L,
                )
                word(267, 180 + 41 * i, s, N, 16, 241)

    if e["kind"] == "vehicule":
        from paco_vehicle import draw
    elif e["kind"] in ("secours", "repere"):
        from paco_aid import draw
    else:
        from paco_road import draw
    draw(**locals())
