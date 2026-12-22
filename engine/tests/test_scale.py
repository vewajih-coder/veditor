"""One scale for the whole video, no empty first moments, and a few animations at a time."""
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from PIL import Image, ImageDraw

from studio import cast, made, plan


class Scale(unittest.TestCase):
    def test_a_child_is_smaller_than_an_adult_in_every_scene(self):
        people = cast.designs([{"name": "Keeper", "look": "an old man with a beard"}, {"name": "Mira", "look": "a girl of ten"}, {"name": "The villagers"}])
        sheet = cast.scale_sheet(people, False)
        self.assertIn("Keeper: height={432 * zoom}", sheet)
        self.assertIn("Mira: height={268 * zoom} (a child)", sheet)
        self.assertNotIn("villagers", sheet)  # a group has no one size
        self.assertIn("door", sheet)
        self.assertEqual(cast.scale_sheet([], False), "")


class Empty(unittest.TestCase):
    def test_a_frame_with_only_a_ground_line_is_almost_empty(self):
        with tempfile.TemporaryDirectory() as d:
            bare, full = Path(d) / "bare.jpg", Path(d) / "full.jpg"
            im = Image.new("RGB", (640, 360), "#070B1F")
            ImageDraw.Draw(im).line([(170, 300), (470, 300)], fill="white", width=1)
            im.save(bare)
            ImageDraw.Draw(im).rectangle([200, 80, 440, 290], outline="white", width=6, fill="#FA0064")
            im.save(full)
            self.assertLess(made.filled(bare), made.EMPTY)
            self.assertGreater(made.filled(full), made.EMPTY)
            self.assertGreater(made.EMPTY, 0.01)  # a thin line drawing that has begun is not empty


class AtOnce(unittest.TestCase):
    def test_a_few_at_a_time_within_limits(self):
        for value, want in (("", 3), ("1", 1), ("9", 4), ("0", 1), ("x", 3)):
            with mock.patch.dict(os.environ, {"STUDIO_MAKE_AT_ONCE": value}):
                self.assertEqual(plan.at_once(), want)


if __name__ == "__main__":
    unittest.main()
