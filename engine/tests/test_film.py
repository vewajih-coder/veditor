import unittest

import numpy as np

from studio import film


def a_film():
    return {"version": 3, "approved": {"t1": True, "t2": True}, "names": [], "notes": [{"id": "n1", "at": 5.0, "state": "open"}, {"id": "n2", "at": 5.0, "state": "applied"}],
            "words": [{"word": w, "start": i * 1.0, "end": i + 0.9} for i, w in enumerate("one to three four five six".split())],
            "lines": [{"id": "a", "start": 0.0, "end": 2.9}, {"id": "b", "start": 3.0, "end": 5.9}],
            "scenes": [{"id": "x", "type": "statement", "track": "t1", "idea": "", "text": "One two three.", "start": 0.0, "end": 3.0, "props": {"text": "One"}},
                       {"id": "y", "type": "list", "track": "t2", "idea": "", "text": "Four five six.", "start": 3.0, "end": 6.7, "props": {"items": [{"text": "Four"}, {"text": "Six", "at": 2.0}]}}]}


class Times(unittest.TestCase):
    def test_graphics_stay_with_their_words(self):
        f = a_film()
        film.follow(f, [{"id": "a", "start": 0.0, "end": 5.8}, {"id": "b", "start": 6.0, "end": 11.8}])
        self.assertEqual([(s["start"], s["end"]) for s in f["scenes"]], [(0.0, 6.0), (6.0, 12.6)])
        self.assertEqual(f["scenes"][1]["props"]["items"][1]["at"], 4.0)
        self.assertAlmostEqual(f["notes"][0]["at"], 10.0, 2)
        self.assertEqual(f["notes"][1]["at"], 5.0)

    def test_a_scene_never_moves_into_its_neighbour(self):
        s = a_film()["scenes"]
        film.move(s, 1, 1.5, None)
        self.assertEqual((s[0]["end"], s[1]["start"]), (1.5, 1.5))
        film.move(s, 1, -4, None)
        self.assertEqual((s[0]["end"], s[1]["start"]), (1.0, 1.0))

    def test_corrected_subtitles_come_back(self):
        f = a_film()
        f["lines"][0]["shown"] = "one two three"
        film.correct(f)
        self.assertEqual([w["word"] for w in f["words"]], "one two three four five six".split())
        self.assertEqual(f["words"][1]["start"], 1.0)


class Voice(unittest.TestCase):
    """Two lines of one second each, as tones, joined the way the preview and the export hear them."""

    def setUp(self):
        import json, tempfile
        from pathlib import Path

        import soundfile as sf

        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.project = Path(self.tmp.name)
        folder = self.project / "audio" / "takes"
        folder.mkdir(parents=True)
        t = np.arange(24000) / 24000
        for n in "ab":
            sf.write(folder / f"{n}-1.wav", (0.2 * np.sin(2 * np.pi * 220 * t)).astype(np.float32), 24000)
            (folder / f"{n}-1.json").write_text(json.dumps({"seconds": 1.0, "words": [{"word": "one", "start": 0.0, "end": 0.5}, {"word": "two", "start": 0.5, "end": 1.0}]}), encoding="utf-8")

    def joined(self, **say):
        f = {"voice": {"speed": 1.0, "pitch": 0, "gap": 0.4}, "lines": [{"id": n, "text": "one two", "take": f"{n}-1", **({"say": say[n]} if n in say else {})} for n in "ab"]}
        return f, film.join(self.project, "main", f)

    def test_a_line_can_have_its_own_pauses(self):
        _, lines = self.joined(a={"before": 0.5, "after": 0.3}, b={"before": 0.2})
        self.assertAlmostEqual(lines[0]["start"], 0.5, 1)
        self.assertAlmostEqual(lines[1]["start"], 0.5 + 1 + 0.3 + 0.4 + 0.2, 1)

    def test_pauses_shrink_to_fit_the_length_he_set_and_it_says_when_the_words_are_too_long(self):
        from unittest import mock

        (self.project / "project.json").write_text("{}", encoding="utf-8")
        with mock.patch.object(film.story, "load", return_value={}), mock.patch.object(film.story, "cuts", return_value={"main": {"minutes": (2 + 0.8 + 0.2) / 60}}):
            _, lines = self.joined()
        self.assertLess(lines[1]["start"] - lines[0]["end"], 0.39)
        self.assertGreater(lines[1]["start"] - lines[0]["end"], 0.1)
        with mock.patch.object(film.story, "load", return_value={}), mock.patch.object(film.story, "cuts", return_value={"main": {"minutes": 1 / 60}}), \
                mock.patch.object(film, "notice") as told:
            self.joined()
        self.assertIn("longer than the 1 s", told.call_args[0][0])

    def test_a_slower_line_moves_its_words_and_leaves_the_other_one(self):
        f, lines = self.joined(b={"speed": 0.8, "pitch": -2})
        self.assertAlmostEqual(lines[0]["end"] - lines[0]["start"], 1.0, 1)
        self.assertAlmostEqual(lines[1]["end"] - lines[1]["start"], 1.25, 1)
        self.assertAlmostEqual(f["words"][3]["start"] - lines[1]["start"], 0.625, 1)
        self.assertNotEqual(f["sound"], self.joined()[0]["sound"])

    def test_a_stressed_word_is_louder_than_its_neighbour(self):
        x = film.stress(np.full(24000, 0.2, np.float32), 24000, [{"start": 0.0, "end": 0.5}, {"start": 0.5, "end": 1.0}], [1])
        self.assertAlmostEqual(float(x[4000]), 0.2, 3)
        self.assertGreater(float(x[18000]), 0.3)

    def test_settings_that_change_nothing_are_not_kept(self):
        self.assertIsNone(film.said_as({"speed": 1, "pitch": 0, "before": 0, "strong": [9]}, "one two"))
        self.assertEqual(film.said_as({"speed": 9, "strong": [1, 1]}, "one two"), {"speed": 1.5, "strong": [1]})


