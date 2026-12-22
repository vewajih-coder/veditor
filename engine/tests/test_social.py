import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from studio import social
from studio.head import write


class Limits(unittest.TestCase):
    def test_every_platform_and_field_has_a_limit(self):
        self.assertEqual(list(social.PLATFORMS), ["youtube", "shorts", "reels", "tiktok", "facebook", "linkedin", "x"])
        self.assertEqual(social.limit("youtube", "title"), (100, None))
        self.assertEqual(social.limit("x", "description"), (280, None))
        self.assertEqual(social.limit("reels", "hashtags"), (150, 5))
        self.assertIn("chapters", social.PLATFORMS["youtube"]["fields"])
        self.assertNotIn("chapters", social.PLATFORMS["shorts"]["fields"])
        self.assertNotIn("tags", social.PLATFORMS["tiktok"]["fields"])

    def test_text_is_cut_at_a_word_under_the_limit(self):
        got = social.fit("x", "description", "word " * 80)
        self.assertLessEqual(len(got), 280)
        self.assertTrue(got.endswith("word"))
        self.assertEqual(social.fit("youtube", "title", "  Short title "), "Short title")

    def test_hashtags_keep_whole_tags_and_the_most_allowed(self):
        self.assertEqual(social.fit("x", "hashtags", "#one two, #three #one #four"), "#one #two")
        self.assertEqual(social.fit("reels", "hashtags", " ".join(f"#t{i}" for i in range(20))).count("#"), 5)

    def test_youtube_tags_count_quotes_and_commas(self):
        self.assertEqual(social.tag_chars(["a b", "cd"]), 3 + 2 + 2 + 1)
        self.assertEqual(social.count("tags", "a b, cd"), 8)
        got = social.fit("youtube", "tags", ", ".join(["kettle boiling sound"] * 3 + [f"tag{i:03d}" for i in range(100)]))
        self.assertLessEqual(social.count("tags", got), 500)
        self.assertEqual(got.count("kettle boiling sound"), 1)

    def test_chapters_follow_youtube_rules(self):
        self.assertEqual(social.chapters([(3.2, "Intro"), (40, "Why"), (95.5, "How")], 200), "0:00 Intro\n0:40 Why\n1:35 How")
        self.assertEqual(social.chapters([(0, "A"), (5, "too close"), (40, "B"), (80, "C")], 200), "0:00 A\n0:40 B\n1:20 C")
        self.assertEqual(social.chapters([(0, "A"), (40, "B")], 200), "")
        self.assertEqual(social.clock(3725), "1:02:05")


class Output(unittest.TestCase):
    RES = {"platforms": {"youtube": {"title": ["A title", "A title", "x" * 150], "hashtags": ["#a #b"], "tags": ["kettle, tea"]}, "x": {"description": ["y " * 200]}},
           "chapters": [["Start", "Middle", "End"]]}

    def test_posts_have_options_limits_and_chapters(self):
        posts = social.posts_from(self.RES, "0:00 One\n0:40 Two\n1:20 Three")
        yt = {f["id"]: f for f in posts["platforms"][0]["fields"]}
        self.assertEqual(yt["title"]["options"][0], "A title")
        self.assertEqual(len(yt["title"]["options"]), 2)
        self.assertLessEqual(len(yt["title"]["options"][1]), 100)
        self.assertEqual(yt["chapters"]["options"], ["0:00 One\n0:40 Two\n1:20 Three", "0:00 Start\n0:40 Middle\n1:20 End"])
        self.assertEqual(yt["hashtags"]["items"], 15)
        x = {f["id"]: f for f in posts["platforms"][-1]["fields"]}
        self.assertEqual(x["pinned"]["label"], "First reply")
        self.assertLessEqual(len(x["description"]["options"][0]), 280)

    def test_regenerating_one_field_keeps_the_others(self):
        old = social.posts_from(self.RES, "")
        new = social.posts_from({"platforms": {"youtube": {"title": ["New one"], "tags": ["other"]}}}, "", old, ("youtube", "title"))
        yt = {f["id"]: f for f in new["platforms"][0]["fields"]}
        self.assertEqual(yt["title"]["options"], ["New one"])
        self.assertEqual(yt["tags"]["options"], ["kettle, tea"])

    def test_markdown_lists_every_option_with_its_count(self):
        md = social.markdown("Kettles", social.posts_from(self.RES, ""))
        self.assertTrue(md.startswith("# Social posts: Kettles\n"))
        self.assertIn("## YouTube long-form", md)
        self.assertIn("### YouTube tags", md)
        self.assertIn("Option 1 (7 of 100 characters)", md)
        self.assertIn("```text\nkettle, tea\n```", md)
        self.assertIn("Nothing was posted", md)

    def test_only_exports_inside_renders_are_used(self):
        with tempfile.TemporaryDirectory() as d:
            project = Path(d)
            inside = project / "renders" / "v1"
            write(project / "renders" / "exports.json", [{"cut": "main", "version": 1, "folder": str(inside)}, {"cut": "main", "version": 2, "folder": str(project.parent)}])
            self.assertEqual(social.latest(project, "main", str(inside))["version"], 1)
            with self.assertRaises(SystemExit):
                social.latest(project, "main", None)
            with self.assertRaises(SystemExit):
                social.latest(project, "vertical", None)


if __name__ == "__main__":
    unittest.main()
