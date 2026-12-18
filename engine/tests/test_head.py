"""Cutting a recording: exact frames, sound in step, equal-power joins, a Premiere file that adds up.
Run with the app's Python from engine/:  python -m unittest discover -s tests"""
import json
import subprocess
import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from fractions import Fraction
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from studio import head  # noqa: E402

BITS = 10


def recording(path: Path, fps: str, seconds: int, extra=()):
    """The frame number is drawn as ten black or white bars. The sound clicks at the start of every second."""
    bars = f"geq=lum='if(gt(mod(floor(N/pow(2,floor(X*{BITS}/W))),2),0.5),235,16)':cb=128:cr=128"
    click = "aevalsrc='if(lt(mod(t,1),0.004),0.8,0.02*sin(2*PI*220*t))':s=48000:c=stereo"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", f"color=s=320x180:r={fps}:d={seconds}", "-f", "lavfi", "-i", f"{click}:d={seconds}",
                    "-vf", bars, "-c:v", "libx264", "-preset", "ultrafast", "-crf", "12", "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le", *extra, str(path)], check=True)


def numbers(path: Path) -> list[int]:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vf", f"scale={BITS * 8}:8:flags=area,format=gray", "-fps_mode", "passthrough", "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    f = np.frombuffer(raw, np.uint8).reshape(-1, 8, BITS * 8)[:, 2:6].mean(axis=1).reshape(-1, BITS, 8)[:, :, 3:5].mean(axis=2) > 125
    return (f * (2 ** np.arange(BITS))).sum(axis=1).tolist()


