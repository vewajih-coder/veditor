import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from studio import words  # noqa: E402


class Understood(unittest.TestCase):
    def test_a_plain_script_stays_a_script(self):
        self.assertEqual(words.understood("Water boils at 100 degrees.\nWe met at 10:30 in the lab.\n\nThen it clicked.")["kind"], "script")

    def test_subtitles_have_block_times(self):
        g = words.understood("1\n00:00:01,000 --> 00:00:03,500\nWater boils\nat a hundred\n\n2\n00:00:04,000 --> 00:00:05,000\nThen it clicks.\n", ".srt")
        self.assertEqual(g["kind"], "blocks")
        self.assertEqual([(c["start"], c["end"], c["text"]) for c in g["cues"]], [(1, 3.5, "Water boils at a hundred"), (4, 5, "Then it clicks.")])
        self.assertEqual((g["words"][0]["start"], g["words"][4]["end"]), (1, 3.5))

    def test_one_word_per_subtitle_is_word_by_word(self):
        g = words.understood("WEBVTT\n\n" + "\n".join(f"00:00:0{i}.000 --> 00:00:0{i}.500\nword{i}\n" for i in range(5)), ".vtt")
        self.assertEqual((g["kind"], len(g["words"]), g["words"][2]), ("words", 5, {"word": "word2", "start": 2, "end": 2.5}))

    def test_time_codes_in_text(self):
        for text in ("[00:01:23] Water boils\n[00:01:26] Then it clicks.", "00:01:23,000 Water boils\n00:01:26,000 Then it clicks.", "1:23\nWater boils\n1:26\nThen it clicks."):
            g = words.understood(text)
            self.assertEqual([(c["start"], c["text"]) for c in g["cues"]], [(83, "Water boils"), (86, "Then it clicks.")], text)
            self.assertEqual(g["cues"][0]["end"], 86)

    def test_premiere_text_counts_frames(self):
        g = words.understood("00:00:01:15 - 00:00:03:00\nSpeaker 1\nWater boils\n\n00:00:04:00 - 00:00:05:00\nSpeaker 1\nThen it clicks.", fps=30)
        self.assertTrue(g["frames"])
        self.assertEqual([(c["start"], c["end"], c["text"]) for c in g["cues"]], [(1.5, 3, "Water boils"), (4, 5, "Then it clicks.")])

    def test_json_words(self):
        g = words.understood('{"words": [{"type": "word", "text": "Hi", "start": 0, "end": 0.2}, {"type": "spacing", "start": 0.2, "end": 0.4}, {"type": "word", "text": "there.", "start": 0.4, "end": 1}]}', ".json")
        self.assertEqual([w["word"] for w in g["words"]], ["Hi", "there."])

    def test_a_word_without_a_time_sits_between_its_neighbours(self):
        got = words.placed({"text": "in 2024 it", "start": 0, "end": 3}, [{"start": 0.5, "end": 0.7}, {}, {"start": 1.5, "end": 1.8}])
        self.assertEqual(got[1], {"word": "2024", "start": 0.7, "end": 1.5})
        self.assertIsNone(words.placed({"text": "one two", "start": 0, "end": 1}, [{"start": 0, "end": 1}]))

    def test_times_from_what_whisper_heard(self):
        heard = [{"word": "Water", "start": 1.1, "end": 1.4}, {"word": "boils", "start": 1.5, "end": 1.9}, {"word": "hotly", "start": 2, "end": 2.2}]
        got = words.matched({"text": "Water boils, hot", "start": 1, "end": 2.5}, heard)
        self.assertEqual([(w["word"], w["start"]) for w in got], [("Water", 1.1), ("boils,", 1.5), ("hot", 1.9)])


if __name__ == "__main__":
    unittest.main()
