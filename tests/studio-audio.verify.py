"""Compare the actual AAC signature and split challenge sound to their sources."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys

import numpy as np

RATE = 12000
FRAME = RATE // 30


def samples(file):
    data = subprocess.check_output([
        'ffmpeg', '-v', 'error', '-nostdin', '-xerror', '-threads', '1',
        '-protocol_whitelist', 'file', '-f', 'mov', '-i', str(file), '-map', '0:a:0',
        '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'])
    return np.frombuffer(data, dtype='<i2').astype('f8')


def match(a, b):
    # Allow at most one frame of encoder padding. Evaluate every possible
    # delay with FFT cross-correlation, normalized by both signal energies.
    if not len(a) or abs(len(a) - len(b)) > FRAME + 5:
        raise ValueError('Durées incompatibles')
    a = a[:len(b)]
    b = b[:len(a)]
    size = len(a) * 2
    spectrum = np.fft.rfft(a, size) * np.conj(np.fft.rfft(b, size))
    corr = np.fft.irfft(spectrum, size)
    k = int(corr.argmax())
    lag = k if k < size // 2 else k - size
    score = float(corr[k] / np.sqrt(np.dot(a, a) * np.dot(b, b)))
    if not score >= .90 or abs(lag) > FRAME:
        raise ValueError('Décalage ou son différent')
    return dict(correlation=round(score, 5), deltaMs=round(lag * 1000 / RATE, 3))


def main(week, library):
    kit = Path(os.environ['PACO_KIT_DIR'])
    manifest = (kit / 'manifeste.json').read_bytes()
    if hashlib.sha256(manifest).hexdigest() != '26165da82057a5548006e0782f6de2e2b156f1f7dfd07b7f5daddddc3184587c':
        raise ValueError('Manifeste du kit invalide')
    reference = kit / 'Mon-Mono-Outro-v2.mp4'
    files = {f['path']: f['sha256'] for f in json.loads(manifest)['files']}
    if hashlib.sha256(reference.read_bytes()).hexdigest() != files[reference.name]:
        raise ValueError('Signature altérée')
    ref = samples(reference)[:138 * FRAME]
    for folder, count in [(week, 7), (library, 30)]:
        for i in range(1, count + 1):
            social = count == 7
            name = f'{i:02}' if social else f'paco-app-{i:02}'
            path = folder / name
            info = path.with_suffix('.json') if social else path / 'manifest.json'
            report = json.loads(info.read_text())
            audio = samples(path.with_suffix('.mp4') if social else path / 'episode.mp4')
            start = report['outro']['first'] * FRAME
            proof = dict(id=name, outroAudio=match(ref, audio[start:]))
            if not social and report['shots'][1]['kind'] == 'countdown':
                timer = report['shots'][1]
                question = audio[:timer['first'] * FRAME]
                answer = audio[timer['last'] * FRAME:report['outro']['last'] * FRAME]
                proof['questionAudio'] = match(question, samples(path / 'question.mp4'))
                proof['correctionAudio'] = match(answer, samples(path / 'correction.mp4'))
            print(json.dumps(proof), flush=True)


if __name__ == '__main__':
    main(Path(sys.argv[1]), Path(sys.argv[2]))
