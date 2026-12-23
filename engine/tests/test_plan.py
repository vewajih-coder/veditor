import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from studio import made, plan

LINES = [{"id": f"l{i}", "text": f"Line {i}", "start": i * 2.0, "end": i * 2.0 + 2, "section": "", "facts": []} for i in range(5)]


class Tracks(unittest.TestCase):
    def test_tracks_follow_the_brief(self):
        p = {"tracks": ["t1", "t3", "t4a"], "captions": True, "sfx": "baked", "mode": "topic"}
        self.assertEqual(plan.tracks_on(p), ["story", "titles", "images", "captions", "sfx"])
        self.assertEqual(plan.tracks_on({"tracks": [], "hookLook": "hook-1", "sfx": "off"}), ["intro"])

    def test_broll_over_footage_fills_the_screen_unless_it_sits_beside_him(self):
        self.assertEqual(plan.layer_of({"mode": "footage"}, "story"), "full")
        self.assertEqual(plan.layer_of({"mode": "footage", "broll": "beside"}, "story"), "alpha")
        self.assertEqual(plan.layer_of({"mode": "footage"}, "titles"), "alpha")
        self.assertEqual(plan.layer_of({"mode": "topic"}, "story"), "full")
        self.assertEqual(plan.layer_of({"mode": "topic"}, "titles"), "alpha")


class Moments(unittest.TestCase):
    def test_lines_are_numbered_from_one_and_never_taken_twice_on_the_story_track(self):
        raw = [{"first": 1, "last": 2, "what": "A boy walks", "kind": "act", "reason": "a story"},
               {"first": 2, "last": 3, "what": "again", "kind": "act"},
               {"first": 4, "last": 9, "what": "a chart", "kind": "weird", "needs": [{"do": "download", "what": "oil photo", "size": "2 MB"}, {"what": ""}]}]
        got = plan.items_from(raw, "story", LINES, {}, False)
        self.assertEqual([(i["first"], i["last"]) for i in got], [(1, 2), (4, 5)])
        self.assertEqual(got[0]["start"], 0.0)
        self.assertEqual(got[1]["end"], LINES[4]["end"])
        self.assertEqual(got[1]["kind"], "new")  # an unknown kind is designed new
        self.assertEqual(got[1]["needs"], [{"do": "download", "what": "oil photo", "size": "2 MB"}])
        self.assertIn("acting", got[0]["skills"])

    def test_summary_counts_what_approving_starts(self):
        items = plan.items_from([{"first": 1, "last": 1, "what": "x", "kind": "new"}, {"first": 2, "last": 2, "what": "y", "kind": "style", "needs": [{"do": "download", "what": "clip", "size": "9 MB"}]}], "story", LINES, {}, False)
        s = plan.summary({"story": {"items": items}})
        self.assertEqual((s["moments"], s["new"], s["build"]), (2, 1, 1))
        self.assertEqual(s["downloads"], [{"what": "clip", "size": "9 MB"}])


class Router(unittest.TestCase):
    def test_a_new_animation_gets_the_skills_every_drawing_needs(self):
        got = plan.route({"kind": "new", "what": "the price grew 40 percent"}, "story")
        for s in ("direction", "principles", "remotion", "selfcheck", "style", "charts"):
            self.assertIn(s, got)

    def test_lip_sync_only_where_someone_speaks_in_an_acted_scene(self):
        self.assertIn("lipsync", plan.route({"kind": "act", "what": "The cat says hello"}, "story"))
        self.assertNotIn("lipsync", plan.route({"kind": "new", "what": "The report says sales fell"}, "story"))

    def test_sound_and_captions_tracks_get_their_own(self):
        self.assertEqual(plan.route({"kind": "style", "what": "a whoosh"}, "sfx"), ["sound", "listening"])
        self.assertEqual(plan.route({"kind": "style", "what": ""}, "captions"), ["captions"])

    def test_unknown_skills_from_the_ai_are_dropped(self):
        self.assertNotIn("hack", plan.route({"kind": "new", "what": "x", "skills": ["hack", "maps"]}, "story"))


