import json
import unittest
from pathlib import Path

from studio import looks

RULES = json.loads((Path(__file__).resolve().parents[2] / "shared" / "drawing-rules.json").read_text(encoding="utf-8"))


class DrawingRules(unittest.TestCase):
    def test_every_movement_and_material_says_how_to_draw(self):
        parts = looks.catalog()["parts"]
        for k in ("motion", "material", "change"):
            self.assertEqual(sorted(parts[k]["options"]), sorted(RULES[k]), k)

    def test_every_style_has_rules_and_the_new_ones_their_own_world(self):
        for sid in looks.catalog()["styles"]:
            self.assertIn("DRAWING RULES", looks.drawing_rules(sid), sid)
        for sid in ("explainer-1", "scenes-1", "hook-1"):
            r = looks.drawing_rules(sid)
            self.assertIn("Its own world", r)
            self.assertNotIn(" a image", r)
        self.assertEqual(looks.drawing_rules("no-such-style"), "")


class Opening(unittest.TestCase):
    def test_the_opening_ends_at_a_scene_start_after_about_30_seconds(self):
        from studio.film import opening_end
        self.assertEqual(opening_end([{"start": 0}, {"start": 12}, {"start": 29.4}, {"start": 33}]), 29.4)
        self.assertEqual(opening_end([{"start": 0}, {"start": 12}]), 30.0)


if __name__ == "__main__":
    unittest.main()


class OneStory(unittest.TestCase):
    def test_scenes_must_be_joined_by_cause(self):
        from studio import writing

        spine = {k: "x" for k in writing.SPINE}
        joined = {"spine": spine, "sections": [{"name": "A"}, {"name": "B", "because": "the alarm broke"}]}
        self.assertEqual(writing.loose(joined), "")
        self.assertIn("B", writing.loose({"spine": spine, "sections": [{"name": "A"}, {"name": "B"}]}))
        self.assertIn("spine", writing.loose({"sections": [{"name": "A"}]}))
        self.assertIn("story-structure".replace("-", " ").split()[0], writing.dress("S", {"minutes": 0.5, "formats": ["9:16"]}, True).lower())


class EarlyBrace(unittest.TestCase):
    def test_keys_after_an_early_closing_brace_are_kept(self):
        from studio import llm

        self.assertEqual(llm.find_json('{"sections": [1]}, "notes": ["a"], "memory": {}}'), {"sections": [1], "notes": ["a"], "memory": {}})


class StrictCause(unittest.TestCase):
    def test_time_words_and_the_editors_own_doubts_are_not_causes(self):
        from studio import writing

        spine = {k: "x" for k in writing.SPINE}
        self.assertIn("B", writing.loose({"spine": spine, "sections": [{"name": "A"}, {"name": "B", "because": "Then he walks out"}]}))
        self.assertIn("C", writing.loose({"spine": spine, "sections": [{"name": "A"}, {"name": "C", "because": "the butler says he is late"}], "loose": ["C"]}))
        self.assertIn("swap test", writing.review_prompt(True))


class MakePrompt(unittest.TestCase):
    def test_the_make_prompt_formats(self):
        from studio import made

        self.assertIn("{...x}", made.MAKE.format(about="a", line="b", seconds=1, frames=30, shape="s", layer="l", skills="", files="", style="", contract="", notes=""))
