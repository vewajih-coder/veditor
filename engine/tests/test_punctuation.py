"""Subtitle files without punctuation, when he switched it off."""
import tempfile
import unittest
from pathlib import Path

from studio import words


class Punctuation(unittest.TestCase):
    def test_the_marks_go_and_the_words_stay(self):
        self.assertEqual([words.unpunctuated(w) for w in ["world,", "(yes)", "end.", "don't", "well-known", '"quoted"', "—", "why?"]],
                         ["world", "yes", "end", "don't", "well-known", "quoted", "", "why"])

    def test_srt_without_punctuation(self):
        said = [{"word": "Hello,", "start": 0.0, "end": 0.4}, {"word": "world.", "start": 0.4, "end": 0.9}, {"word": "—", "start": 0.9, "end": 1.0}]
        with tempfile.TemporaryDirectory() as d:
            words.written(Path(d), "v", said, punctuation=False)
            text = (Path(d) / "v.srt").read_text(encoding="utf-8")
            self.assertIn("Hello world", text)
            self.assertNotIn(",", text.split("\n", 2)[2])
            words.written(Path(d), "w", said)
            self.assertIn("Hello, world.", (Path(d) / "w.srt").read_text(encoding="utf-8"))


if __name__ == "__main__":
    unittest.main()
