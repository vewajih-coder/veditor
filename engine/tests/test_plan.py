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
            self.assertEqual(sorted(f.name for f in local.iterdir()), ["a111111.tsx", "index.ts"])
            self.assertIn("a111111: a111111", (local / "index.ts").read_text())


if __name__ == "__main__":
    unittest.main()
