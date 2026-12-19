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