class Cutting(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)
        self.project = self.dir / "A & B project"
        for d in ("sources", "tracks", "renders", "script", "versions"):
            (self.project / d).mkdir(parents=True)

    def tearDown(self):
        self.tmp.cleanup()

    def cut(self, pieces, fade=3):
        head.write(self.project / "tracks/head.json", {"settings": {"fade": fade}, "pieces": pieces})
        head.render(self.project)
        return self.project / "renders/talking-head.mp4"

    def test_every_kept_frame_and_no_other(self):
        for fps in ("30", "30000/1001", "25"):
            with self.subTest(fps=fps):
                src = self.dir / f"take {fps.replace('/', '-')}.mov"
                recording(src, fps, 12)
                before = src.read_bytes()
                head.add(self.project, src)
                info = head.read(self.project / "sources/footage.json")
                self.assertEqual(Fraction(*info["fps"]), Fraction(fps))
                pieces = [[3, 40], [75, 76 + 60], [200, 203], [250, info["frames"]]]
                out = self.cut(pieces)
                self.assertEqual(numbers(out), [n for a, b in pieces for n in range(a, b)])
                self.assertEqual(src.read_bytes(), before)

    def test_sound_stays_with_the_picture(self):
        src = self.dir / "clicks.mov"
        recording(src, "30", 12)
        head.add(self.project, src)
        out = self.cut([[15, 75], [135, 200], [255, 345]])  # clicks at 1, 2, 5, 6, 9, 10 and 11 s
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(out), "-ac", "1", "-ar", "48000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
        a = np.abs(np.frombuffer(raw, "<f4"))
        heard, at = [], 0
        for i in np.flatnonzero(a > 0.35):
            if i > at + 4800:
                heard.append(i / 48000)
                at = i
        want = [(30 - 15) / 30, (60 - 15) / 30, (60 + 150 - 135) / 30, (60 + 180 - 135) / 30, (125 + 270 - 255) / 30, (125 + 300 - 255) / 30, (125 + 330 - 255) / 30]
        self.assertEqual(len(heard), len(want), heard)
        for h, w in zip(heard, want):
            self.assertAlmostEqual(h, w, delta=0.004)

    def test_crossfade_is_equal_power_and_changes_no_length(self):
        fps = Fraction(30)
        noise = np.random.default_rng(1).normal(0, 0.1, (48000 * 10, 1)).astype(np.float32)
        pieces = [(30, 90), (150, 240)]
        out = np.zeros((head.samples(150, fps), 1), dtype=np.float32)
        head.join_sound(noise, pieces, 30, fps, out)
        cut = head.samples(60, fps)
        power = float(np.mean(out[cut - 20000 : cut + 20000] ** 2)) / 0.01
        self.assertAlmostEqual(power, 1, delta=0.05)  # no dip and no bump
        near = out[cut - 100 : cut + 100]
        self.assertGreater(float(np.mean(near**2)) / 0.01, 0.6)
        np.testing.assert_array_equal(out[: cut - 24001], noise[48000 : 48000 + cut - 24001])
        whole = np.zeros((head.samples(300, fps), 1), dtype=np.float32)
        head.join_sound(noise, [(0, 300)], 3, fps, whole)
        np.testing.assert_array_equal(whole, noise)

    def test_hundreds_of_cuts(self):
        src = self.dir / "long.mov"
        recording(src, "30", 30)
        head.add(self.project, src)
        pieces = [[i, i + 2] for i in range(0, 896, 3)]
        pieces = pieces[:290]
        out = self.cut(pieces, fade=30)  # longer than the pieces, so it has to give way
        self.assertEqual(numbers(out), [n for a, b in pieces for n in range(a, b)])

    def test_thousands_of_cuts_stay_a_valid_filter(self):
        test = head.in_pieces([(i, i + 2) for i in range(0, 30000, 3)])
        graph = self.dir / "g.txt"
        graph.write_text(f"select='{test}'")
        r = subprocess.run(["ffmpeg", "-v", "error", "-f", "lavfi", "-i", "color=s=16x16:r=30:d=1", "-/filter:v", str(graph), "-f", "framecrc", "-"], capture_output=True, text=True)
        self.assertEqual((r.returncode, len([x for x in r.stdout.splitlines() if not x.startswith("#")])), (0, 20), r.stderr[:300])

    def test_premiere_file(self):
        src = self.dir / "take & one é.mov"
        recording(src, "30000/1001", 8)
        head.add(self.project, src)
        info = head.read(self.project / "sources/footage.json")
        pieces = [[0, 50], [90, 130], [160, 200]]
        self.cut(pieces)
        x = ET.parse(self.project / "renders/talking-head.xml").getroot().find("sequence")
        self.assertEqual([x.findtext("rate/timebase"), x.findtext("rate/ntsc"), x.findtext("duration")], ["30", "TRUE", "130"])
        video, sound = x.findall("media/video/track"), x.findall("media/audio/track")
        self.assertEqual((len(video), len(sound)), (1, info["channels"]))
        self.assertEqual(video[0].findall("transitionitem"), [])
        for t in video + sound:
            self.assertEqual([[int(c.findtext(k)) for k in ("start", "end", "in", "out")] for c in t.findall("clipitem")], [[0, 50, 0, 50], [50, 90, 90, 130], [90, 130, 160, 200]])
        for t in sound:
            f = t.findall("transitionitem")
            self.assertEqual([[int(i.findtext("start")), int(i.findtext("end"))] for i in f], [[49, 52], [89, 92]])
            self.assertTrue(all(i.findtext("effect/name") == "Cross Fade (+3dB)" for i in f))
        self.assertIn("take%20%26%20one%20%C3%A9.mov", x.find(".//pathurl").text)
        ids = {c.get("id") for c in x.iter("clipitem")}
        self.assertTrue(all(r.text in ids for r in x.iter("linkclipref")))

    def test_a_new_render_keeps_the_last_one_and_a_bad_list_changes_nothing(self):
        src = self.dir / "a.mov"
        recording(src, "30", 4)
        head.add(self.project, src)
        first = self.cut([[0, 60]]).read_bytes()
        self.cut([[0, 30]])
        self.assertEqual((self.project / "versions/talking-head 1.mp4").read_bytes(), first)
        now = (self.project / "renders/talking-head.mp4").read_bytes()
        for bad in ([], [[0, 9999]], [[10, 20], [15, 30]], [[5, 5]], [["0", "9"]]):
            with self.assertRaises(SystemExit):
                self.cut(bad)
        self.assertEqual((self.project / "renders/talking-head.mp4").read_bytes(), now)

    def test_words_move_with_the_cut(self):
        said = [{"words": [{"word": "one", "start": 1, "end": 1.4}, {"word": "gone", "start": 3, "end": 3.4}, {"word": "two", "start": 5, "end": 5.5}]}]
        self.assertEqual(head.retimed(said, [(15, 60), (140, 200)], Fraction(30)), [{"word": "one", "start": 0.5, "end": 0.9}, {"word": "two", "start": 1.833, "end": 2.333}])

    def test_a_pause_starts_a_new_line_without_a_full_stop(self):
        level = [-60] * 50 + [-20] * 100 + [-60] * 80 + [-20] * 100 + [-60] * 20 + [-20] * 50
        self.assertEqual([round(p, 2) for p in head.pauses(level)], [0.25, 1.9])
        words = [{"word": w, "start": a, "end": b} for w, a, b in (("one", 0.5, 1), ("two", 1, 1.7), ("three", 2.1, 3.2), ("four", 3.6, 4))]
        self.assertEqual([s["text"] for s in head.lines(words, head.pauses(level))], ["one two", "three four"])
        self.assertEqual(head.pauses([]), [])

    def test_unusable_files_say_why(self):
        silent = self.dir / "silent.mp4"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "color=s=320x180:d=1", str(silent)], check=True)
        text = self.dir / "notes.mp4"
        text.write_text("not a video")
        for f, why in ((silent, "no sound"), (text, "not a video"), (self.dir / "gone.mp4", "not found")):
            with self.assertRaisesRegex(SystemExit, why):
                head.add(self.project, f)
        self.assertEqual(list((self.project / "sources").iterdir()), [])


if __name__ == "__main__":
    unittest.main()
