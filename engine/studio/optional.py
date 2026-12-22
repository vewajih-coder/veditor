"""Engines he can add with one button. Each one lives alone in STUDIO_ENGINES/<id> with its own Python
environment, packages and model, so it can not change the ones that already work. Deleting the folder removes it."""
from __future__ import annotations

import hashlib
import json
import os
import shutil
import subprocess
import sys
import sysconfig
import tempfile
import threading
import time
from pathlib import Path

from .progress import step

WORKERS = Path(__file__).parent / "workers"
SPACY = "https://github.com/explosion/spacy-models/releases/download/en_core_web_sm-3.8.0/en_core_web_sm-3.8.0-py3-none-any.whl"
VOICES = ["am_michael", "am_fenrir", "af_heart", "af_bella", "bm_george", "bf_emma"]
GET = "from huggingface_hub import snapshot_download; snapshot_download({repo!r}, allow_patterns={files!r})"
SFXWRIGHT = """import io, sys, urllib.request, zipfile
from pathlib import Path
z = zipfile.ZipFile(io.BytesIO(urllib.request.urlopen("https://github.com/m4bwav/sfxwright/archive/3b6ce5a82f335c5cf6d4563814307b179356795b.zip", timeout=60).read()))
to = Path(sys.prefix).parent / "sfxwright"
to.mkdir(exist_ok=True)
for n in z.namelist():
    inside = n.split("/", 1)[1]
    if inside == "LICENSE" or (inside.startswith("skills/sfxwright/scripts/") and inside.endswith(".py")):
        (to / Path(n).name).write_bytes(z.read(n))
"""
ENGINES = {
    "kokoro-cpu": {
        "worker": "kokoro_cpu.py",
        "steps": [
            ("Downloading PyTorch", ["pip", "torch", "--index-url", "https://download.pytorch.org/whl/cpu"]),
            ("Downloading Kokoro and its word list", ["pip", "kokoro==0.9.4", "soundfile", SPACY]),
            ("Downloading the voices", ["-c", GET.format(repo="hexgrad/Kokoro-82M", files=["config.json", "kokoro-v1_0.pth", *[f"voices/{v}.pt" for v in VOICES]])]),
        ],
    },
    # It borrows PyTorch from the main environment ("shares"), which saves a second copy of 3 GB. Its own, newer packages come first.
    "omnivoice": {
        "worker": "speak_omnivoice.py",
        "card": True,
        "shares": True,
        "steps": [
            ("Downloading the packages", ["pip", "transformers==5.27.1", "accelerate==1.12.0", "pydub==0.25.1", "soundfile==0.14.0"]),
            ("Downloading OmniVoice", ["pip", "--no-deps", "omnivoice==0.2.1"]),
            ("Downloading the model", ["-c", "from huggingface_hub import snapshot_download; snapshot_download('k2-fsa/OmniVoice', revision='3fc979d1cd72492cd679c5ac2611e0d7ac047ba1', allow_patterns=['*.json', '*.jinja', '*.safetensors', 'README.md', 'audio_tokenizer/*'])"]),
        ],
    },
    # Two small tools without a model. Each is fixed to the version that was read before it was added.
    "sound-effects": {
        "worker": "sound_effects.py",
        "shares": True,
        "steps": [
            ("Downloading earshot", ["pip", "--no-deps", "https://github.com/Leonxlnx/earshot/archive/613c86743cc912c1dbbbf7a8c54ac472184b5b05.zip"]),
            ("Downloading what it needs", ["pip", "numpy>=1.26", "scipy>=1.11", "soundfile>=0.12", "soxr>=0.3", "numba>=0.58"]),
            ("Downloading sfxwright", ["-c", SFXWRIGHT]),
        ],
    },
    # Only files, for the sound effects tool: it runs them with its own packages. The checksums are the ones their publishers give.
    "clap": {"files": ("laion/larger_clap_general", "16c8cc3159a3c8a31e8ff5ef1f66b0d9ab3667db", {
        "config.json": "", "preprocessor_config.json": "", "merges.txt": "", "special_tokens_map.json": "", "tokenizer.json": "", "tokenizer_config.json": "", "vocab.json": "",
        "model.safetensors": "c3d0e564a97cb5eccea412f11d5c51c8a1ccceb80c51e3c6957bb5a796b423b6"})},
    "ast": {"files": ("MIT/ast-finetuned-audioset-10-10-0.4593", "f826b80d28226b62986cc218e5cec390b1096902", {
        "config.json": "", "preprocessor_config.json": "", "model.safetensors": "ae0c1e2ad4e1381d851fa9bf298ba13ebc9c5a914cdee2dbe427a6583869924d"})},
    # One program and its word lists, from the publisher's own release. Not asked through a worker: studio/cast.py runs it.
    "rhubarb": {"zip": ("https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.14.0/Rhubarb-Lip-Sync-1.14.0-Windows.zip", 87374842,
                        "62fa416a8d5e382a3828ee4bef358ce520d0b4cabdeaea75a7ac266d098d1fe3")},
    # Not asked through a worker: studio/words.py starts it with workers/align.py.
    "whisperx": {
        "steps": [
            ("Downloading PyTorch", ["pip", "torch==2.8.0", "torchaudio==2.8.0", "--index-url", "https://download.pytorch.org/whl/{torch}"]),
            ("Downloading WhisperX", ["pip", "whisperx==3.8.6"]),
            ("Downloading the English timing model", ["-c", "import whisperx; whisperx.load_align_model(language_code='en', device='cpu')"]),
        ],
    },
    "whisper-small": {
        "worker": "whisper_small.py",
        "steps": [
            ("Downloading faster-whisper", ["pip", "faster-whisper==1.2.1"]),
            ("Downloading the model", ["-c", GET.format(repo="Systran/faster-whisper-small.en", files=["*"])]),
        ],
    },
}


