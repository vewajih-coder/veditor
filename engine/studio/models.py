"""The speech and voice models, loaded from their folder on this PC.

They are always loaded by folder, never by their online name: given a name, some libraries ask Hugging Face about the
model even when every file is already here. STUDIO_OFFLINE=1 (Offline mode in the app) means nothing is ever downloaded
on the way; a missing model then stops the task and tells the app which one to offer.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from .progress import missing, step

_ALL = {e["id"]: e for e in json.loads((Path(__file__).resolve().parents[2] / "shared" / "engines.json").read_text(encoding="utf-8"))["engines"]}


def about(name: str) -> dict:
    return _ALL[name]


def local(name: str) -> Path | None:
    """The folder of a model that has every file it needs."""
    from huggingface_hub import constants

    e = _ALL[name]
    snapshots = Path(constants.HF_HUB_CACHE) / f"models--{e['repo'].replace('/', '--')}" / "snapshots"
    whole = [d for d in snapshots.glob("*") if all((d / f).is_file() and (d / f).stat().st_size for f in e["files"])]
    return max(whole, key=lambda d: d.stat().st_mtime) if whole else None


def folder(name: str) -> Path:
    """Where to load a model from. A missing one is downloaded, unless Offline mode is on."""
    d = local(name)
    if not d:
        if os.environ.get("STUDIO_OFFLINE") == "1":
            missing(name)
            raise SystemExit(f"This model isn't installed on this PC: {_ALL[name]['name']}.")
        d = download(name)
    _offline(True)  # Everything is here, so no library needs to ask.
    return d


def fetch(name: str) -> None:
    """His click on Install. Allowed online for this one model only."""
    step(0.02, f"Downloading {_ALL[name]['name']}")
    print(download(name), flush=True)
    step(1, "Ready")


def download(name: str) -> Path:
    import traceback

    from huggingface_hub import HfApi, hf_hub_download, snapshot_download

    repo = _ALL[name]["repo"]
    _offline(False)
    try:
        d = Path(snapshot_download(repo))
        for f in HfApi().model_info(repo, revision=d.name, files_metadata=True).siblings or []:
            if f.size is not None and (d / f.rfilename).stat().st_size != f.size:
                hf_hub_download(repo, f.rfilename, revision=d.name, force_download=True)
    except Exception:
        traceback.print_exc()
        raise SystemExit("The download did not finish. Check the internet connection and the free disk space, then press Retry.")
    if not local(name):
        raise SystemExit(f"{_ALL[name]['name']} was downloaded, but a file it needs is missing. Press Retry.")
    return d


def _offline(on: bool) -> None:
    from huggingface_hub import constants

    os.environ["HF_HUB_OFFLINE"] = "1" if on else "0"
    constants.HF_HUB_OFFLINE = on


def free_gpu() -> None:
    """Give the graphics memory of a model that is no longer used back, before the next step needs it."""
    import gc
    import sys

    gc.collect()
    torch = sys.modules.get("torch")
    if torch and torch.cuda.is_available():
        torch.cuda.empty_cache()