class Notes(unittest.TestCase):
    def test_only_the_scene_with_a_note_changes(self):
        f = a_film()
        note = {"id": "n1", "at": 1, "track": "t1", "text": "Say two", "state": "open"}
        before = f["scenes"][1]
        done = film.apply(f, {"x": [note]}, [{"id": "y", "type": "statement", "props": {"text": "No"}}, {"id": "x", "type": "statement", "props": {"text": "Two", "src": "C:/x.png"}, "said": "Now two."}], {"statement", "list"}, [])
        self.assertEqual(done, ["x"])
        self.assertIs(f["scenes"][1], before)
        self.assertEqual(f["scenes"][0]["props"], {"text": "Two"})
        self.assertEqual((note["state"], note["version"], f["approved"]), ("applied", 4, {"t2": True}))

    def test_a_note_that_could_not_be_done_stays_open_with_the_reason(self):
        f = a_film()
        s, note = f["scenes"][0], {"id": "n1", "at": 1, "track": "t1", "text": "Sing", "state": "open"}
        self.assertEqual(film.apply(f, {"x": [note]}, [{**s, "said": "It can not sing."}], {s["type"]}, []), [])
        self.assertEqual((note["state"], note["said"]), ("open", "It can not sing."))

    def test_a_scene_can_have_its_own_colours(self):
        f = a_film()
        film.apply(f, {"x": [{"track": "t1", "state": "open"}]}, [{"id": "x", "type": "statement", "props": {"text": "Two", "colours": {"text": "#0000FF", "background": "#FFFFFF", "primary": "blue"}}}], {"statement"}, [])
        self.assertEqual(f["scenes"][0]["props"]["colours"], {"text": "#0000FF"})

    def test_an_incomplete_answer_changes_nothing(self):
        f = a_film()
        self.assertEqual(film.apply(f, {"y": [{"track": "t2", "state": "open"}]}, [{"id": "y", "type": "list", "props": {"items": []}}], {"list"}, []), [])


class Flashes(unittest.TestCase):
    def found(self, values, part=1.0):
        v = np.full((len(values), 100), 0.5)
        v[:, :int(100 * part)] = np.array(values)[:, None]
        return film.merged(film.turns(v, 0.1, v, 0.8), len(v))

    def test_fast_flashing_is_found(self):
        self.assertTrue(self.found([i // 3 % 2 for i in range(90)]))  # five flashes a second

    def test_slow_changes_and_small_ones_are_not(self):
        self.assertEqual(self.found([i // 10 % 2 for i in range(120)]), [])  # one and a half a second
        self.assertEqual(self.found([i // 3 % 2 for i in range(90)], 0.2), [])
        self.assertEqual(self.found([0.5 + 0.04 * (i // 3 % 2) for i in range(90)]), [])
        self.assertEqual(self.found(list(np.linspace(0, 1, 90))), [])


if __name__ == "__main__":
    unittest.main()
