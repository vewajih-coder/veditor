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


if __name__ == "__main__":
    unittest.main()
