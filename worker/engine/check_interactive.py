"""Decode every frame and check the silent drafts against their sidecars."""

import hashlib, json, os, subprocess, concurrent.futures
from pathlib import Path

folder = Path(os.environ["PACO_APP_DIR"])


def check(path):
    meta = json.loads(path.with_suffix(".json").read_text())
    for ext in (".jpg", ".mp4", ".vtt"):
        assert (
            hashlib.sha256(path.with_suffix(ext).read_bytes()).hexdigest() == meta[ext]
        ), path
    assert b"PACO_TEST_ONLY" in path.read_bytes()
    args = (
        "ffmpeg -v error -xerror -threads 1 -i".split()
        + [str(path)]
        + " -vf scale=144:81 -threads 1 -f framemd5 -".split()
    )
    output = subprocess.check_output(args).decode().splitlines()
    hashes = [line.split(",")[-1].strip() for line in output if line and line[0] != "#"]
    assert len(hashes) == meta["frames"] and hashes[0] != hashes[-1], path
    return dict(
        name=path.name,
        frames=len(hashes),
        first=hashes[0],
        last=hashes[-1],
        seconds=meta["duration"],
        sha256=meta[".mp4"],
    )


with concurrent.futures.ThreadPoolExecutor(3) as pool:
    rows = list(pool.map(check, sorted(folder.glob("*.mp4"))))
assert len(rows) == len(set(r["sha256"] for r in rows)) == 504
print(json.dumps(rows, indent=2))
