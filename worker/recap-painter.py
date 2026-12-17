"""Private offline card compositor for recaps.ts. Reads reviewed screens on stdin."""
from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
import subprocess
import sys
from functools import lru_cache
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

W, H = 540, 960
BG, INK, ORANGE, BLUE, WHITE = "#FFFAEE", "#091436", "#FF6419", "#42D9FE", "#FFFFFF"
PAINT = Path("public/monmono")
DIR = Path(sys.argv[1])
PRIVATE = "PACO_TEST_ONLY - Mon Mono - Revision privee"
os.umask(0o077)


@lru_cache(maxsize=256)
def font(size, name="DMSans_700Bold"):
    return ImageFont.truetype(str(PAINT / (name + ".woff")), size)


@lru_cache(maxsize=16)
def art(name, width, height):
    image = Image.open(PAINT / name).convert("RGBA")
    image = image.crop(image.getbbox())
    image.thumbnail((width, height), Image.Resampling.LANCZOS)
    return image


def wrap(text, face, width):
    words = re.sub(r"\s+([!?:;»])", "\u00a0\\1", text.strip()).replace("« ", "«\u00a0").split(" ")
    lines, line = [], ""
    for word in words:
        phrase = (line + " " + word).strip()
        if face.getlength(phrase) > width:
            if not line or face.getlength(word) > width:
                return None
            lines.append(line)
            line = word
        else:
            line = phrase
    return lines + [line]