def home(name: str) -> Path | None:
    root = os.environ.get("STUDIO_ENGINES")
    return Path(root) / name if root and name in ENGINES else None


def python(name: str) -> Path | None:
    """Its Python, once everything is there."""
    d = home(name)
    return d / "venv" / "Scripts" / "python.exe" if d and (d / "ready.json").is_file() else None


def no_card() -> bool:
    """True when the graphics card can not be used: there is none, or it is switched off in Settings."""
    try:
        import torch

        return not torch.cuda.is_available()
    except ImportError:
        return True


def environment(d: Path, online: bool = False, card: bool = False) -> dict:
    env = {k: v for k, v in os.environ.items() if not k.upper().startswith(("PYTHON", "PIP_", "HF_", "HUGGINGFACE", "VIRTUAL_ENV"))}
    return {**env, "HF_HOME": str(d / "hf"), "PIP_CACHE_DIR": str(d / "cache"), "PIP_NO_INPUT": "1", "PIP_CONFIG_FILE": "nul", "CUDA_VISIBLE_DEVICES": os.environ.get("CUDA_VISIBLE_DEVICES", "0") if card else "-1",
            "PYTHONUTF8": "1", "PYTHONUNBUFFERED": "1", "PYTHONNOUSERSITE": "1", "HF_HUB_DISABLE_TELEMETRY": "1", "HF_HUB_OFFLINE": "0" if online else "1", "TORCH_HOME": str(d / "torch"),
            "USE_HUB_KERNELS": "NO"}  # transformers 5 would otherwise fetch compiled code that nobody here has looked at


def size_of(d: Path) -> int:
    total = 0
    for base, _, files in os.walk(d):
        for f in files:
            try:
                total += os.lstat(os.path.join(base, f)).st_size
            except OSError:
                pass
    return total


