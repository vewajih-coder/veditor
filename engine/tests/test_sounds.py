import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np
import soundfile as sf

from studio import sounds

SHARED = Path(__file__).parents[2] / "shared" / "sound-check.json"


def clicks(bpm: float, first: float, seconds: float, rate=22050):
    """Music with one steady beat over a soft noise."""
    x = np.random.default_rng(1).standard_normal(int(seconds * rate)) * 0.01
    t = np.arange(int(0.08 * rate)) / rate
    for b in np.arange(first, seconds - 0.1, 60 / bpm):
        i = int(b * rate)
        x[i:i + len(t)] += np.sin(2 * np.pi * 180 * t) * np.exp(-t * 60)
    return x.astype(np.float32)


class Beats(unittest.TestCase):
    def test_every_beat_is_found_to_the_end_of_a_long_piece(self):
        for bpm, first in ((114, 0.2), (97.5, 0.41), (128, 0.0)):
            got, at = sounds.beats(clicks(bpm, first, 150), 22050)
            self.assertAlmostEqual(got, bpm, 0)
            worst = max(min(abs(a - b) for a in at) for b in np.arange(first, 149, 60 / bpm))
            self.assertLess(worst, 0.035, f"{bpm}: {got}")

    def test_noise_has_no_beat(self):
        self.assertIsNone(sounds.beats(np.random.default_rng(2).standard_normal(22050 * 20).astype(np.float32), 22050))


def a_film(**more):
    return {"duration": 20.0, "lines": [{"id": "a", "start": 0.0, "end": 9.0}, {"id": "b", "start": 9.1, "end": 19.0, "new": True}], "words": [], "names": [], "effects": [], "music": None,
            "scenes": [{"id": "x", "type": "title", "start": 0.0, "end": 4.1, "props": {}}, {"id": "y", "type": "number", "start": 4.1, "end": 9.1, "props": {"at": 0.5}},
                       {"id": "z", "type": "list", "start": 9.1, "end": 19.8, "props": {"items": [{"at": 2.0}]}}], **more}


class FakeMaker:
    """Answers as the worker does, with a short click, and finds a fault in the first take of every sound."""

    def __init__(self):
        self.asked = []

    def ask(self, words, seconds, seed, loud, out, listen=False):
        self.asked.append((words, seed))
        sf.write(out, np.r_[np.zeros(480), 0.5, np.zeros(4319)].astype(np.float32), 48000)
        return {"ok": True, "id": "paper/swish", "seconds": 0.1, "peak": 0.01, "flags": ["CLICK"] if seed == 0 else []}


