"""The plan's titles, lists and pictures on tracks of their own, over the scenes."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from studio import export, plan

LINES = [{"id": f"l{i}", "text": f"Line {i}", "start": i * 4.0, "end": i * 4.0 + 3.6, "section": "", "facts": []} for i in range(4)]
TYPES = {"statement", "title", "list", "image", "number"}


def planned(folder: Path, approved=True) -> None:
    items = {"titles": [{"id": "mt", "first": 2, "last": 2, "start": 4.0, "end": 7.6, "what": "A chapter tag", "kind": "style", "uses": "title"}],
             "images": [{"id": "mi", "first": 3, "last": 4, "start": 8.0, "end": 15.6, "what": "A photo of the ship", "kind": "style", "uses": "image"}],
             "story": [{"id": "ms", "first": 1, "last": 4, "start": 0, "end": 15.6, "what": "x", "kind": "style"}]}
    p = {"approved": 1 if approved else None, "tracks": {t: {"on": True, "items": v} for t, v in items.items()}}
    (folder / "storyboard").mkdir(parents=True, exist_ok=True)
    (folder / "storyboard" / "plan.json").write_text(json.dumps(p), encoding="utf-8")


class Layers(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.p = Path(self.tmp.name)
        self.addCleanup(self.tmp.cleanup)
        (self.p / "project.json").write_text(json.dumps({"busy": "busy"}), encoding="utf-8")

    def test_each_moment_becomes_a_layer_on_its_own_track_over_its_lines(self):
        planned(self.p)
        raw = [{"moment": "mt", "type": "title", "props": {"text": "What happened"}},
               {"moment": "mi", "type": "image", "props": {"search": "ship in canal"}},
               {"moment": "mt", "type": "title", "props": {"text": "Again"}},  # a moment is drawn once
               {"moment": "ms", "type": "statement", "props": {"text": "no"}},  # the story track is the scenes, not a layer
               {"moment": "nope", "type": "title", "props": {"text": "unknown"}}]
        with mock.patch("studio.plan.plan_path", return_value=self.p / "storyboard" / "plan.json"):
            got = plan.layers_from(raw, self.p, "main", LINES, TYPES)
        self.assertEqual([(x["moment"], x["type"], x["track"]) for x in got], [("mt", "title", "t3"), ("mi", "image", "t4b")])
        title, image = got
        self.assertEqual(title["lines"], ["l1"])
        self.assertEqual(title["start"], 4.0)
        self.assertLessEqual(title["end"] - title["start"], 3.0)  # a title makes room again
        self.assertEqual(image["lines"], ["l2", "l3"])
        self.assertTrue(all(x["over"] for x in got))

    def test_layers_never_overlap_and_leave_the_scene_room(self):
        planned(self.p)
        plan_file = self.p / "storyboard" / "plan.json"
        p = json.loads(plan_file.read_text(encoding="utf-8"))
        p["tracks"]["images"]["items"][0].update({"id": "mi", "first": 2, "last": 4})  # starts with the title
        plan_file.write_text(json.dumps(p), encoding="utf-8")
        with mock.patch("studio.plan.plan_path", return_value=plan_file):
            got = plan.layers_from([{"moment": "mi", "type": "image", "props": {"search": "x"}}, {"moment": "mt", "type": "title", "props": {"text": "T"}}], self.p, "main", LINES, TYPES)
        self.assertEqual([x["type"] for x in got], ["image"])  # the title is the picture's tag: two layers would hide each other
        self.assertEqual(got[0]["props"]["caption"], "T")
        self.assertLessEqual(got[0]["end"] - got[0]["start"], plan.LONGEST["images"])

    def test_a_type_of_the_wrong_track_is_left_out(self):
        planned(self.p)
        with mock.patch("studio.plan.plan_path", return_value=self.p / "storyboard" / "plan.json"):
            got = plan.layers_from([{"moment": "mt", "type": "number", "props": {"value": 3, "label": "x"}}], self.p, "main", LINES, TYPES)
        self.assertEqual(got, [])

    def test_nothing_before_the_plan_is_approved(self):
        planned(self.p, approved=False)
        with mock.patch("studio.plan.plan_path", return_value=self.p / "storyboard" / "plan.json"):
            self.assertEqual(plan.layers_from([{"moment": "mt", "type": "title", "props": {"text": "x"}}], self.p, "main", LINES, TYPES), [])

    def test_the_plan_tells_the_storyboard_which_moments_are_layers(self):
        planned(self.p)
        with mock.patch("studio.plan.plan_path", return_value=self.p / "storyboard" / "plan.json"):
            text = plan.guided(self.p, "main")
        self.assertIn("moment mt", text)
        self.assertIn('"layers"', text)
        self.assertNotIn("moment ms", text)

    def test_layers_export_as_their_own_tracks(self):
        film = {"duration": 12.0, "names": [], "words": [], "approved": {}, "voice": None,
                "scenes": [{"track": "t1", "start": 0, "end": 12, "idea": "Main", "props": {}}],
                "layers": [{"track": "t4b", "start": 8, "end": 11, "idea": "Photo", "props": {}}, {"track": "t3", "start": 4, "end": 6, "idea": "Title", "props": {}}]}
        every = [t for t in export.ORDER if t in ("t1", "t3", "t4b")]
        self.assertEqual(export.tracks(film), every)
        self.assertEqual(export.spans(film, "t3"), [("Title", 120, 180)])
        self.assertEqual(export.spans(film, "t4b"), [("Photo", 240, 330)])
        self.assertEqual(export.unapproved({"captions": False}, film), every)


class Staged(unittest.TestCase):
    def test_pictures_on_their_own_track_are_copied_for_the_render(self):
        import tempfile
        from pathlib import Path
        from studio import render
        with tempfile.TemporaryDirectory() as d:
            pic = Path(d) / "ship.jpg"
            pic.write_bytes(b"x")
            p = render.stage_media({"scenes": [], "layers": [{"type": "image", "props": {"src": str(pic)}}]}, Path(d) / "public")
            self.assertEqual(p["layers"][0]["props"]["src"], "media/ship.jpg")
            self.assertTrue((Path(d) / "public" / "media" / "ship.jpg").is_file())


class Unfilled(unittest.TestCase):
    def test_a_picture_layer_without_a_picture_is_left_out_of_the_finished_video_only(self):
        from studio import film
        self.assertTrue(film.empty_layer({"type": "image", "props": {"search": "ships waiting", "kind": "image"}}))
        self.assertFalse(film.empty_layer({"type": "image", "props": {"src": "assets/images/a.jpg"}}))
        self.assertFalse(film.empty_layer({"type": "title", "props": {"text": "Lesson one"}}))

    def test_an_empty_picture_scene_gives_its_time_to_the_scene_before(self):
        from studio import film
        got = film.without_empty([{"type": "map", "start": 0, "end": 4, "props": {}}, {"type": "image", "start": 4, "end": 8, "props": {"search": "x", "kind": "image"}}, {"type": "title", "start": 8, "end": 10, "props": {"text": "T"}}])
        self.assertEqual([(s["type"], s["start"], s["end"]) for s in got], [("map", 0, 8), ("title", 8, 10)])


class Busy(unittest.TestCase):
    def test_a_calm_video_keeps_its_pictures_and_waits_only_with_words(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            (p / "project.json").write_text("{}", encoding="utf-8")
            planned(p)
            got = plan.layers_from([{"moment": "mi", "type": "image", "props": {"search": "x"}}, {"moment": "mt", "type": "title", "props": {"text": "T"}}], p, "main", LINES, TYPES)
            self.assertEqual([x["type"] for x in got], ["title", "image"])
            self.assertGreaterEqual(got[1]["start"], got[0]["end"])

    def test_calm_is_the_default_and_leaves_room_between_layers(self):
        from studio import story
        self.assertEqual(story.busy({}), "calm")
        self.assertEqual(story.busy({"busy": "busy"}), "busy")
        self.assertIn("two things", story.busy_rule({}))
        self.assertGreater(story.BUSY_GAP["calm"], story.BUSY_GAP["normal"])


if __name__ == "__main__":
    unittest.main()
