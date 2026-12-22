import unittest
import studio.story  # noqa: F401  patched below

from studio import seen


class Room(unittest.TestCase):
    def test_the_free_box_never_touches_a_face_or_text_and_stays_off_the_edges(self):
        s = seen.tidy({"kind": "Tutorial", "faces": [[0.7, 0.1, 0.25, 0.4]], "text": [[0.0, 0.0, 0.6, 0.2]],
                       "free": [[0.6, 0.0, 0.4, 1.0], [0.0, 0.3, 0.6, 0.7], [0.0, 0.25, 0.1, 0.1]]})
        self.assertEqual(s["kind"], "tutorial")
        self.assertEqual(seen.room(s), [0.05, 0.3, 0.55, 0.65])
        self.assertEqual(seen.face_side(s), "right")

    def test_odd_answers_are_made_safe(self):
        s = seen.tidy({"kind": "cooking show", "faces": [[0.9, 0.9, 0.5, 0.5], ["a"], [0.1, 0.1]], "free": "everywhere"})
        self.assertEqual(s["kind"], "talking head")
        self.assertEqual(s["faces"], [[0.9, 0.9, 0.1, 0.1]])
        self.assertIsNone(seen.room(s))
        self.assertEqual(seen.face_side(None), "centre")


class Learning(unittest.TestCase):
    def test_what_he_teaches_is_kept_per_kind_of_recording_and_comes_back_in_the_plan(self):
        import json, os, tempfile
        from pathlib import Path
        from unittest import mock

        from studio import plan

        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp) / "p"
            (project / "storyboard").mkdir(parents=True)
            (project / "storyboard" / "seen.json").write_text(json.dumps({"kind": "tutorial"}), encoding="utf-8")
            with mock.patch.dict(os.environ, {"STUDIO_ANIMATIONS": str(Path(tmp) / "own" / "animations")}):
                p = {"mode": "footage"}
                plan.learn(p, project, "He asked: keep the code readable")
                plan.learn(p, project, "He asked: keep the code readable")
                self.assertIn("keep the code readable", plan.learned_line(p, project))
                self.assertEqual(json.loads((Path(tmp) / "own" / "learned.json").read_text(encoding="utf-8")), {"video: tutorial": ["He asked: keep the code readable"]})
                self.assertEqual(plan.learned_line({"mode": "topic"}, project), "")


class Said(unittest.TestCase):
    def test_the_talking_head_transcript_of_sentences_is_read(self):
        import json
        import tempfile
        from pathlib import Path
        from unittest import mock

        with tempfile.TemporaryDirectory() as tmp:
            project = Path(tmp)
            (project / "sources").mkdir()
            (project / "script").mkdir()
            (project / "sources" / "a.mp4").write_bytes(b"x")
            (project / "sources" / "footage.json").write_text(json.dumps({"file": "a.mp4", "sha256": "s", "frames": 300, "fps": [30, 1]}), encoding="utf-8")
            (project / "script" / "transcript.json").write_text(json.dumps([{"text": "Hello there", "words": [{"word": "Hello"}, {"word": "there"}]}]), encoding="utf-8")
            asked = {}
            with mock.patch.object(seen, "frames", return_value=True), mock.patch("studio.story.load", return_value={}), \
                 mock.patch("studio.story.ask_in", side_effect=lambda p, s, u, **k: asked.update(u=u) or {}):
                seen.look(project)
            self.assertIn("Hello there", asked["u"])
