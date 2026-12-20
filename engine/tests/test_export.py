import sys
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from studio import export, words
from studio.head import write

W = [{"word": w, "start": i * 0.4, "end": i * 0.4 + 0.3} for i, w in enumerate("Just before a kettle boils it goes quiet.".split())]
FILM = {"version": 3, "duration": 4.01, "voice": {"name": "x"}, "sound": None, "words": W, "approved": {"t1": 1, "t5": 1, "captions": 1},
        "names": [{"id": "n", "start": 1, "end": 2, "name": "A: B?"}],
        "scenes": [{"track": "t1", "start": 0, "end": 2, "idea": "One", "props": {}}, {"track": "t1", "start": 2, "end": 4.2, "idea": "", "text": "Two", "props": {"pictures": [{"search": "kettle", "src": "assets/a.jpg"}]}}]}


class Export(unittest.TestCase):
    def test_only_what_is_approved_goes_out(self):
        self.assertEqual(export.tracks(FILM), ["t1", "names", "captions"])
        self.assertEqual(export.unapproved({"captions": True}, FILM), ["names"])
        self.assertEqual(export.unapproved({"captions": False}, {**FILM, "names": [], "approved": {"t1": 1}}), ["t5"])
        self.assertEqual(export.unapproved({"captions": False}, {**FILM, "names": [], "approved": {"t1": 1, "t5": 1}, "music": {"file": "x"}}), ["sounds"])

    def test_pieces_stay_inside_the_video(self):
        self.assertEqual(export.frames_of(FILM), 121)
        self.assertEqual(export.spans(FILM, "t1"), [("One", 0, 60), ("Two", 60, 121)])
        self.assertEqual(export.spans(FILM, "names"), [("A  B", 30, 60)])
        self.assertEqual(export.spans(FILM, "captions"), [("Subtitles", 0, 121)])

    def test_the_timeline_holds_every_track(self):
        x = export.timeline("A & B", (1080, 1920), 121, [("Background", [("P/b.mp4", 0, 121, False, False)]), ("Animations", [("P/a & 1.mov", 0, 60, True, False), ("P/2.mov", 60, 61, True, False)])], [("Voice", "P/Sound.wav"), ("Music", "P/Music.wav")], Path("C:/x y"))
        seq = ET.fromstring(x.split("<!DOCTYPE xmeml>")[1]).find("sequence")
        self.assertEqual([len(t.findall("clipitem")) for t in seq.findall("media/video/track")], [1, 2])
        clip = seq.findall("media/video/track")[1].findall("clipitem")[1]
        self.assertEqual([clip.find(k).text for k in ("start", "end", "in", "out", "alphatype")], ["60", "121", "0", "61", "straight"])
        self.assertEqual(seq.find(".//pathurl").text, "file://localhost/C%3A/x%20y/P/b.mp4")
        audio = seq.findall("media/audio/track")
        self.assertEqual([t.get("MZ.TrackName") for t in audio], ["Voice", "Voice", "Music", "Music"])
        self.assertEqual([(t.find("clipitem").get("id"), t.find(".//trackindex").text) for t in audio], [("sound-1", "1"), ("sound-2", "2"), ("sound-3", "1"), ("sound-4", "2")])
        self.assertEqual(len({f.get("id") for f in seq.iter("file")}), 5)

    def test_a_graphic_with_its_sound_is_linked_to_it(self):
        x = export.timeline("A", (1920, 1080), 121, [("Background", [("P/b.mp4", 0, 121, False, False)]), ("Animations", [("P/1.mov", 0, 60, True, False), ("P/2.mov", 60, 61, True, True)])], [("Voice", "P/Sound.wav")], Path("C:/x y"))
        root = ET.fromstring(x.split("?>", 1)[1].split("<!DOCTYPE xmeml>")[-1])
        audio = root.findall(".//media/audio/track")
        self.assertEqual(len(audio), 4)  # left and right of the graphics, left and right of the voice
        self.assertEqual([t.find("outputchannelindex").text for t in audio], ["1", "2", "1", "2"])
        clips = {c.get("id"): c for c in root.iter("clipitem")}
        for c in clips.values():
            for ref in c.iter("linkclipref"):
                self.assertIn(ref.text, clips)
        side = audio[0].find("clipitem")
        self.assertEqual((side.find("start").text, side.find("end").text), ("60", "121"))

    def test_makers_are_named_and_paths_are_not(self):
        with tempfile.TemporaryDirectory() as d:
            p = Path(d)
            write(p / "assets" / "media.json", [{"file": "assets/a.jpg", "from": "C:/Users/someone/a.jpg", "link": "https://example.com/a", "licence": "CC BY 4.0, Ann"}])
            text = export.credits(p, {}, "main", FILM)
        self.assertIn("must be named", text)
        self.assertIn("CC BY 4.0, Ann, https://example.com/a", text)
        self.assertNotIn("someone", text)

    def test_no_subtitle_is_a_single_word(self):
        self.assertEqual([len(b) for b in words.even(W)], [4, 4])
        self.assertEqual([len(b) for b in words.even(W * 2)], [5, 5, 6])


if __name__ == "__main__":
    unittest.main()
