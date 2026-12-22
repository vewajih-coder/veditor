"""Names from the file, the project and the brief are expected, and spelled as written."""
import unittest

from studio import transcribe


class Names(unittest.TestCase):
    def test_names_come_from_the_file_and_brief(self):
        names = transcribe.proper_names("Top 4 Content Lessons You Need From Hormozi - cut", "b-roll")
        self.assertIn("Hormozi", names)
        self.assertNotIn("Top", names.split(", "))  # under four letters

    def test_a_name_heard_almost_right_is_spelled_as_given(self):
        words = [{"word": "Alex"}, {"word": "Hormozy"}, {"word": "went,"}, {"word": "Lesson"}, {"word": "contend"}, {"word": "Hormozy's"}]
        got = [w["word"] for w in transcribe.fix_names(words, "Alex, Hormozi, Lessons, Content")]
        self.assertEqual(got, ["Alex", "Hormozi", "went,", "Lesson", "contend", "Hormozi's"])

    def test_with_punctuation_it_keeps_the_punctuation(self):
        self.assertEqual(transcribe.fix_names([{"word": "Hormozy,"}], "Hormozi")[0]["word"], "Hormozi,")


if __name__ == "__main__":
    unittest.main()
