"""Which speech and voice models the app uses, and how to download one."""
from __future__ import annotations

from .progress import step

REPOS = {
    "whisper": "Systran/faster-whisper-large-v3",
    "kokoro": "hexgrad/Kokoro-82M",
    "qwen3": "Qwen/Qwen3-TTS-12Hz-1.7B-Base",
}


def fetch(name: str) -> None:
    from huggingface_hub import snapshot_download

    step(0.02, f"Downloading {REPOS[name]}")
    print(snapshot_download(REPOS[name]), flush=True)
    step(1, "Downloaded")


def free_gpu() -> None:
    """Give the graphics memory of a model that is no longer used back, before the next step needs it."""
    import gc
    import sys

    gc.collect()
    torch = sys.modules.get("torch")
    if torch and torch.cuda.is_available():
        torch.cuda.empty_cache()


def go_offline_if_cached(repo: str, files: list[str]) -> None:
    """Skip the online check when every file needed is already on this PC. Call before importing the engine."""
    import os

    from huggingface_hub import try_to_load_from_cache

    if all(isinstance(try_to_load_from_cache(repo, f), str) for f in files):
        os.environ["HF_HUB_OFFLINE"] = "1"
        from huggingface_hub import constants

        constants.HF_HUB_OFFLINE = True
