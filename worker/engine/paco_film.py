"""Private app review export. No synthesis in this process."""

import os, subprocess, math, base64, json, wave, tempfile, ctypes as C, sys, concurrent.futures, hashlib
from functools import lru_cache
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import interactive as src
from actor import REG, SHAPES, PHONES
from paco_takes import key
from paco_scenes import personalize
from interactive import navy, cream, blue, orange, white, gray, font, sha, save, stamp

folder = Path(os.environ["PACO_REVIEW"]).resolve()
cache = Path(os.environ["PACO_TAKES"]).resolve()
assert not folder.is_relative_to(Path.cwd()) and folder != cache and folder != Path("/")
folder.mkdir(parents=True, exist_ok=True, mode=0o700)
kit = src.root / "Paco-v2"


# Draw the verified v2 head on a reduced pose before compositing.
@lru_cache(None)
def rig():
    code = (kit / "Sources/face.cpp").read_bytes()
    if sha(code) != "b5a8a1b22d90c8c1a49f50058eb982008417a050ac37b331d9804cf94ff5b4bb":
        raise ValueError("face")
    with tempfile.TemporaryDirectory() as tmp:
        lib = tmp + "/face.so"
        subprocess.run(
            [
                "g++",
                "-std=c++17",
                "-O3",
                "-fPIC",
                "-shared",
                "-x",
                "c++",
                "-",
                "-o",
                lib,
            ],
            input=code,
            check=True,
        )
        handle = C.CDLL(lib)
        handle.draw.argtypes = [
            C.c_void_p,
            C.c_int,
            C.c_int,
            C.c_void_p,
            C.c_void_p,
            C.c_int,
        ]
        handle.draw.restype = None
        return handle


@lru_cache(None)
def pose(i):
    img = Image.open(
        kit / "Personnage" / ("Paco-" + ["conseil", "volant", "complice"][i] + ".png")
    ).convert("RGBA")
    scale = [320, 202, 199][i] / img.width
    img = img.resize(
        (round(img.width * scale), round(img.height * scale)), Image.Resampling.LANCZOS
    )
    x, y, a, s = REG[i]
    co, si = math.cos(a) / s, math.sin(a) / s
    mat = np.array(
        [
            co / scale,
            si / scale,
            220 - co * x - si * y,
            -si / scale,
            co / scale,
            240 + si * x - co * y,
        ],
        np.float32,
    )
    return img, mat


@lru_cache(256)
def paco(i, mouth, blink, gaze):
    img, mat = pose(i)
    raw = bytearray(img.tobytes("raw", "BGRA"))
    eye = 0.02 if blink else 0.66
    params = np.array(
        [2 * gaze, 0.024 * gaze, eye, eye, 8 * gaze, -2, 14, -10, 1, -0.28]
        + SHAPES[mouth],
        np.float32,
    )
    rig().draw(
        (C.c_ubyte * len(raw)).from_buffer(raw),
        *img.size,
        mat.ctypes.data,
        params.ctypes.data,
        i,
    )
    return Image.frombytes("RGBA", img.size, bytes(raw), "raw", "BGRA")


def timed(take):
    a = take["alignment"]
    letters = a["characters"]
    start = a["character_start_times_seconds"]
    end = a["character_end_times_seconds"]
    spans = []
    marks = []
    begin = 0
    for n, c in enumerate(letters):
        marks.append((start[n] + 0.23, PHONES.get(c.lower(), " ")))
        if n == len(letters) - 1 or (
            c == " "
            and (n - begin > 32 or (n - begin > 17 and letters[n - 1] in ".,?!"))
        ):
            spans.append(
                [
                    start[begin] + 0.23,
                    end[n] + 0.23,
                    "".join(letters[begin : n + 1]).strip(),
                ]
            )
            begin = n + 1
    if len(spans) > 1 and len(spans[-1][2]) < 10:
        last = spans.pop()
        spans[-1][1] = last[1]
        spans[-1][2] += " " + last[2]
    for n, span in enumerate(spans[:-1]):
        span[1] = spans[n + 1][0]
    return marks, spans


