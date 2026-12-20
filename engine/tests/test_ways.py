import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np
import soundfile as sf

from studio import film, voices, ways

SHARED = json.loads((Path(__file__).resolve().parents[2] / "shared" / "ways.json").read_text(encoding="utf-8"))["ways"]
CALM = ways.clean(SHARED[0])


def tone(seconds, rate=voices.RATE):
    return (0.3 * np.sin(2 * np.pi * 150 * np.arange(int(seconds * rate)) / rate)).astype(np.float32)


class Ways(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)
        p = mock.patch.object(voices, "VOICES", self.d)
        p.start()
        self.addCleanup(p.stop)
        (self.d / "my-x" / "ways").mkdir(parents=True)
        sf.write(self.d / "my-x" / "ref.wav", tone(4), voices.RATE)
        (self.d / "my-x" / "ref.txt").write_text("usual", encoding="utf-8")

    def test_the_list_is_within_the_limits(self):
        self.assertEqual([w["id"] for w in SHARED], ["calm", "energetic", "trailer", "narrator", "conversational", "news"])
        for w in SHARED:
            self.assertEqual({k: w[k] for k in ways.BETWEEN}, {k: ways.clean(w)[k] for k in ways.BETWEEN})
            self.assertEqual(set(w["read"]), {"English", "Urdu"})

    def test_nothing_odd_gets_through(self):
        self.assertIsNone(ways.clean({"id": "../x"}))
        self.assertIsNone(ways.clean("calm"))
        self.assertEqual(ways.clean({"id": "my-own", "speed": 9, "pitch": True}), {"id": "my-own", "label": "my-own", "speed": 1.4, "pitch": 0.0, "gap": 0.35, "lively": 0.5})

    def test_takes_without_a_way_keep_their_name(self):
        import hashlib

        self.assertEqual(film.key("my-x", "Hello"), hashlib.sha256(b"my-x\nHello").hexdigest()[:12])
        self.assertNotEqual(film.key("my-x", "Hello", CALM), film.key("my-x", "Hello"))

    def test_only_what_changes_the_recording_makes_a_new_take(self):
        faster = {**CALM, "speed": 1.3, "pitch": 2, "gap": 1}
        self.assertEqual(film.key("my-x", "Hello", CALM), film.key("my-x", "Hello", faster))  # Qwen3 has no speed, so it is set afterwards
        self.assertNotEqual(film.key("my-x", "یہ اردو ہے", CALM), film.key("my-x", "یہ اردو ہے", faster))
        self.assertNotEqual(film.key("af_heart", "Hello", CALM), film.key("af_heart", "Hello", faster))
        self.assertEqual(film.key("af_heart", "Hello", CALM), film.key("af_heart", "Hello", {**CALM, "lively": 1}))

    def test_a_recording_of_a_way_is_used_for_that_way_only(self):
        said = []

        class Fake:
            sr, ref, ref_text = voices.RATE, "", ""

            def say(self, text, way=None):
                said.append((Path(self.ref).name, self.ref_text))
                return tone(1)

        before = film.key("my-x", "Hello", CALM)
        sf.write(self.d / "my-x" / "ways" / "calm.wav", tone(4), voices.RATE)
        (self.d / "my-x" / "ways" / "calm.txt").write_text("softly", encoding="utf-8")
        self.assertNotEqual(film.key("my-x", "Hello", CALM), before)
        with mock.patch("studio.tts.load", return_value=Fake()):
            v = voices.Own("my-x")
            v.say("One", CALM)
            v.say("Two", ways.clean(SHARED[1]))
            v.say("Three")
        self.assertEqual(said, [("calm.wav", "softly"), ("ref.wav", "usual"), ("ref.wav", "usual")])

    def test_a_voice_file_keeps_its_ways_and_nothing_else(self):
        import zipfile

        (self.d / "my-x" / "profile.json").write_text('{"name": "X"}', encoding="utf-8")
        sf.write(self.d / "my-x" / "ways" / "calm.wav", tone(4), voices.RATE)
        (self.d / "my-x" / "ways" / "calm.txt").write_text("softly", encoding="utf-8")
        file = self.d / "x.zip"
        voices.export("my-x", file)
        with zipfile.ZipFile(file, "a") as z:
            z.writestr("ways/../../evil.txt", "no")
        voices.bring(file)
        self.assertEqual((self.d / "my-x-2" / "ways" / "calm.txt").read_text(encoding="utf-8"), "softly")
        self.assertFalse(list(self.d.rglob("evil.txt")))

    def test_the_whole_video_and_one_line(self):
        v = {"speed": 1.0, "pitch": 0, "gap": 0.5, "name": "my-x"}
        film.with_way(v, {"way": SHARED[0]})
        self.assertEqual((v["way"]["id"], v["gap"]), ("calm", 0.55))
        v["gap"] = 0.9
        film.with_way(v, {"way": SHARED[0]})
        self.assertEqual(v["gap"], 0.9)  # his own pause stays
        one = {"say": film.said_as({"way": SHARED[2]}, "a b")}
        self.assertEqual([film.way_of({"voice": v}, x)["id"] for x in ({}, one)], ["calm", "trailer"])
        film.with_way(v, {})
        self.assertEqual((v.get("way"), v["gap"]), (None, film.GAP))


if __name__ == "__main__":
    unittest.main()