class Planned(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        for k, v in (("load", {"name": "x", "look": "clean"}), ("look_words", "plain")):
            p = mock.patch(f"studio.story.{k}", return_value=v)
            p.start()
            self.addCleanup(p.stop)

    def test_the_plan_is_used_sparingly_and_his_own_stay(self):
        want = [{"scene": "x", "at": 1.0, "words": "a soft paper swish", "seconds": 0.4, "strength": "quiet", "why": "The card lands."},
                {"scene": "x", "at": 1.5, "words": "another thing", "seconds": 0.4},  # too close
                {"scene": "gone", "at": 0, "words": "a thud"}, {"scene": "y", "at": 3.0, "words": ""}, {"scene": "z", "at": "soon", "words": "a soft paper swish", "seconds": 0.4}]
        f, maker = a_film(effects=[{"id": "e1", "at": 14.0, "name": "Mine"}]), FakeMaker()
        n = sounds.plan(self.d, f, ask=lambda *a, **k: {"sounds": want}, worker=maker)
        self.assertEqual((n, sorted((e["at"], e.get("scene")) for e in f["effects"])), (2, [(1.0, "x"), (9.1, "z"), (14.0, None)]))
        self.assertEqual(maker.asked, [("a soft paper swish", 0), ("a soft paper swish", 1)])  # the faulty take was made again, the sound used twice
        self.assertEqual(len(list((self.d / "audio" / "sounds").glob("*.wav"))), 1)
        got = sounds.listed(self.d, "main", {"name": "x"}, {**f, "effects": [e for e in f["effects"] if e.get("words")]})
        self.assertEqual({t["source"]["licence"] for s in got["sounds"] for t in s["takes"]}, {"procedural"})
        self.assertTrue((self.d / "audio" / "sounds" / "sounds-main.json").is_file())

    def test_off_track_and_baked(self):
        e = {"id": "e1", "file": "a.wav", "name": "a", "seconds": 1.0, "peak": 0.5, "at": 4.2, "volume": -6, "scene": "y"}
        f = a_film(effects=[e])
        self.assertEqual(sounds.heard({"sfx": "off"}, f), [])
        self.assertEqual(sounds.heard({}, f), [e])
        baked, = sounds.heard({"sfx": "baked"}, f)
        self.assertEqual((baked["at"], baked["until"]), (4.5, 9.1))  # it starts with its graphic and ends with it

    def test_effects_go_down_under_the_voice(self):
        e = {"volume": -6, "duck": 6, "until": 9.0}
        loud = sounds.under(e, [[4.0, 5.0]], [1.0, 4.5, 9.0])
        np.testing.assert_allclose(loud, [10 ** (-6 / 20), 10 ** (-12 / 20), 0], atol=0.002)


class Effects(unittest.TestCase):
    def test_suggestions_are_where_they_help_and_never_close_together(self):
        self.assertEqual(sounds.wanted(a_film()), [("hit", 4.7), ("whoosh", 9.1)])
        f = a_film()
        f["scenes"][1]["props"]["at"] = 3
        self.assertEqual(sounds.wanted(f), [("whoosh", 9.1)])

    def test_asking_twice_does_not_double_them_and_his_own_stay(self):
        with tempfile.TemporaryDirectory() as d:
            f = a_film(effects=[{"id": "e1", "at": 1.0, "name": "Mine"}])
            for _ in range(2):
                sounds.change(Path(d), f, {"suggest": True})
        self.assertEqual(sorted((e["name"], e["at"]) for e in f["effects"]), [("Mine", 1.0), ("Soft hit", 4.7), ("Whoosh", 9.1)])
        self.assertEqual(len({e["id"] for e in f["effects"]}), 3)

    def test_every_sound_of_its_own_can_be_made(self):
        for k in sounds.MADE:
            x = sounds.made(k)
            self.assertAlmostEqual(float(np.abs(x).max()), 0.7, 2)
            self.assertLess(float(np.abs(x[-1]).max()), 0.05)

    def test_cuts_go_to_the_beat_and_words_stay(self):
        m = {"file": "m", "name": "m", "seconds": 60, "bpm": 120, "beats": [i * 0.5 for i in range(120)], "volume": -10, "duck": 12, "from": 0}
        f = a_film(music=m, effects=[{"id": "e1", "at": 9.1}])
        with tempfile.TemporaryDirectory() as d:
            sounds.change(Path(d), f, {"snap": True})
        self.assertEqual([s["start"] for s in f["scenes"]], [0.0, 4.0, 9.0])
        self.assertEqual(f["scenes"][0]["end"], 4.0)
        self.assertAlmostEqual(f["scenes"][2]["props"]["items"][0]["at"], 2.1, 2)
        self.assertEqual(f["effects"][0]["at"], 9.0)


class Tracks(unittest.TestCase):
    def test_both_programs_agree(self):
        c = json.loads(SHARED.read_text(encoding="utf-8"))
        m, said = c["music"], sounds.speech(c["words"])
        np.testing.assert_allclose(sounds.level(m, said, [t for t, _ in c["level"]], c["duration"]), [v for _, v in c["level"]], atol=0.002)
        rounds = sounds.loops(m, c["duration"])
        np.testing.assert_allclose([r["at"] for r in rounds], c["loops"], atol=0.002)
        for i, t, v in c["crossing"]:
            self.assertAlmostEqual(float(sounds.crossing(rounds[i], t)), v, 2)
        np.testing.assert_allclose(sounds.beats_on({"music": m, "duration": c["duration"]}), c["beats"], atol=0.002)

    def test_the_tracks_are_as_long_as_the_video_and_the_effect_lands(self):
        with tempfile.TemporaryDirectory() as d:
            d = Path(d)
            sf.write(d / "in.wav", np.repeat(clicks(120, 0, 6, 48000)[:, None], 2, 1), 48000)
            f = a_film(effects=[{"id": "e1", **sounds.take_effect(d, "click"), "at": 5.0}], words=[{"word": "a", "start": 8.0, "end": 12.0}])
            f["music"] = {"file": "in.wav", "name": "in", "seconds": 6.0, "bpm": 120, "beats": [], "volume": 0, "duck": 20, "from": 0}
            self.assertEqual([x[0] for x in sounds.written(d, f, d, 600)], ["Music", "Sound effects"])
            fx, _ = sf.read(d / "Sound effects.wav")
            music, _ = sf.read(d / "Music.wav")
            self.assertEqual((len(fx), len(music)), (960000, 960000))
            self.assertAlmostEqual(np.abs(fx).max(1).argmax() / 48000, 5.0, 1)
            self.assertGreater(np.abs(music[:48000 * 7]).max(), 5 * np.abs(music[48000 * 9:48000 * 11]).max())


if __name__ == "__main__":
    unittest.main()