def audio(take, e, solution, wav):
    pcm = subprocess.check_output(
        "ffmpeg -v error -threads 1 -f mp3 -i pipe:0 -ar 48000 -ac 1 -f f32le -".split(),
        input=base64.b64decode(take["audio_base64"]),
    )
    voice = np.frombuffer(pcm, "<f4").copy()
    assert np.isfinite(voice).all() and np.max(np.abs(voice)) > 0.03
    voice *= min(0.79 / np.max(np.abs(voice)), 0.128 / (np.mean(voice**2) ** 0.5))
    frames = max(120, math.ceil((len(voice) + 44640) / 1600))
    total = frames * 1600
    mix = np.zeros(total)
    mix[11040 : 11040 + len(voice)] = voice

    def note(pos, hz, duration, vol, slide=0):
        a = int(48000 * pos)
        t = np.arange(min(total - a, int(duration * 48000))) / 48000
        mix[a : a + len(t)] += (
            vol
            * np.sin(2 * np.pi * (hz * t + slide * t * t / 2))
            * np.sin(np.pi * t / duration) ** 2
        )

    note(0.01, 440 if solution else 370, 0.16, 0.045, 600)
    if solution:
        note(0.118, 660, 0.19, 0.035)
    dur = frames / 30
    if e["kind"] in ("situation", "manoeuvre"):
        for s in np.arange(0.55, dur * 0.69, 0.75):
            note(s, 940, 0.032, 0.022, -12000)
            note(s + 0.32, 550, 0.035, 0.017, -5000)
    if e["id"] == "ps-02":
        note(0.19, 735, 0.065, 0.021)
    if e["id"] == "ve-02":
        note(dur * 0.55, 970, 0.095, 0.028, 2200)
    note(dur - 0.48, 524 if solution else 392, 0.16, 0.047)
    note(dur - 0.33, 784 if solution else 494, 0.26, 0.038)
    with wave.open(str(wav), "wb") as f:
        f.setparams((1, 2, 48000, 0, "NONE", ""))
        f.writeframes((mix * 32767).astype("<i2").tobytes())
    return frames


@lru_cache(256)
def lettering(text, size, color):
    f = font(size)
    while f.getlength(text) > 726:
        size -= 1
        f = font(size)
    im = Image.new("RGBA", (768, 64))
    ImageDraw.Draw(im).text((384, 31), text, font=f, anchor="mm", fill=color)
    return im


def frame(e, k, solution, n, frames, marks, spans):
    t = n / 30
    ratio = n / (frames - 1)
    shot = (
        src.frame(e, k, solution, ratio)
        if e["lot"] == 1
        else Image.new("RGB", (576, 324), cream)
    )
    personalize(shot, e, k, solution, ratio)
    out = Image.new("RGB", (768, 432), cream)
    d = ImageDraw.Draw(out)
    d.rectangle((0, 0, 767, 49), fill=navy)
    d.text((21, 25), "MON MONO", font=font(21), fill=cream, anchor="lm")
    d.text(
        (173, 25),
        "CORRECTION" if solution else "À TOI",
        font=font(16),
        fill=orange if solution else blue,
        anchor="lm",
    )
    d.text(
        (748, 25),
        {
            "vehicule": "Vérification" if k.startswith("geste-") else "Sécurité",
            "secours": "Premiers secours",
            "manoeuvre": "Manœuvre",
            "situation": k[3:5].upper() + "   /   En situation",
            "repere": "Examen",
        }[e["kind"]],
        font=font(17),
        fill=cream,
        anchor="rm",
    )
    out.paste(shot.crop((0, 46, 540, 324)), (0, 68))
    d.ellipse((536, 86, 805, 356), fill="#c9f3fb")
    d.rectangle((0, 355, 767, 431), fill=navy)
    d.rectangle((0, 355, round(767 * ratio), 359), fill=orange if solution else blue)
    i = 0 if solution else 1 if e["kind"] in ("situation", "manoeuvre") else 2
    j = next((m for m, x in enumerate(marks) if x[0] > t + 0.023), len(marks)) - 1
    mouth = marks[j][1] if j >= 0 and t < spans[-1][1] else " "
    poseimg = paco(
        i, mouth, (n + 14) % 83 in [0, 1, 2], -1 if 0.19 < ratio < 0.72 else 0
    )
    x = [468, 551, 557][i]
    y = 356 - poseimg.height + int(3 * math.sin(4 * t))
    out.paste(poseimg, (x, y), poseimg)
    words = next(
        (w for a, b, w in spans if a <= t < b),
        spans[-1][2] if t >= spans[-1][1] else "",
    )
    if words:
        line = lettering(words, 24, white)
        out.paste(line, (0, 363), line)
    return out


