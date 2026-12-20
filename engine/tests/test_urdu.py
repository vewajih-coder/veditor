import tempfile
import unittest
from pathlib import Path
from unittest import mock

import numpy as np
import soundfile as sf

from studio import story, tts, transcribe, urdu, voices


class Numbers(unittest.TestCase):
    def test_the_list_is_complete(self):
        self.assertEqual(len(urdu.UNDER), 100)
        self.assertEqual(len(set(urdu.UNDER)), 100)
        self.assertEqual([urdu.UNDER[n] for n in (12, 24, 50, 80, 99)], ["بارہ", "چوبیس", "پچاس", "اسی", "ننانوے"])

    def test_digits_are_written_out(self):
        for text, said in (("مارچ 2024 میں", "مارچ دو ہزار چوبیس میں"), ("350 ڈبے", "تین سو پچاس ڈبے"), ("۱۲ دن", "بارہ دن"), ("1947", "انیس سو سینتالیس"), ("1,250,000", "بارہ لاکھ پچاس ہزار"),
                           ("25%", "پچیس فیصد"), ("$40", "چالیس ڈالر"), ("3.5", "تین اعشاریہ پانچ"), ("007", "صفر صفر سات"), ("کوئی نمبر نہیں", "کوئی نمبر نہیں")):
            self.assertEqual(urdu.spoken(text), said)

    def test_english_words_go_to_the_voice_in_english_letters(self):
        for text, said in (("اس نے میری ویڈیو دیکھی۔", "اس نے میری video دیکھی۔"), ("میں نے Premiere میں کام کیا اور یو ٹیوب پر ویڈیوز لگائیں", "میں نے Premiere میں کام کیا اور YouTube پر videos لگائیں"),
                           ("MP4 فائل اور 4K", "MP4 فائل اور 4K"), ("2 ویڈیو", "دو video"), ("لائکن", "لائکن")):
            self.assertEqual(urdu.spoken(text), said)

    def test_hindi_letters_are_never_spoken_or_used(self):
        urdu.in_urdu(["اس نے میری video دیکھی", "plain English"])
        with self.assertRaises(SystemExit) as stopped:
            urdu.in_urdu(["ٹھیک ہے", "उसने मेरी video देखी"])
        self.assertIn("1 line is in Hindi letters", str(stopped.exception))
        good, bad = {"sections": ["اردو"]}, {"sections": ["हिन्दी"]}
        with mock.patch.object(story.llm, "ask_json", side_effect=[bad, good]) as asked:
            self.assertEqual(story.ask_in({"language": "Urdu"}, "s", "u"), good)
            self.assertIn("Urdu alphabet", asked.call_args.args[1])
        with mock.patch.object(story.llm, "ask_json", return_value=bad), self.assertRaises(SystemExit):
            story.ask_in({"language": "Urdu"}, "s", "u")
        with mock.patch.object(story.llm, "ask_json", return_value=bad):
            self.assertEqual(story.ask_in({}, "s", "u"), bad)


def tone(seconds, rate=voices.RATE):
    return (0.3 * np.sin(2 * np.pi * 150 * np.arange(int(seconds * rate)) / rate)).astype(np.float32)


class Phrases(unittest.TestCase):
    def test_spans_are_the_parts_with_speech(self):
        quiet = np.zeros(int(1.2 * voices.RATE), np.float32)
        got = transcribe.spans(np.concatenate([quiet, tone(2), quiet, tone(3), quiet]), voices.RATE)
        self.assertEqual(len(got), 2)
        self.assertAlmostEqual(got[0][0], 1.2, delta=0.3)
        self.assertAlmostEqual(got[1][1], 7.4, delta=0.4)

    def test_enough_english_is_used_with_its_words(self):
        heard = [{"start": i * 4.0, "end": i * 4.0 + 3.5, "text": "a b c d", "language": "ur" if i == 2 else "en", "sure": 0.95, "p": -0.2} for i in range(6)]
        used, known = voices.best_phrases(heard)
        self.assertTrue(known)
        self.assertNotIn("ur", {p["language"] for p in used})


class Urdu(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name) / "my-x"
        self.d.mkdir()
        p = mock.patch.object(voices, "VOICES", self.d.parent)
        p.start()
        self.addCleanup(p.stop)
        sf.write(self.d / "ref.wav", tone(20), voices.RATE)
        (self.d / "ref.txt").write_text("all of it", encoding="utf-8")

    def test_the_urdu_recording_stays_short(self):
        voices.urdu_reference(self.d, [(tone(5), "ایک"), (tone(9), "دو"), (tone(5), "تین")])
        self.assertLess(sf.info(self.d / "ref-ur.wav").duration, voices.URDU + 1)
        self.assertEqual((self.d / "ref-ur.txt").read_text(encoding="utf-8"), "ایک تین")

    def test_a_long_recording_is_cut_once_for_urdu(self):
        heard = [{"start": 0.0, "end": 8.0, "text": "first", "language": "en", "p": -0.2}, {"start": 8.5, "end": 18.0, "text": "second", "language": "en", "p": -0.1}]
        with mock.patch.object(transcribe, "phrases", return_value=heard) as ask:
            for _ in range(2):
                ref, words = voices.reference("my-x", True)
        self.assertEqual((Path(ref).name, ask.call_count), ("ref-ur.wav", 1))
        self.assertIn(words, ("first", "second"))
        self.assertEqual(Path(voices.reference("my-x", False)[0]).name, "ref.wav")

    def test_each_language_has_its_engine_and_only_one_is_loaded(self):
        loaded = []

        class Fake:
            sr = voices.RATE

            def say(self, text):
                return np.zeros(10, np.float32)

        voices.urdu_reference(self.d, [(tone(5), "ایک")])
        with mock.patch.object(tts, "load", side_effect=lambda name, **kw: loaded.append((name, Path(kw["ref"]).name)) or Fake()):
            v = voices.Own("my-x")
            for line in ("Hello.", "Again.", "یہ اردو ہے", "Back."):
                v.say(line)
        self.assertEqual(loaded, [("qwen3", "ref.wav"), ("omnivoice", "ref-ur.wav"), ("qwen3", "ref.wav")])


if __name__ == "__main__":
    unittest.main()