class SafeCode(unittest.TestCase):
    OK = "import React from 'react';\nimport {useCurrentFrame} from 'remotion';\nexport const Animation = () => null;\n"

    def test_only_react_and_remotion(self):
        self.assertEqual(made.safe(self.OK), "")
        self.assertIn("fs", made.safe("import fs from 'fs';\n" + self.OK))
        self.assertIn("only react", made.safe("import x from './other';\n" + self.OK))

    def test_no_network_page_or_eval(self):
        for bad in ("fetch('x')", "new WebSocket('x')", "localStorage.x", "eval('1')", "import('x')", "document.cookie", "new Function('x')"):
            self.assertTrue(made.safe(self.OK + bad), bad)

    def test_the_parser_catches_what_text_search_misses(self):
        for bad in ('const k = (() => 0).constructor;', 'const x = ({} as any)["con" + "structor"];', 'const q = \\u0077indow;', 'const e = <iframe />;',
                    'const t = `${"ht"}tp://x`;', 'const o = {...({} as any)};', 'const g = globalThis;'):
            self.assertTrue(made.safe(self.OK + bad), bad)
        self.assertEqual(made.safe(self.OK + "const s = {top: 4, left: 2};\nconst a = [1, 2][0];"), "")

    def test_must_export_animation(self):
        self.assertTrue(made.safe("import React from 'react';\nexport const Other = 1;"))

    def test_code_comes_from_the_fence_and_the_name_from_its_line(self):
        text = "NAME: Pump jack rises.\n```tsx\n" + self.OK + "```"
        self.assertEqual(made.code_from(text).strip(), self.OK.strip())
        self.assertEqual(made.name_from(text), "Pump jack rises")


class Sync(unittest.TestCase):
    def test_only_safe_saved_animations_reach_the_engine(self):
        with tempfile.TemporaryDirectory() as t:
            root, local = Path(t) / "animations", Path(t) / "made"
            for aid, code, ok in (("a111111", SafeCode.OK, True), ("a222222", "import fs from 'fs';\n" + SafeCode.OK, True), ("a333333", SafeCode.OK, False), ("../x", SafeCode.OK, True)):
                d = root / aid.replace("../", "bad")
                d.mkdir(parents=True)
                (d / "Animation.tsx").write_text(code)
                (d / "meta.json").write_text(json.dumps({"id": aid, "ok": ok}))
            local.mkdir()
            (local / "a999999.tsx").write_text("old")
            with mock.patch.dict(os.environ, {"STUDIO_ANIMATIONS": str(root)}), mock.patch.object(made, "LOCAL", local):
                made.sync()
            self.assertEqual(sorted(f.name for f in local.iterdir()), ["a111111.tsx", "index.ts", "studio3d.ts"])  # and the 3D kit
            self.assertIn("a111111: a111111", (local / "index.ts").read_text())


if __name__ == "__main__":
    unittest.main()


class Place(unittest.TestCase):
    def test_a_title_animation_goes_over_the_scene_not_in_its_place(self):
        """Two moments over the same line: the story one fills the scene, the titles one stays a layer over it."""
        board = {"scenes": [{"lines": ["l0"], "track": "t1", "type": "statement", "props": {}}],
                 "layers": [{"moment": "mt", "type": "title", "props": {"text": "A name"}, "track": "t3", "start": 0, "end": 3}]}
        p = {"tracks": {"titles": {"layer": "alpha", "items": [{"id": "mt", "first": 1, "last": 1, "what": "a name tag", "animation": "aname"}]},
                        "story": {"items": [{"id": "ms", "first": 1, "last": 1, "what": "a billboard", "animation": "astory"}]}}}
        with tempfile.TemporaryDirectory() as d, mock.patch.object(made, "sync"), mock.patch.object(plan.story, "path", return_value=Path(d) / "board.json"), \
                mock.patch.object(plan.story, "timed", return_value=LINES), mock.patch.object(plan.story, "pictures"):
            (Path(d) / "board.json").write_text(json.dumps(board), encoding="utf-8")
            plan.place(Path(d), "main", p)
            got = json.loads((Path(d) / "board.json").read_text(encoding="utf-8"))
        self.assertEqual(got["scenes"][0]["props"], {"id": "astory"})
        self.assertEqual((got["layers"][0]["type"], got["layers"][0]["props"], got["layers"][0]["alpha"]), ("made", {"id": "aname"}, True))