def render(job):
    e, s, phase = job
    name = s["id"] + "-" + phase
    path = folder / (name + ".mp4")
    meta = path.with_suffix(".json")
    text = s[phase]
    k = key(text)
    record = json.loads((cache / "ledger.json").read_text()).get(k, {})
    if record.get("status") != "settled":
        return name
    raw = (cache / (k + ".json")).read_bytes()
    assert sha(raw) == record["hash"]
    take = json.loads(raw)
    assert "".join(take["alignment"]["characters"]) == text
    module = {
        "vehicule": "vehicle",
        "situation": "road",
        "manoeuvre": "road",
        "repere": "aid",
        "secours": "aid",
    }[e["kind"]]
    art = (
        Path(__file__).with_name("paco_" + module + ".py").read_bytes()
        if e["lot"] != 1
        else b""
    )
    finger = sha((engine + record["hash"] + name).encode() + art)
    if meta.exists():
        m = json.loads(meta.read_text())
        if m["fingerprint"] == finger and all(
            sha(path.with_suffix(x).read_bytes()) == m[x]
            for x in [".mp4", ".vtt", ".jpg"]
        ):
            return
    marks, spans = timed(take)
    solution = phase == "correction"
    with tempfile.TemporaryDirectory(dir=folder) as temp:
        wav = Path(temp) / "mix.wav"
        mp4 = Path(temp) / "take.mp4"
        frames = audio(take, e, solution, wav)
        args = (
            "ffmpeg -v error -y -f rawvideo -pix_fmt rgb24 -s 768x432 -r 30 -i pipe:0 -i".split()
            + [str(wav)]
            + "-c:v libx264 -preset ultrafast -crf 18 -threads 1 -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart -metadata comment=PACO_TEST_ONLY".split()
            + [str(mp4)]
        )
        with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
            for n in range(frames):
                image = frame(e, s["id"], solution, n, frames, marks, spans)
                if n == frames - 1:
                    image.save(path.with_suffix(".jpg"), quality=92)
                proc.stdin.write(image.tobytes())
            proc.stdin.close()
            if proc.wait():
                raise ValueError(name)
        mp4.replace(path)
    path.with_suffix(".vtt").write_text(
        "WEBVTT\n\n"
        + "".join(
            f"{stamp(round(a*1000))} --> {stamp(round(b*1000))}\n{w}\n\n"
            for a, b, w in spans
        )
    )
    save(
        meta,
        dict(
            fingerprint=finger,
            script=text,
            duration=frames / 30,
            frames=frames,
            testOnly=True,
            model="eleven_v4",
            voice="Mon Mono - Paco",
            **{
                x: sha(path.with_suffix(x).read_bytes())
                for x in [".jpg", ".vtt", ".mp4"]
            },
        ),
    )
    print(name, frames, flush=True)


engine = sha(
    b"".join(
        Path(__file__).with_name(p).read_bytes()
        for p in ["interactive.py", "paco_film.py", "paco_scenes.py", "actor.py"]
    )
)
if __name__ == "__main__":
    plan = json.loads((Path(os.environ["PACO_APP_DIR"]) / "plan.json").read_text())
    assert plan["testOnly"] and len(plan["episodes"]) == 189
    save(folder / "plan.json", plan)
    src.actor = lambda key: Image.new("RGBA", (1, 1))
    jobs = [
        (e, s, p)
        for e in plan["episodes"]
        if len(sys.argv) < 3 or e["kind"] in sys.argv[2:]
        for s in e["steps"]
        for p in ["question", "correction"]
    ]
    with concurrent.futures.ProcessPoolExecutor(3) as pool:
        pending = list(filter(None, pool.map(render, jobs[: int(sys.argv[1])])))
    print("Attente", len(pending))
