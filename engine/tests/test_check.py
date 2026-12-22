"""Check and fix: check, fix what it found, check once more, then hand it over."""
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from studio import made

GOOD = "```tsx\nexport const Animation = () => null;\n```"


class Verdict(unittest.TestCase):
    def test_pass_and_fail_with_reasons(self):
        self.assertEqual(made.verdict("PASS\nThe iceberg reads at once."), (True, ["The iceberg reads at once."]))
        ok, why = made.verdict("FAIL\n- Iceberg is a plain pentagon\n- Text touches the right edge\n" + GOOD)
        self.assertFalse(ok)
        self.assertEqual(why, ["Iceberg is a plain pentagon", "Text touches the right edge"])
        self.assertTrue(made.verdict("OK")[0])  # the old answer still counts


class Flow(unittest.TestCase):
    def run_flow(self, answers):
        asked = []
        with tempfile.TemporaryDirectory() as d, \
                mock.patch.object(made, "look_at", side_effect=lambda *a, **k: asked.append(k["final"]) or answers.pop(0)), \
                mock.patch.object(made, "frames", return_value=""), mock.patch.object(made, "sync"), mock.patch.object(made, "safe", return_value=""):
            meta = made.check_and_fix("a000001", Path(d), {}, "", "code", "x", {}, [], "clean", False, 3.0, lambda x: x)
        return meta["check"], asked

    def test_good_at_once_is_checked_once(self):
        c, asked = self.run_flow(["PASS\nClear."])
        self.assertEqual((c["verdict"], c["rounds"], asked), ("pass", 1, [False]))

    def test_fixed_then_good(self):
        c, asked = self.run_flow(["FAIL\nCrowded\n" + GOOD, "PASS\nNow calm."])
        self.assertEqual((c["verdict"], c["rounds"], c["why"], asked), ("fixed", 2, ["Crowded"], [False, True]))

    def test_more_rounds_when_set(self):
        with mock.patch.dict("os.environ", {"STUDIO_CHECK_ROUNDS": "3"}):
            c, asked = self.run_flow(["FAIL\nCrowded\n" + GOOD, "FAIL\nEdge\n" + GOOD, "PASS\nGood."])
        self.assertEqual((c["verdict"], c["rounds"], asked), ("fixed", 3, [False, False, True]))

    def test_never_more_than_two_checks(self):
        c, asked = self.run_flow(["FAIL\nCrowded\n" + GOOD, "FAIL\nStill crowded"])
        self.assertEqual((c["verdict"], c["why"], len(asked)), ("left", ["Still crowded"], 2))


if __name__ == "__main__":
    unittest.main()


class ThreeD(unittest.TestCase):
    def test_the_3d_style_gets_the_threejs_skill(self):
        from studio import plan
        self.assertTrue(made.is_3d("studio3d"))
        self.assertFalse(made.is_3d("clean"))
        self.assertIn("threejs", {s["id"] for s in plan.SKILLS})
        with tempfile.TemporaryDirectory() as d:
            names = plan.skill_files(["threejs"], Path(d))
            self.assertEqual(names, ["skill-threejs-motion.md"])
            self.assertIn("The frame is the only clock", (Path(d) / names[0]).read_text(encoding="utf-8"))
