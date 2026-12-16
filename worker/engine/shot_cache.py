"""Private lossless cache of rendered app shots. Audio and captions are retimed separately."""
from functools import lru_cache
import gzip
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile

import numpy as np
import PIL


@lru_cache(1)
def engine_version():
    digest = hashlib.sha256((PIL.__version__ + '/' + np.__version__).encode())
    for path in sorted(Path(__file__).parent.glob('*.py')):
        digest.update(path.read_bytes())
    return digest.hexdigest()


def shot_key(plan, shot):
    # Absolute offsets change when an earlier take is corrected. The gesture,
    # transition, wording, trajectory, marks and local sample clock must match.
    start = shot['first']
    relative = dict(shot, first=0, last=shot['last'] - start,
                    sample=shot['sample'] - 1600 * start,
                    endSample=shot['endSample'] - 1600 * start)
    relative.pop('reused', None)
    key = [engine_version(), plan['manifestHash'], plan.get('rigHash'),
           plan['offline'], plan['lesson'], plan['rubric'], plan['scene'], relative]
    return hashlib.sha256(json.dumps(key, sort_keys=True).encode()).hexdigest()


def checksum(file, key):
    sha = hashlib.sha256(key.encode())
    file.seek(32)
    while block := file.read(1024 * 1024):
        sha.update(block)
    return sha.digest()


def frames(plan, shot, draw, sizes, length=1080*1920*3):
    count = shot['last'] - shot['first']
    root = Path(plan['frameCache'])
    key = shot_key(plan, shot)
    path = root / (key + '.rgb.gz')
    if path.is_file() and not path.is_symlink():
        with path.open('rb') as file:
            if file.read(32) == checksum(file, key):
                file.seek(32)
                sizes.add(int.from_bytes(file.read(2), 'big'))
                current = np.zeros(length, dtype=np.uint8)
                with gzip.GzipFile(fileobj=file, mode='rb') as stream:
                    for _ in range(count):
                        delta = np.frombuffer(stream.read(length), dtype=np.uint8)
                        if len(delta) != length:
                            raise ValueError('incomplete_frame')
                        current ^= delta
                        yield current.tobytes()
                    if stream.read(1):
                        raise ValueError('invalid_frame_count')
                shot['reused'] = True
                return
    if shutil.disk_usage(root).free < 1_000_000_000:
        yield from draw()
        return
    # Keep the working file private. The hash includes the key, type size and
    # compressed RGB deltas. Only a complete, verified stream can be reused.
    with tempfile.NamedTemporaryFile(dir=root, delete=False) as file:
        temp = Path(file.name)
        try:
            file.write(bytes(34))
            previous = np.zeros(length, dtype=np.uint8)
            with gzip.GzipFile(filename='', fileobj=file, mode='wb', compresslevel=1) as stream:
                total = 0
                for raw in draw():
                    current = np.frombuffer(raw, dtype=np.uint8)
                    if len(current) != length:
                        raise ValueError('invalid_frame_size')
                    stream.write(current ^ previous)
                    previous = current
                    total += 1
                    yield raw
            if total != count:
                raise ValueError('invalid_frame_count')
            file.seek(32)
            file.write(min(sizes).to_bytes(2, 'big'))
            digest = checksum(file, key)
            file.seek(0)
            file.write(digest)
            file.flush()
            os.replace(temp, path)
        finally:
            temp.unlink(missing_ok=True)