def install(name: str, size_gb: float) -> None:
    """Only ever started by his click on Install. A failed one is cleaned up: only finished downloads stay, so a retry is quick."""
    d = home(name)
    if not d:
        raise SystemExit(f"There is no optional engine called {name}.")
    if not (3, 10) <= sys.version_info[:2] <= (3, 12):
        raise SystemExit(f"This engine needs Python 3.10 to 3.12. Yours is {sys.version_info[0]}.{sys.version_info[1]}.")
    (d / "ready.json").unlink(missing_ok=True)
    d.mkdir(parents=True, exist_ok=True)
    if "files" in ENGINES[name]:
        return fetch(name, d, size_gb)
    if "zip" in ENGINES[name]:
        return unzip(name, d)
    steps, label, stop = ENGINES[name]["steps"], ["Making its own Python environment"], threading.Event()

    def watch():
        while not stop.wait(2):
            step(min(0.95, size_of(d) / (size_gb * 1.15e9)), label[0])  # the packages are there twice until the cache goes

    threading.Thread(target=watch, daemon=True).start()
    done = False
    try:
        step(0.01, label[0])
        py, env = d / "venv" / "Scripts" / "python.exe", environment(d, online=True)
        # Made again every time: it takes seconds, and one that was stopped halfway can be broken.
        if subprocess.run([sys.executable, "-m", "venv", "--clear", str(d / "venv")], env=env).returncode:
            raise SystemExit("Could not make the Python environment.")
        if ENGINES[name].get("shares"):
            (d / "venv" / "Lib" / "site-packages" / "veditor.pth").write_text(sysconfig.get_paths()["purelib"] + "\n", encoding="utf-8")
        for text, args in steps:
            label[0] = text
            if args[0] == "pip":
                args = [a.replace("{torch}", "cpu" if no_card() else "cu128") for a in args]
                args = ["-m", "pip", "install", "--disable-pip-version-check", "--progress-bar", "off", "--timeout", "30", "--retries", "8", *args[1:]]
            if subprocess.run([str(py), *args], env=env).returncode:
                raise SystemExit(f"Stopped at: {text.lower()}. Check the internet connection and press Retry.")
        if "worker" in ENGINES[name]:
            label[0] = "Trying it out"
            check(name, py, d)
        done = True
    finally:
        stop.set()
        if not done:
            shutil.rmtree(d / "venv", ignore_errors=True)
    shutil.rmtree(d / "cache", ignore_errors=True)
    ready(name, d)


def ready(name: str, d: Path) -> None:
    (d / "ready.json").write_text(json.dumps({"id": name, "made": int(time.time() * 1000), "bytes": size_of(d)}), encoding="utf-8")
    step(1, "Ready")


def fetch(name: str, d: Path, size_gb: float) -> None:
    """A model that is only files: downloaded at one fixed version, then compared with the checksum of its publisher."""
    from huggingface_hub import hf_hub_download

    repo, version, files = ENGINES[name]["files"]
    stop = threading.Event()

    def watch():
        while not stop.wait(1):
            step(min(0.95, size_of(d) / (size_gb * 1.02e9)), "Downloading the model")

    threading.Thread(target=watch, daemon=True).start()
    try:
        for f, right in files.items():
            try:
                got = Path(hf_hub_download(repo, f, revision=version, local_dir=d / "model"))
            except Exception as e:  # noqa: BLE001  every way a download can fail looks the same to him
                raise SystemExit(f"The download stopped ({type(e).__name__}). Check the internet connection and press Retry.") from e
            if right:
                with got.open("rb") as h:
                    same = hashlib.file_digest(h, "sha256").hexdigest() == right
                if not same:
                    got.unlink()
                    raise SystemExit("The downloaded file is not the one its publisher made, so it was deleted. Press Retry.")
    finally:
        stop.set()
    shutil.rmtree(d / "model" / ".cache", ignore_errors=True)
    ready(name, d)