class Layers(unittest.TestCase):
    def test_a_name_over_his_photo_becomes_the_photo_tag(self):
        plan_ = {"approved": 1, "tracks": {"titles": {"items": [{"id": "mt", "first": 1, "last": 1, "what": "name"}]}, "images": {"items": [{"id": "mi", "first": 1, "last": 1, "what": "photo"}]}}}
        raw = [{"moment": "mt", "type": "title", "props": {"text": "Alex Hormozi"}}, {"moment": "mi", "type": "image", "props": {"search": "alex", "src": "assets/images/a.png"}}]
        with tempfile.TemporaryDirectory() as d:
            (Path(d) / "project.json").write_text(json.dumps({"mode": "footage"}), encoding="utf-8")
            with mock.patch.object(plan, "read", side_effect=lambda f: plan_ if str(f).endswith("plan.json") else {"mode": "footage"}):
                got = plan.layers_from(raw, Path(d), "main", LINES, {"title", "image"})
        self.assertEqual(len(got), 1)
        self.assertEqual((got[0]["type"], got[0]["props"]["caption"]), ("image", "Alex Hormozi"))


class Numbers(unittest.TestCase):
    def test_a_number_card_does_not_say_its_number_twice(self):
        from studio import story
        self.assertEqual(story.number_reads({"value": 4, "label": "top four"})["label"], "top")
        self.assertEqual(story.number_reads({"value": 80, "label": "times a week"})["label"], "times a week")
        self.assertEqual(story.number_reads({"value": "80", "label": "80 posts"})["label"], "posts")


class StoryTrack(unittest.TestCase):
    def test_a_number_planned_on_the_lists_track_becomes_a_beat_of_the_story(self):
        tracks = {"story": {"items": [{"id": "a", "first": 1, "last": 2, "start": 0, "kind": "new"}]},
                  "lists": {"items": [{"id": "n", "first": 3, "last": 3, "start": 6, "kind": "style", "uses": "number", "what": "50x"},
                                      {"id": "l", "first": 1, "last": 1, "start": 0, "kind": "style", "uses": "list", "what": "two points"}]}}
        got = plan.graphics_on_story(tracks, {})
        self.assertEqual([i["id"] for i in got["story"]["items"]], ["a", "n"])
        self.assertEqual([i["id"] for i in got["lists"]["items"]], ["l"])


class Reuse(unittest.TestCase):
    def test_a_saved_animation_is_used_as_it_is_for_the_same_style_shape_and_words(self):
        from studio import made
        saved = {"ok": True, "look": "hook-1", "tall": False, "line": "it's like you built a Ferrari and you're only using half"}
        self.assertTrue(made.reusable(saved, "hook-1", False, "It's like you built a Ferrari and you're only using half."))
        self.assertFalse(made.reusable(saved, "studio3d", False, saved["line"]))
        self.assertFalse(made.reusable(saved, "hook-1", True, saved["line"]))
        self.assertFalse(made.reusable(saved, "hook-1", False, "every month that you wait it gets more expensive"))


class WordsOnly(unittest.TestCase):
    def test_a_statement_becomes_a_drawing_of_the_line(self):
        tracks = {"story": {"items": [{"id": "s", "first": 1, "last": 1, "start": 0, "kind": "style", "uses": "statement", "what": "tubes called palomas", "line": "food came down tubes called palomas"}]}}
        got = plan.words_get_a_drawing(tracks, {"look": "explainer-1"})["story"]["items"][0]
        self.assertEqual(got["kind"], "new")
        self.assertIn("palomas", got["what"])

    def test_a_style_of_moving_words_keeps_its_statement(self):
        tracks = {"story": {"items": [{"id": "s", "first": 1, "last": 1, "start": 0, "kind": "style", "uses": "statement", "what": "x", "line": "y"}]}}
        self.assertEqual(plan.words_get_a_drawing(tracks, {"look": "explainer-1", "noText": True})["story"]["items"][0]["kind"], "style")
