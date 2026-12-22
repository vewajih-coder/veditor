import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from studio import references


class Library(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name) / "SOPs"
        (root / "05 Standards").mkdir(parents=True)
        (root / "05 Standards" / "Hook Library.md").write_text("---\ntags: x\n---\n# Hooks\nOpen with the surprising number, never a greeting.", encoding="utf-8")
        (root / "05 Standards" / "Pricing.md").write_text("Prices for clients.", encoding="utf-8")
        (root / "__pycache__").mkdir()
        (root / "__pycache__" / "hook.txt").write_text("hook hook hook", encoding="utf-8")
        (root / "kettle.png").write_bytes(b"png")
        self.env = mock.patch.dict(os.environ, {"STUDIO_REFERENCES": f"{root}\n{Path(self.tmp.name) / 'gone'}"})
        self.env.start()
        self.addCleanup(self.env.stop)

    def test_the_card_that_fits_comes_without_its_front_matter_and_hidden_folders_are_skipped(self):
        got = references.pick("write the hook of the script")
        self.assertEqual([c["title"] for c in got], ["SOPs / 05 Standards / Hook Library"])
        self.assertTrue(got[0]["text"].startswith("# Hooks"))
        self.assertIn("never a greeting", references.for_text("hook"))
        self.assertEqual(references.for_text("weather"), "")

    def test_files_are_copied_for_the_ai_and_his_own_stay_as_they_were(self):
        into = Path(self.tmp.name) / "read"
        into.mkdir()
        names = references.for_folder("a kettle hook", into)
        self.assertEqual(sorted(p.name for p in into.iterdir()), ["reference-1.md", "reference-2.png"])
        self.assertEqual(len(names), 2)
        self.assertTrue((Path(self.tmp.name) / "SOPs" / "kettle.png").is_file())
