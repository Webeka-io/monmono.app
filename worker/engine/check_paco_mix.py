"""Decode both streams, measure audio and verify item identity and sidecars."""

import hashlib, os, json, subprocess, tempfile, concurrent.futures, math
from pathlib import Path
import numpy as np
from PIL import Image

folder = Path(os.environ["PACO_REVIEW"])
episodes = (
    json.loads((folder / "plan.json").read_text())["episodes"]
    if __name__ == "__main__"
    else []
)


def sha(b):
    return hashlib.sha256(b).hexdigest()


def check(job):
    s, phase = job
    file = folder / (s["id"] + "-" + phase + ".mp4")
    meta = json.loads(file.with_suffix(".json").read_text())
    assert (
        meta["testOnly"] and meta["script"] == s[phase] and meta["model"] == "eleven_v4"
    )
    for ext in (".jpg", ".vtt", ".mp4"):
        assert meta[ext] == sha(file.with_suffix(ext).read_bytes())
    assert b"PACO_TEST_ONLY" in file.read_bytes()
    assert " ".join(
        x
        for x in file.with_suffix(".vtt").read_text().splitlines()
        if x and x != "WEBVTT" and "-->" not in x
    ) == " ".join(s[phase].split())
    with Image.open(file.with_suffix(".jpg")) as im:
        assert im.size == (768, 432)
        visual = sha(im.crop((16, 120, 512, 344)).tobytes())
    with tempfile.TemporaryDirectory() as tmp:
        pcm = Path(tmp) / "pcm"
        cmd = (
            "ffmpeg -v error -xerror -threads 1 -i".split()
            + [str(file)]
            + "-map 0:a:0 -ar 48000 -ac 1 -f f32le".split()
            + [str(pcm)]
            + "-map 0:v:0 -filter_threads 1 -vf scale=192:108 -threads 1 -f framemd5 -".split()
        )
        output = subprocess.check_output(cmd).decode().splitlines()
        frames = [
            l.split(",")[-1].strip() for l in output if l and not l.startswith("#")
        ]
        a = np.fromfile(pcm, dtype="<f4")
        peak = float(np.abs(a).max())
        level = round(10 * math.log10(float(np.mean(a**2))), 2)
        assert (
            len(frames) == meta["frames"]
            and frames[0] != frames[-1]
            and abs(a.size / 48000 - meta["duration"]) < 0.04
        ), file
        assert 0.02 < peak and level > -43, file
        return dict(
            name=file.name,
            sha256=meta[".mp4"],
            frames=len(frames),
            seconds=round(meta["duration"], 3),
            audio_seconds=round(a.size / 48000, 3),
            audio_sha256=sha(a.tobytes()),
            peak=round(peak, 4),
            rms_dbfs=level,
            first=frames[0],
            last=frames[-1],
            visual=visual,
        )


if __name__ == "__main__":
    tasks = [
        (s, p) for e in episodes for s in e["steps"] for p in ["question", "correction"]
    ]
    tasks.sort(
        key=lambda task: (
            0 if (folder / (task[0]["id"] + "-" + task[1] + ".json")).exists() else 1
        )
    )
    import time

    def ready(job):
        for _ in range(180):
            if (folder / (job[0]["id"] + "-" + job[1] + ".json")).exists():
                return check(job)
            time.sleep(2)
        raise ValueError(job)

    with concurrent.futures.ThreadPoolExecutor(2) as pool:
        rows = []
        for row in pool.map(ready, tasks):
            rows.append(row)
            print(json.dumps(row), flush=True)
    assert (
        len(rows)
        == len(set(r["sha256"] for r in rows))
        == len(set(r["audio_sha256"] for r in rows))
        == 504
    )