def paragraph(draw, text, box, lo, hi, color, name="DMSans_700Bold"):
    x, y, w, h = box
    for size in range(hi, lo - 1, -1):
        face = font(size, name)
        lines = wrap(text, face, w)
        spacing = round(size * 1.27)
        if not lines or len(lines) * spacing > h:
            continue
        top = y + (h - spacing * len(lines)) // 2
        for line in lines:
            draw.text((x, top + spacing // 2), line, font=face, fill=color, anchor="lm")
            top += spacing
        return
    raise ValueError("Texte trop long pour le gabarit · " + text)


def screen(plan, index):
    count = len(plan["captions"])
    caption = plan["captions"][index]
    dark = plan["kind"] in ("serie", "repere", "secours")
    paint, ink = (INK, WHITE) if dark else (BLUE, INK)
    image = Image.new("RGB", (W, H), paint)
    draw = ImageDraw.Draw(image)
    logo = art("logo-creme.png" if dark else "logo.png", 180, 39)
    image.paste(logo, (34, 28), logo)
    draw.rounded_rectangle((322, 28, 507, 63), 17, outline=ink, width=2)
    draw.text((414, 46), "APERÇU PRIVÉ", font=font(17), anchor="mm", fill=ink)
    draw.ellipse((288, 117, 569, 398), fill=BLUE if dark else "#BFF3FF")
    prompt = caption["label"] in ("À toi de jouer", "Sécurité routière", "Jour J", "Premiers secours")
    pose = "complice" if prompt else "volant" if index == 0 else "conseil"
    character = art("paco-" + pose + ".webp", 249, 218)
    image.paste(character, (412 - character.width // 2, 322 - character.height), character)
    for x, y, dx, dy in [(317, 128, -5, -17), (300, 137, -13, -13), (292, 153, -17, -4)]:
        draw.line((x, y, x + dx, y + dy), fill=BG, width=5)
    family = {"exercise": "ENTRAÎNEMENT", "situation": "EN SITUATION", "serie": "ORAL DU PERMIS",
              "vehicule": "VÉRIFICATION", "secours": "PREMIERS SECOURS",
              "manoeuvre": "MANŒUVRES", "repere": "JOUR J"}[plan["kind"]]
    draw.text((35, 122), family, font=font(19), fill=BLUE if dark else INK, anchor="lm")
    paragraph(draw, plan["heading"], (33, 143, 248, 141), 18, 38, ink, "Poppins_700Bold_Italic")
    draw.rounded_rectangle((18, 309, 522, 850), 33, fill=INK)
    draw.rounded_rectangle((18, 303, 522, 839), 33, fill=BG, outline=INK, width=3)
    draw.ellipse((46, 337, 102, 393), fill=ORANGE, outline=INK, width=2)
    draw.text((74, 365), str(index+1), font=font(27,"Poppins_700Bold"), fill=INK, anchor="mm")
    draw.text((119, 365), caption["label"], font=font(25,"Poppins_700Bold"), fill=INK, anchor="lm")
    draw.line((47, 415, 493, 415), fill="#D9D7D1", width=2)
    paragraph(draw, caption["text"], (47, 430, 446, 326), 22, 43, INK)
    draw.line((47, 773, 493, 773), fill="#D9D7D1", width=2)
    draw.text((47, 804), "MÉMO  •  PERMIS B", font=font(17), fill="#46506B", anchor="lm")
    draw.text((493, 804), str(index+1).zfill(2)+"  /  "+str(count).zfill(2), font=font(19), fill=INK, anchor="rm")
    safety = "Révise à l’arrêt, hors conduite."
    if plan["kind"] in ("serie", "vehicule"):
        safety = "Véhicule stationné en sécurité. Vérifie avec ton moniteur et la notice."
    if plan["kind"] == "secours" or caption["label"] == "Premiers secours":
        safety = "Révision hors conduite. En cas d’urgence, appelle les secours."
    paragraph(draw, safety, (37, 858, 470, 78), 17, 21, ink)
    return image


def film(plan, path):
    parts = plan["captions"]
    times = []
    for i, caption in enumerate(parts):
        start, stop = caption["fromMs"], caption["toMs"]
        if i:
            times.extend(start + dt for dt in (0, 40, 80, 120))
        times.extend(range(start+(160 if i else 0), stop, 1000))
    times.append(plan["durationMs"])
    # Keep a time base of 1/25 s but encode only the changing frames.
    pts = "N" + "".join("+gte(N\\,%d)*%d" % (i, (ms-times[i-1])//40-1)
                        for i, ms in enumerate(times) if i and ms-times[i-1] != 40)
    cmd = ["ffmpeg", "-v", "error", "-n", "-threads", "1", "-f", "rawvideo", "-pixel_format", "rgb24",
           "-video_size", f"{W}x{H}", "-framerate", "25", "-i", "pipe:0", "-an", "-filter_threads", "1",
           "-vf", "setpts=" + pts + ",format=yuv420p", "-fps_mode", "passthrough", "-use_editlist", "0", "-c:v", "libx264",
           "-preset", "veryfast", "-threads", "1", "-crf", "22", "-bf", "0", "-g", "28",
           "-movflags", "+faststart", "-metadata", "comment=" + PRIVATE, "-metadata", "title="+plan["title"], str(path)]
    with subprocess.Popen(cmd, stdin=subprocess.PIPE) as encoder:
        previous, current, page = None, None, -1
        try:
            for ms in times:
                if page < 0 or (page + 1 < len(parts) and parts[page]["toMs"] <= ms):
                    page += 1
                    previous = current
                    current = screen(plan, page)
                frame = current.copy()
                elapsed = ms-parts[page]["fromMs"]
                if previous is not None and elapsed < 160:
                    edge = (55, 187, 351, 483)[elapsed//40]
                    frame.paste(previous.crop((edge, 0, W, H)), (edge, 0))
                    ImageDraw.Draw(frame).rectangle((edge-10, 0, edge, H), fill=ORANGE)
                bar = ImageDraw.Draw(frame)
                for j, part in enumerate(parts):
                    x=35+round(475*j/len(parts))
                    w=round(475/len(parts))-6
                    bar.rounded_rectangle((x, 84, x+w, 91), 3, fill="#34456C" if plan["kind"] in ("serie","repere","secours") else "#BBF1FA")
                    if j<=page:
                        fraction=min(1,(ms + 400-part["fromMs"])/(part["toMs"]-part["fromMs"]))
                        bar.rounded_rectangle((x, 84, x+max(6,round(w*fraction)), 91), 3, fill=ORANGE)
                encoder.stdin.write(frame.tobytes())
        finally:
            encoder.stdin.close()
        if encoder.wait():
            raise ValueError("Échec du rendu " + path.name)


def inspect(plan, path):
    if not path.is_file() or path.is_symlink():
        raise ValueError("Fichier local absent")
    info = subprocess.check_output(["ffprobe","-v","error","-protocol_whitelist","file","-err_detect","explode","-threads","1",
        "-count_frames","-show_streams","-show_format","-of","json",str(path)])
    record=json.loads(info)
    video,=record["streams"]
    duration=round(float(video["duration"])*1000)
    if (video["codec_name"]!="h264" or video["pix_fmt"]!="yuv420p"
        or video["nb_read_frames"]!=video["nb_frames"] or duration!=plan["durationMs"]
        or record["format"]["tags"].get("comment")!=PRIVATE):
        raise ValueError(f"{path.name} · durée, format ou marque de test invalides · {duration} ms")
    return dict(file=path.name,width=video["width"],height=video["height"],durationMs=duration,frames=int(video["nb_read_frames"]))


def process(plan):
    path = DIR / plan["file"]
    if not re.fullmatch(r"[a-z0-9-]+\.mp4", plan["file"]):
        raise ValueError("Nom de fichier invalide")
    if sys.argv[2]=="render":
        film(plan, path)
    return inspect(plan, path)


if __name__ == "__main__":
    plans = json.load(sys.stdin)
    results = []
    with ThreadPoolExecutor(max_workers=2) as pool:
        for i, result in enumerate(pool.map(process, plans)):
            results.append(result)
            if i%20==0 or i+1==len(plans):
                print(i+1, "/",len(plans),result["file"],file=sys.stderr,flush=True)
    json.dump(results,sys.stdout)
