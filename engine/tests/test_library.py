"""The media library index: only new or changed files are looked at again, and library files are never changed."""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from studio import library, suggest


def stamp(folder: Path) -> dict:
    return {p.name: (p.read_bytes(), p.stat().st_mtime) for p in folder.rglob("*") if p.is_file()}


class Library(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = Path(self.tmp.name)
        self.lib = self.root / "library"
        (self.lib / "deep").mkdir(parents=True)
        (self.lib / "Pump.JPG").write_bytes(b"pump")
        (self.lib / "deep" / "bench.mp4").write_bytes(b"bench clip")
        (self.lib / "notes.txt").write_text("not media")

    def tearDown(self):
        self.tmp.cleanup()

    def test_changed_files_are_found_by_size_and_time(self):
        self.assertTrue(library.changed(None, 4, 10))
        e = {"bytes": 4, "mtime": 10, "thumbs": ["a.jpg"]}
        self.assertFalse(library.changed(e, 4, 10))
        self.assertTrue(library.changed(e, 5, 10))
        self.assertTrue(library.changed(e, 4, 11))
        self.assertTrue(library.changed({**e, "thumbs": []}, 4, 10))

    def test_scan_finds_only_pictures_and_clips(self):
        found = library.scan([str(self.lib), str(self.root / "gone")])
        self.assertEqual(sorted(Path(p).name for p in found), ["Pump.JPG", "bench.mp4"])

    def fake_thumbs(self, p, kind, out):
        out.mkdir(parents=True, exist_ok=True)
        name = f"{library.key_of(str(p))}-0.jpg"
        (out / name).write_bytes(b"jpg")
        return [name], 3.0 if kind == "video" else 0.0, [640, 360]

    def test_a_second_run_only_looks_at_new_or_changed_files(self):
        data = self.root / "data"
        seen = []

        def see(batch, _):
            seen.append([Path(e["path"]).name for e in batch])
            return {n: {"name": f"thing {n}", "about": "an oil pump jack" if "Pump" in e["path"] else "a man on a bench"} for n, e in enumerate(batch, 1)}

        before = stamp(self.lib)
        with mock.patch.object(library, "thumbs", self.fake_thumbs):
            library.index(data, [str(self.lib)], see=see)
            library.index(data, [str(self.lib)], see=see)
            self.assertEqual(seen, [["Pump.JPG", "bench.mp4"]])
            (self.lib / "Pump.JPG").write_bytes(b"pump, larger now")
            (self.lib / "deep" / "bench.mp4").unlink()
            before = stamp(self.lib)
            library.index(data, [str(self.lib)], see=see)
        self.assertEqual(seen[-1], ["Pump.JPG"])
        with mock.patch.dict(os.environ, {"STUDIO_LIBRARY": str(data)}):
            files = library.load()
        self.assertEqual([Path(p).name for p in files], ["Pump.JPG"])
        self.assertEqual(files[str(self.lib / "Pump.JPG")]["bytes"], len(b"pump, larger now"))
        # The index and its small pictures are in the data folder, never in the library, which is unchanged.
        self.assertEqual(stamp(self.lib), before)
        self.assertTrue((data / "index.json").is_file() and not list(self.lib.rglob("*.json")))

    def test_search_matches_words_of_the_description(self):
        files = {"a": {"path": "a.jpg", "kind": "image", "about": "An oil pump jack at sunset"}, "b": {"path": "b.mp4", "kind": "video", "about": "A man on a bench"}}
        self.assertEqual([e["path"] for e in library.search(files, "oil pumps in a field")], ["a.jpg"])
        self.assertEqual(library.search(files, "bench", kind="image"), [])
        self.assertEqual(library.search(files, "the and"), [])

    def test_a_pick_is_copied_and_the_original_stays(self):
        project = self.root / "project"
        src = self.lib / "Pump.JPG"
        before = stamp(self.lib)
        a = library.bring(project, src, "image", True, "c1", "It shows the pump.")
        b = library.bring(project, src, "image", True, "c2", "Again.")
        self.assertEqual((a, b), ("assets/images/Pump.jpg", "assets/images/Pump 2.jpg"))
        self.assertEqual((project / a).read_bytes(), b"pump")
        self.assertEqual(stamp(self.lib), before)
        here = library.bring(project, src, "image", False, "c3", "Used where it is.")
        self.assertEqual(here, str(src))

    def index_at(self, data: Path, files=(), roots=()):
        data.mkdir(parents=True, exist_ok=True)
        (data / "index.json").write_text(json.dumps({"roots": list(roots), "files": {str(f): {"path": str(f)} for f in files}}), encoding="utf-8")
        return mock.patch.dict(os.environ, {"STUDIO_LIBRARY": str(data)})

    def test_the_renderer_takes_outside_files_only_from_the_app_index(self):
        from studio import stills
        project, data = self.root / "project", self.root / "data"
        project.mkdir()
        pump, bench = self.lib / "Pump.JPG", self.lib / "deep" / "bench.mp4"
        # The project's own list is not enough: it can be written by anyone.
        library.bring(project, pump, "image", False, "c1", "")
        with mock.patch.dict(os.environ, {}, clear=False):
            os.environ.pop("STUDIO_LIBRARY", None)
            self.assertEqual(stills.inside(project, str(pump)), "", "no index: fail closed")
        with self.index_at(data, files=[pump]):
            self.assertEqual(stills.inside(project, str(pump)), str(pump.resolve()), "a file the index lists")
            self.assertEqual(stills.inside(project, str(bench)), "", "a file the index does not know")
        with self.index_at(data, roots=[str(self.lib)]):
            self.assertEqual(stills.inside(project, str(bench)), str(bench.resolve()), "a file under an indexed folder")
            self.assertEqual(stills.inside(project, str(self.lib / "notes.txt")), "", "not a picture or a clip")
            self.assertEqual(stills.inside(project, str(self.lib / ".." / "elsewhere.jpg")), "")
        outside = self.root / "other.png"
        outside.write_bytes(b"x")
        with self.index_at(data, files=[outside], roots=[str(self.lib)]):
            self.assertEqual(stills.inside(project, str(outside)), str(outside.resolve()))
            for special in ("\\\\server\\share\\a.jpg", "\\\\?\\" + str(outside), "\\\\.\\" + str(outside), "//server/share/a.jpg"):
                self.assertEqual(stills.inside(project, special), "", special)

    def test_library_picks_are_linked_before_the_web_is_asked(self):
        project = self.root / "project"
        files = {str(self.lib / "Pump.JPG"): {"path": str(self.lib / "Pump.JPG"), "kind": "image", "about": "An oil pump jack", "size": [800, 600]}}
        b = {"scenes": [{"id": "c1", "track": "t4b", "type": "photo", "text": "Oil", "props": {"search": "oil pump jack"}},
                        {"id": "c2", "track": "t4b", "type": "photo", "text": "Sea", "props": {"search": "the sea", "src": "assets/images/x.jpg"}}]}
        looking = suggest.wanted(b["scenes"])
        old = {}
        with mock.patch.object(library, "load", lambda: files), mock.patch.object(library, "pick", lambda empty, f, on=None: {x["id"]: {**files[str(self.lib / "Pump.JPG")], "reason": "It is a pump."} for x in empty}), \
                mock.patch.dict(os.environ, {"STUDIO_COPY_PICKED": "1"}), mock.patch("studio.story.path", lambda p, w, c: project / "storyboard" / "board.json"):
            done = suggest.from_library(project, "main", b, looking, old)
        self.assertEqual(done, {"c1"})
        self.assertEqual(b["scenes"][0]["props"]["src"], "assets/images/Pump.jpg")
        self.assertEqual(b["scenes"][1]["props"]["src"], "assets/images/x.jpg")
        self.assertEqual(old["c1"]["library"]["reason"], "It is a pump.")

    def test_pick_keeps_only_real_candidates(self):
        files = {str(self.lib / "Pump.JPG"): {"path": str(self.lib / "Pump.JPG"), "kind": "image", "about": "An oil pump jack"}}
        looking = [{"id": "c1", "search": "oil pump", "kind": "image"}, {"id": "c2", "search": "a whale", "kind": "image"}]
        got = library.pick(looking, files, ask=lambda s, u: {"picks": [{"id": "c1", "file": 1, "reason": "Pump."}, {"id": "c1", "file": 9}, {"id": "c2", "file": 1}]})
        self.assertEqual(list(got), ["c1"])
        self.assertEqual(got["c1"]["reason"], "Pump.")


if __name__ == "__main__":
    unittest.main()
