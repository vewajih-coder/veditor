import tempfile
import unittest
from pathlib import Path
from unittest import mock

from studio import llm, stills, story


class OnlyHisFiles(unittest.TestCase):
    def test_an_answer_can_not_link_a_file(self):
        kind, props = story.usable("image", {"search": "a kettle", "src": "C:/secret.png"}, {"image"}, [{"text": "A kettle."}])
        self.assertEqual((kind, props), ("image", {"search": "a kettle"}))

    def test_only_files_of_the_project_are_drawn(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t) / "project"
            (root / "assets").mkdir(parents=True)
            (root / "assets" / "a.jpg").write_text("x")
            (Path(t) / "b.jpg").write_text("x")
            self.assertEqual(Path(stills.inside(root, "assets/a.jpg")), (root / "assets" / "a.jpg").resolve())
            for bad in ("../b.jpg", str(Path(t) / "b.jpg"), "https://example.com/a.jpg", "assets/none.jpg"):
                self.assertEqual(stills.inside(root, bad), "")


class OlderClaude(unittest.TestCase):
    def test_without_the_restricted_mode_it_asks_again(self):
        calls = []

        def run(*a, **k):
            calls.append(llm._confined)
            if llm._confined:
                raise llm.NoSuchOption("error: unknown option '--restricted'")
            return "answer"

        with mock.patch.object(llm, "_run_cli", run), mock.patch.object(llm, "_confined", True):
            self.assertEqual(llm._ask_cli("s", "u"), "answer")
        self.assertEqual(calls, [True, False])


class Pictures(unittest.TestCase):
    ALL = {"gallery", "wipe", "page", "image", "statement"}

    def test_only_he_links_files(self):
        kind, p = story.usable("gallery", {"pictures": [{"search": "a", "src": "C:/x.png", "focus": [2, 0], "move": "spin"}, {"search": "b", "found": [1]}]}, self.ALL, [{"text": "x"}])
        self.assertEqual((kind, p), ("gallery", {"pictures": [{"search": "a"}, {"search": "b"}]}))

    def test_a_linked_file_stays_with_the_same_picture(self):
        new = {"pictures": [{"search": "b"}, {"search": "a"}]}
        story.keep_links({"pictures": [{"search": "a", "src": "assets/a.jpg", "size": [10, 5]}, {"search": "c", "src": "assets/c.jpg"}]}, new)
        self.assertEqual(new, {"pictures": [{"search": "b"}, {"search": "a", "src": "assets/a.jpg", "size": [10, 5]}]})

    def test_a_page_must_come_from_the_facts(self):
        ask = {"url": "https://example.com/a", "find": "14 seconds"}
        self.assertEqual(story.usable("page", ask, self.ALL, [{"text": "x", "facts": [{"url": ask["url"]}]}])[0], "page")
        self.assertEqual(story.usable("page", ask, self.ALL, [{"text": "x", "facts": []}])[0], "statement")

    def test_pages_inside_the_network_are_refused(self):
        for url in ("http://localhost/a", "http://127.0.0.1/", "http://[::1]/", "http://router.local/", "file:///c:/x", "https://me:pw@example.com", "http://2130706433/"):
            self.assertFalse(story.web_page(url), url)
        self.assertTrue(story.web_page("https://www.example.com/a?b=1"))


if __name__ == "__main__":
    unittest.main()


class KindsAndDirections(unittest.TestCase):
    def test_a_story_skips_research_unless_asked(self):
        self.assertFalse(story.researched({"mode": "topic", "kind": "story"}))
        self.assertTrue(story.researched({"mode": "topic", "kind": "story", "researchStory": True}))
        self.assertTrue(story.researched({"mode": "topic"}))
        self.assertEqual(story.kind_of({"mode": "script"}), "own")

    def test_every_direction_reaches_the_brief_in_order(self):
        p = {"name": "Bobo", "mode": "topic", "kind": "story", "direction": "funny, for kids", "scriptDirection": "the cat speaks", "animDirection": "no charts", "formats": ["9:16"]}
        b = story.brief(p, {"minutes": 0.5, "formats": ["9:16"]})
        self.assertIn("funny, for kids", b)
        self.assertIn("the cat speaks", b)
        self.assertNotIn("no charts", b)  # only the storyboard reads the animation direction
        self.assertIn("a story", b)
        self.assertLess(b.index("funny"), b.index("the cat speaks"))
        self.assertIn("no charts", story.directions(p, "animDirection"))
        self.assertEqual(story.directions({}, "scriptDirection"), "No direction was given.")

    def test_a_step_remembers_what_it_was_made_from(self):
        got = story.made_from({"mode": "topic", "direction": " calm  please ", "animDirection": "x"}, "direction", "animDirection")
        self.assertEqual(got, {"direction": "calm please", "animDirection": "x", "kind": "explainer"})

    def test_the_brief_change_keeps_only_known_fields(self):
        with tempfile.TemporaryDirectory() as t:
            root = Path(t)
            ans = {"set": {"direction": "shorter", "kind": "nonsense", "look": "x"}, "changed": "Made it shorter."}
            with mock.patch.object(story, "load", lambda _: {"name": "a", "mode": "topic"}), mock.patch.object(story.llm, "ask_json", lambda *a, **k: ans):
                story.change(root, "main", {"tab": "brief", "note": "make it shorter"})
            got = story.read(root / ".cache" / "changed.json")
            self.assertEqual(got["set"], {"direction": "shorter"})
            self.assertEqual(got["changed"], "Made it shorter.")


class WeakFacts(unittest.TestCase):
    def test_facts_without_a_link_or_with_disagreeing_sources_are_not_ticked(self):
        from studio import story

        got = story.facts_from([{"claim": "A", "url": "https://a.org"}, {"claim": "B", "url": ""}, {"claim": "C", "url": "https://c.org", "note": "Another source says instead it is loudest at first."},
                                {"claim": "D", "his": True}], set())
        self.assertEqual([f["use"] for f in got], [True, False, False, True])
