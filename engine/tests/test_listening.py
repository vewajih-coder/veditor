"""Optional models that are only files, and what the sound effects tool does with them."""
import hashlib
import importlib.util
import json
import sys
import tempfile
import types
import unittest
from pathlib import Path
from unittest import mock

from studio import optional


class Files(unittest.TestCase):
    def setUp(self):
        t = tempfile.TemporaryDirectory()
        self.addCleanup(t.cleanup)
        self.d = Path(t.name)

    def get(self, right):
        def load(repo, f, revision, local_dir):
            p = Path(local_dir) / f
            p.parent.mkdir(parents=True, exist_ok=True)
            p.write_bytes(b"weights")
            return str(p)

        with mock.patch.dict(optional.ENGINES, {"ast": {"files": ("a/b", "1" * 40, {"model.safetensors": right})}}), mock.patch("huggingface_hub.hf_hub_download", load):
            optional.fetch("ast", self.d, 0.1)

    def test_a_file_that_is_not_the_publishers_is_deleted(self):
        with self.assertRaises(SystemExit):
            self.get("0" * 64)
        self.assertFalse((self.d / "model/model.safetensors").exists() or (self.d / "ready.json").exists())

    def test_the_right_file_is_ready_and_used(self):
        self.get(hashlib.sha256(b"weights").hexdigest())
        self.assertEqual(json.loads((self.d / "ready.json").read_text())["id"], "ast")
        with mock.patch.object(optional, "home", lambda n: self.d if n == "ast" else self.d / "none"):
            self.assertEqual(optional.ears(), {"EARSHOT_AST": str(self.d / "model")})


class Listening(unittest.TestCase):
    def test_the_best_take_is_kept_and_a_wrong_sound_is_named(self):
        import numpy as np

        spec = importlib.util.spec_from_file_location("fx", optional.WORKERS / "sound_effects.py")
        fx = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(fx)
        clap = types.SimpleNamespace(get=lambda: types.SimpleNamespace(embed_text=lambda t: np.array([[1.0, 0]]), embed_file=lambda f: np.array([{"a": 0.1, "b": 0.8, "c": 0.3}[f], 0])))
        ast = types.SimpleNamespace(get=lambda: types.SimpleNamespace(top_file=lambda f, k: [("Gunshot, gunfire", 0.9), ("Whoosh, swoosh, swish", 0.2)]))
        models = types.ModuleType("earshot.models")
        models.clap, models.ast = clap, ast
        with mock.patch.dict(sys.modules, {"earshot": types.ModuleType("earshot"), "earshot.models": models}), mock.patch.dict("os.environ", {"EARSHOT_CLAP": "x", "EARSHOT_AST": "x"}):
            best, heard, flags = fx.listened("a soft swish", ["a", "b", "c"])
            self.assertEqual((best, heard[0], flags), (1, "Gunshot, gunfire 90%", ["heard as Gunshot, gunfire"]))
            self.assertEqual(fx.listened("a gunshot far away", ["a"])[2], [])


if __name__ == "__main__":
    unittest.main()
