"""His own pictures for one video go in the empty places they show."""
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image

from studio import given


def board() -> dict:
    return {"approved": 1, "scenes": [{"id": "c1", "track": "t1", "type": "statement", "props": {"text": "x"}},
                                      {"id": "c2", "track": "t4b", "type": "image", "props": {"search": "a red boat", "src": "assets/images/old.jpg"}}],
            "layers": [{"id": "c3", "track": "t4b", "type": "gallery", "props": {"pictures": [{"search": "a ship in a canal"}, {"search": "a digger"}]}}]}


class Given(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.p = Path(self.tmp.name) / "project"
        (self.p / "storyboard").mkdir(parents=True)
        (self.p / "storyboard" / "board.json").write_text(json.dumps(board()), encoding="utf-8")
        self.mine = Path(self.tmp.name) / "mine"
        self.mine.mkdir()
        self.files = []
        for n, colour in (("ship", "blue"), ("cat", "grey")):
            f = self.mine / f"{n}.png"
            Image.new("RGB", (64, 40), colour).save(f)
            self.files.append(str(f))

    def test_only_empty_places_are_looked_for(self):
        self.assertEqual([x["id"] for x in given.places(board())], ["c3/pictures.0", "c3/pictures.1"])

    def test_a_picture_goes_where_it_fits_and_the_rest_stays_in_the_project(self):
        picks = {"picks": [{"id": "c3/pictures.0", "file": 1, "reason": "A ship"}, {"id": "c3/pictures.1", "file": 1, "reason": "used twice"}, {"id": "c2", "file": 2}]}
        with mock.patch("studio.llm.ask_json", return_value=picks), mock.patch("studio.story.pictures"), mock.patch("studio.given.notice") as said, mock.patch.dict("os.environ", {"STUDIO_COPY_PICKED": "1"}):
            given.match(self.p, "main", {"files": self.files})
        b = json.loads((self.p / "storyboard" / "board.json").read_text(encoding="utf-8"))
        ship, digger = b["layers"][0]["props"]["pictures"]
        self.assertEqual(ship["src"], "assets/images/ship.png")
        self.assertEqual(ship["size"], [64, 40])
        self.assertNotIn("src", digger)  # a file is used once
        self.assertEqual(b["scenes"][1]["props"]["src"], "assets/images/old.jpg")  # a filled place is not looked for
        self.assertIsNone(b["approved"])
        self.assertTrue((self.p / "assets" / "images" / "cat.png").is_file())  # kept for him to place
        self.assertTrue(Path(self.files[1]).is_file())  # his file is only read
        self.assertIn("1 place still empty", said.call_args[0][0])


if __name__ == "__main__":
    unittest.main()
