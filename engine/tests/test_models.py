import contextlib
import io
import os
import tempfile
import unittest
from pathlib import Path
from unittest import mock

from huggingface_hub import constants

from studio import models


class Models(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.hub = Path(t.name)
        for p in (mock.patch.object(constants, "HF_HUB_CACHE", t.name), mock.patch.object(constants, "HF_HUB_OFFLINE", False), mock.patch.dict(os.environ, {"STUDIO_OFFLINE": "1"})):
            p.start()
            self.addCleanup(p.stop)

    def put(self, name, files):
        e = models._ALL[name]
        d = self.hub / f"models--{e['repo'].replace('/', '--')}" / "snapshots" / "abc"
        for f in files:
            (d / f).parent.mkdir(parents=True, exist_ok=True)
            (d / f).write_bytes(b"x")
        return d

    def test_a_whole_model_is_loaded_by_its_folder_without_asking_online(self):
        d = self.put("qwen3", models._ALL["qwen3"]["files"])
        self.assertEqual(models.folder("qwen3"), d)
        self.assertTrue(constants.HF_HUB_OFFLINE)

    def test_offline_a_missing_file_names_the_model_and_downloads_nothing(self):
        self.put("qwen3", models._ALL["qwen3"]["files"][:-1])
        out = io.StringIO()
        with mock.patch.object(models, "download") as download, contextlib.redirect_stdout(out), self.assertRaisesRegex(SystemExit, "isn't installed on this PC: Qwen3"):
            models.folder("qwen3")
        download.assert_not_called()
        self.assertIn('{"missing": "qwen3"}', out.getvalue())

    def test_online_a_missing_model_is_downloaded(self):
        os.environ["STUDIO_OFFLINE"] = "0"
        with mock.patch.object(models, "download", return_value=self.hub) as download:
            self.assertEqual(models.folder("kokoro"), self.hub)
        download.assert_called_once_with("kokoro")


if __name__ == "__main__":
    unittest.main()
