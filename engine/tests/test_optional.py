"""Optional engines, without downloading anything: a tiny stand-in plays the part of each engine's own Python."""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from studio import optional, transcribe, voices  # noqa: E402

ENGINES = json.loads((Path(__file__).resolve().parents[2] / "shared" / "engines.json").read_text(encoding="utf-8"))["engines"]
FAKE = """import json, sys
for line in sys.stdin:
    r = json.loads(line)
    if r.get("text") == "fail": print(json.dumps({"error": "no"}), flush=True); continue
    if "media" in r: open(r["out"], "w").write('[{"word": "hi", "start": 0, "end": 1}]')
    else: open(r["out"], "w").write(r["voice"])
    print(json.dumps({"ok": True}), flush=True)
"""


class Optional(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.root = Path(t.name)
        self.enterContext(mock.patch.dict(os.environ, {"STUDIO_ENGINES": str(self.root), "PIP_INDEX_URL": "x", "HF_HOME": "x"}))

    def ready(self, name):
        (self.root / name).mkdir()
        (self.root / name / "ready.json").write_text("{}")

    def test_the_list_and_the_code_know_the_same_engines(self):
        self.assertEqual({e["id"] for e in ENGINES if e["optional"]} | {"whisperx"}, set(optional.ENGINES))
        for e in ENGINES:
            self.assertTrue(all(e[k] for k in ("does", "when", "licence", "sources", "need")), e["id"])
            self.assertTrue(all(s["url"].startswith("https://") for s in e["sources"]))

    def install(self, codes):
        ran = []

        def run(args, env):
            ran.append((args, env))
            return mock.Mock(returncode=codes(args))

        with mock.patch.object(optional.subprocess, "run", run), mock.patch.object(optional, "check") as check:
            try:
                optional.install("kokoro-cpu", 1.8)
            finally:
                self.checked = check.called
        return ran

    def test_everything_goes_into_its_own_folder(self):
        ran = self.install(lambda a: 0)
        home = self.root / "kokoro-cpu"
        self.assertEqual(ran[0][0][:3], [sys.executable, "-m", "venv"])
        for args, env in ran[1:]:
            self.assertEqual(args[0], str(home / "venv" / "Scripts" / "python.exe"))
        for args, env in ran:
            self.assertEqual((env["HF_HOME"], env["PIP_CACHE_DIR"]), (str(home / "hf"), str(home / "cache")))
            self.assertNotIn("PIP_INDEX_URL", env)
        self.assertTrue(self.checked and optional.python("kokoro-cpu"))

    def test_a_failed_installation_is_cleaned_up_and_can_be_retried(self):
        home = self.root / "kokoro-cpu"

        def fails(args):
            (home / "venv").mkdir(exist_ok=True)
            (home / "cache").mkdir(exist_ok=True)
            return int("kokoro==0.9.4" in args)

        with self.assertRaisesRegex(SystemExit, "press Retry"):
            self.install(fails)
        self.assertFalse((home / "venv").exists())
        self.assertTrue((home / "cache").is_dir())  # finished downloads
        self.assertFalse(self.checked)
        self.assertIsNone(optional.python("kokoro-cpu"))
        self.install(lambda a: 0)
        self.assertTrue(optional.python("kokoro-cpu"))

    def worker(self):
        (self.root / "fake.py").write_text(FAKE)
        real = optional.subprocess.Popen
        return mock.patch.object(optional.subprocess, "Popen", lambda args, **k: real([sys.executable, str(self.root / "fake.py")], **k))

    def test_requests_and_errors(self):
        self.ready("kokoro-cpu")
        with self.worker():
            w = optional.Worker("kokoro-cpu")
            out = self.root / "a.wav"
            w.ask(text="hello", voice="bm_george", out=str(out))
            self.assertEqual(out.read_text(), "bm_george")
            with self.assertRaisesRegex(SystemExit, "could not finish: no"):
                w.ask(text="fail", voice="x", out="x")
            w.ask(text="still alive", voice="am_michael", out=str(out))

    def test_it_steps_in_only_without_a_card(self):
        with mock.patch("studio.tts.load", lambda name, **k: (name, k["voice"])), mock.patch("studio.sample.kokoro", lambda v: ("kokoro", v)):
            for no_card, installed, want in [(False, False, "kokoro"), (True, False, "kokoro"), (False, True, "kokoro"), (True, True, "kokoro-cpu")]:
                if installed and not (self.root / "kokoro-cpu").exists():
                    self.ready("kokoro-cpu")
                with mock.patch.object(optional, "no_card", lambda: no_card):
                    self.assertEqual(voices.engine_for("bm_george"), (want, "bm_george"))
            self.assertEqual(voices.engine_for("cpu-bm_george"), ("kokoro-cpu", "bm_george"))

    def test_short_transcripts_on_the_processor(self):
        self.ready("whisper-small")
        with self.worker(), mock.patch.object(optional, "no_card", lambda: True):
            self.assertEqual(transcribe.transcribe("a.wav"), [{"word": "hi", "start": 0, "end": 1}])


if __name__ == "__main__":
    unittest.main()


class Program(unittest.TestCase):
    """A program in one zip: only the publisher's file of the right size is unpacked, and it must start."""

    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.root = Path(t.name)
        self.enterContext(mock.patch.dict(os.environ, {"STUDIO_ENGINES": str(self.root)}))

    def zip_of(self, names):
        import io
        import zipfile

        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            for n in names:
                z.writestr(n, "x")
        return b.getvalue()

    def get(self, data, size=None, starts=0, digest=None):
        import hashlib
        import io

        r = mock.MagicMock()
        r.__enter__.return_value = io.BytesIO(data)
        with mock.patch.dict(optional.ENGINES, {"rhubarb": {"zip": ("https://example.org/r.zip", size or len(data), hashlib.sha256(data).hexdigest() if digest is None else digest)}}), \
                mock.patch("urllib.request.urlopen", return_value=r), mock.patch.object(optional.subprocess, "run", return_value=mock.Mock(returncode=starts)):
            optional.install("rhubarb", 0.09)

    def test_unpacked_into_its_folder_and_ready(self):
        self.get(self.zip_of(["Rhubarb-1/rhubarb.exe", "Rhubarb-1/res/sphinx/x.dict", "Rhubarb-1/../evil.txt", "Rhubarb-1/C:/evil2.txt"]))
        d = self.root / "rhubarb"
        self.assertTrue((d / "app" / "rhubarb.exe").is_file() and (d / "app" / "res" / "sphinx" / "x.dict").is_file())
        self.assertTrue((d / "ready.json").is_file())
        self.assertFalse((d / "evil.txt").exists() or (self.root / "evil.txt").exists())
        from studio import cast

        self.assertEqual(cast.rhubarb(), str(d / "app" / "rhubarb.exe"))

    def test_the_wrong_size_is_deleted(self):
        with self.assertRaises(SystemExit):
            self.get(self.zip_of(["R/rhubarb.exe"]), size=5)
        self.assertEqual(list((self.root / "rhubarb").iterdir()), [])

    def test_the_wrong_checksum_is_deleted(self):
        with self.assertRaises(SystemExit):
            self.get(self.zip_of(["R/rhubarb.exe"]), digest="0" * 64)
        self.assertEqual(list((self.root / "rhubarb").iterdir()), [])

    def test_no_checksum_installs_nothing(self):
        with self.assertRaises(SystemExit):
            self.get(self.zip_of(["R/rhubarb.exe"]), digest="")
        self.assertFalse((self.root / "rhubarb" / "app").exists())

    def test_one_that_does_not_start_is_not_ready(self):
        with self.assertRaises(SystemExit):
            self.get(self.zip_of(["R/rhubarb.exe"]), starts=1)
        self.assertFalse((self.root / "rhubarb" / "ready.json").exists())
