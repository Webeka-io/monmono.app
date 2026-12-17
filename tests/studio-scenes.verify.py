"""Local renderer checks. Run with the worker's Python, outside the web server."""
from functools import lru_cache
import hashlib
import json
import os
from pathlib import Path
import sys
import tempfile
import unittest

from PIL import Image, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'worker' / 'engine'))
from actor import SHAPES, speech
from classroom import scene
from shot_cache import frames, shot_key


class Shots(unittest.TestCase):
    def test_bilabial_closure_and_end_pose(self):
        for token in 'pbmPBM':
            shot = dict(sample=1600, endSample=49600, marks=[
                [0.0, 'a'], [0.5, token], [0.509, 'a']])
            self.assertEqual(speech(shot, .5), SHAPES['m'])
            self.assertEqual(speech(shot, .6), SHAPES['a'])
            self.assertEqual(speech(shot, 1), SHAPES[' '])
            self.assertEqual(speech(shot, 2), SHAPES[' '])

    def test_cache_integrity_and_relative_clock(self):
        with tempfile.TemporaryDirectory() as root:
            plan = dict(frameCache=root, manifestHash='kit', rigHash='poses',
                        lesson=10, scene='paco-app-10', rubric='defi', offline=True)
            shot = dict(first=0, last=3, sample=0, endSample=4500, text='La rue')
            shifted = dict(shot, first=2, last=5, sample=3200, endSample=7700)
            self.assertEqual(shot_key(plan, shot), shot_key(plan, shifted))
            for change in [dict(text='Autre rue'), dict(gesture='route'), dict(endSample=4501)]:
                self.assertNotEqual(shot_key(plan, shot), shot_key(plan, shot | change))
            for change in [dict(offline=False), dict(rigHash='mise à jour'), dict(lesson=11)]:
                self.assertNotEqual(shot_key(plan, shot), shot_key(plan | change, shot))
            rgb = [bytes([v]) * 60 for v in [255, 0, 130]]
            draw = lambda: iter(rgb)
            sizes = {42}
            self.assertEqual(list(frames(plan, shot, draw, sizes, 60)), rgb)
            if not list(Path(root).glob('*.gz')):
                self.skipTest("Espace disque inférieur à la réserve de sécurité")
            sizes.clear()
            cached = list(frames(plan, shifted, lambda: self.fail('nouveau rendu'), sizes, 60))
            self.assertEqual(cached, rgb)
            self.assertTrue(shifted['reused'])
            self.assertEqual(sizes, {42})
            path = next(Path(root).glob('*.gz'))
            path.write_bytes(path.read_bytes()[:-2])
            self.assertEqual(list(frames(plan, shot, draw, sizes, 60)), rgb)
            self.assertFalse(shot.get('reused', False))

    @unittest.skipUnless(os.environ.get('PACO_KIT_DIR'), 'Kit requis')
    def test_animation_and_replay(self):
        kit = Path(os.environ['PACO_KIT_DIR'])
        manifest = (kit / 'manifeste.json').read_bytes()
        self.assertEqual(hashlib.sha256(manifest).hexdigest(),
                         '26165da82057a5548006e0782f6de2e2b156f1f7dfd07b7f5daddddc3184587c')
        files = {f['path']: f['sha256'] for f in json.loads(manifest)['files']}
        timeline = (kit / 'timeline.json').read_bytes()
        self.assertEqual(hashlib.sha256(timeline).hexdigest(), files['timeline.json'])
        path = json.loads(timeline)['assets']['font_bold']
        self.assertEqual(hashlib.sha256((kit / path).read_bytes()).hexdigest(), files[path])

        @lru_cache(None)
        def font(size):
            return ImageFont.truetype(str(kit / path), size)

        def sample(number, kind, t, replay=False, index=2):
            frame = Image.new('RGB', (1080, 1920))
            scene(frame, number, dict(index=index, kind=kind), t, replay, font)
            return hashlib.sha256(frame.crop((60, 644, 1020, 1604)).tobytes()).digest()

        for number in range(1, 31):
            with self.subTest(lesson=number):
                # The parking demonstration intentionally starts stationary.
                index = 6 if number == 15 else 2
                samples = [sample(number, 'question', t, index=index) for t in (0, .28, .82)]
                self.assertGreater(len(set(samples)), 1)
                if number == 15:
                    self.assertEqual(sample(15, 'advice', 0, index=8),
                                     sample(15, 'advice', 1, index=8))
                if number in (4, 8, 9, 10, 11, 12, 16, 18, 19, 20, 22, 24):
                    self.assertEqual(sample(number, 'countdown', 0), sample(number, 'countdown', 1))
                    self.assertNotEqual(sample(number, 'answer', .82, True), samples[-1])


if __name__ == '__main__':
    unittest.main()