def unzip(name: str, d: Path) -> None:
    """A program in one zip at a fixed version. Its size and checksum must both match before anything is unpacked or run."""
    import urllib.request
    import zipfile

    url, size, right = ENGINES[name]["zip"]
    if not right:
        raise SystemExit("This engine has no checksum, so it is not installed.")
    part = d / "download.part"
    try:
        with urllib.request.urlopen(url, timeout=60) as r, part.open("wb") as out:
            got = 0
            while chunk := r.read(1 << 20):
                got += len(chunk)
                if got > size:
                    break
                out.write(chunk)
                step(min(0.9, got / size), "Downloading")
    except OSError as e:
        part.unlink(missing_ok=True)
        raise SystemExit(f"The download stopped ({type(e).__name__}). Check the internet connection and press Retry.") from e
    with part.open("rb") as h:
        same = part.stat().st_size == size and hashlib.file_digest(h, "sha256").hexdigest() == right
    if not same:
        part.unlink()
        raise SystemExit("The downloaded file is not the one its publisher made, so it was deleted. Press Retry.")
    step(0.93, "Unpacking")
    app = d / "app"
    shutil.rmtree(app, ignore_errors=True)
    inside_app = app.resolve()
    with zipfile.ZipFile(part) as z:
        for n in z.namelist():
            inside = Path(*Path(n).parts[1:])
            to = (app / inside).resolve()
            if n.endswith("/") or not inside.parts or not to.is_relative_to(inside_app) or to == inside_app:
                continue
            to.parent.mkdir(parents=True, exist_ok=True)
            to.write_bytes(z.read(n))
    part.unlink()
    exe = app / "rhubarb.exe"
    if not exe.is_file() or subprocess.run([str(exe), "--version"], capture_output=True, timeout=30).returncode:
        shutil.rmtree(app, ignore_errors=True)
        raise SystemExit("It was downloaded but does not start. Press Retry.")
    ready(name, d)


def ears() -> dict:
    """Where the models are that listen to a sound, for the sound effects tool."""
    return {f"EARSHOT_{n.upper()}": str(d / "model") for n in ("clap", "ast") if (d := home(n)) and (d / "ready.json").is_file()}


def check(name: str, py: Path, d: Path) -> None:
    """It counts as installed only after it has done its work once."""
    with tempfile.TemporaryDirectory() as t:
        out = Path(t) / "out"
        if name == "kokoro-cpu":
            Worker(name, py, d).ask(text="Ready.", voice=VOICES[0], out=f"{out}.wav")
        elif name == "sound-effects":
            Worker(name, py, d).ask(words="a soft short whoosh", out=f"{out}.wav")
        elif name == "omnivoice":
            Worker(name, py, d).ask(text="Everything is ready now.", language="en", out=f"{out}.wav")
        else:
            import numpy as np
            import soundfile as sf

            sf.write(f"{out}.wav", np.zeros(16000, np.float32), 16000)
            Worker(name, py, d).ask(media=f"{out}.wav", out=f"{out}.json")


class Worker:
    """One engine, running in its own environment until the last request."""

    def __init__(self, name: str, py: Path | None = None, d: Path | None = None):
        py, d = py or python(name), d or home(name)
        if not py or not d:
            raise SystemExit("This engine is not installed. Open Settings, Optional engines.")
        self.p = subprocess.Popen([str(py), str(WORKERS / ENGINES[name]["worker"])], env=environment(d, card=ENGINES[name].get("card", False)) | ({"EARSHOT_HOME": str(d / "earshot"), **ears()} if name == "sound-effects" else {}), stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, encoding="utf-8")

    def ask(self, **request) -> dict:
        try:
            self.p.stdin.write(json.dumps(request) + "\n")
            self.p.stdin.flush()
        except OSError:
            pass  # it has stopped; the empty answer below says so
        line = self.p.stdout.readline()
        answer = json.loads(line) if line.strip() else {"error": "it stopped. The lines above say why."}
        if "error" in answer:
            raise SystemExit(f"The engine could not finish: {answer['error']}")
        return answer

    def __del__(self):
        p = getattr(self, "p", None)
        if p:
            p.stdin.close()
            try:
                p.wait(10)
            except subprocess.TimeoutExpired:
                p.kill()
            p.stdout.close()
