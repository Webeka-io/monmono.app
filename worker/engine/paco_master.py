"""Private mix and verification using existing cache. Never issues a network request."""

from pathlib import Path
import tempfile, subprocess, concurrent.futures, os, json
import paco_film as f
import paco_finish as inserts
import check_paco_mix as qa
from interactive import save, sha


def finalize(task):
    e, s, phase = task
    path = f.folder / (s["id"] + "-" + phase + ".mp4")
    meta = path.with_suffix(".json")
    item = json.loads(meta.read_text())
    row = verified.get(item[".mp4"])
    if not row or sha(path.read_bytes()) != item[".mp4"]:
        row = qa.check((s, phase))
    if row["peak"] > 0.94:
        record = json.loads((f.cache / (f.key(s[phase]) + ".json")).read_text())
        with tempfile.TemporaryDirectory(dir=f.folder) as temp:
            wav = Path(temp) / "clean.wav"
            out = Path(temp) / "mix.mp4"
            assert f.audio(record, e, phase == "correction", wav) == item["frames"]
            cmd = (
                ["ffmpeg", "-v", "error", "-i", str(path), "-i", str(wav)]
                + (
                    "-map 0:v:0 -map 1:a:0 -c:v copy -af volume=-3dB -c:a aac -b:a 160k -movflags +faststart -metadata comment=PACO_TEST_ONLY"
                ).split()
                + [str(out)]
            )
            subprocess.run(cmd, check=True)
            item[".mp4"] = sha(out.read_bytes())
            item["gain_db"] = -3
            out.replace(path)
            save(meta, item)
            row = qa.check((s, phase))
    assert row["peak"] < 1 and row["name"] == path.name
    return row


if __name__ == "__main__":
    plan = json.loads((Path(os.environ["PACO_APP_DIR"]) / "plan.json").read_text())
    assert len(plan["episodes"]) == 189 and plan["testOnly"]
    save(f.folder / "plan.json", plan)
    qa.episodes = plan["episodes"]
    f.src.actor = lambda key: f.Image.new("RGBA", (1, 1))
    tasks = [
        (e, s, p)
        for e in plan["episodes"]
        for s in e["steps"]
        for p in ["question", "correction"]
    ]
    for special in (False, True):
        if special:
            f.personalize = inserts.insert
            f.engine += sha(Path(inserts.__file__).read_bytes())
        with concurrent.futures.ProcessPoolExecutor(3) as pool:
            missing = list(
                filter(
                    None,
                    pool.map(
                        f.render,
                        [
                            job
                            for job in tasks
                            if (job[0]["id"] in inserts.targets) == special
                        ],
                    ),
                )
            )
            if missing:
                raise ValueError(missing)
    previous = (
        Path(os.environ["PACO_CHECK_LOG"]) if os.environ.get("PACO_CHECK_LOG") else None
    )
    verified = (
        {x["sha256"]: x for x in map(json.loads, previous.read_text().splitlines())}
        if previous
        else {}
    )
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        rows = list(pool.map(finalize, tasks))
    assert (
        len(rows)
        == len(set(r["sha256"] for r in rows))
        == len(set(r["audio_sha256"] for r in rows))
        == 504
    )
    save(f.folder / "validation.json", rows)
    print("OK", len(rows), sum(x["frames"] for x in rows))
