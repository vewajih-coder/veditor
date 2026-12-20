"""Ways of speaking, such as calm, trailer or news (shared/ways.json, and the ones he saves under a name).

A way is {id, label, speed, pitch, gap, lively}. Pitch and pauses are set on the finished recording, and so is the speed of
English in a cloned voice, because Qwen3-TTS has no speed. The built-in voices and OmniVoice speak at that speed themselves.
A cloned voice takes most of its manner from the recording it copies, so a voice can have a recording for each way
(my-voices/<voice>/ways/<way>.wav and .txt, and <way>-ur for Urdu)."""
from __future__ import annotations

import json
import re
from pathlib import Path

BETWEEN = {"speed": (0.7, 1.4, 1.0), "pitch": (-5.0, 5.0, 0.0), "gap": (0.05, 1.2, 0.35), "lively": (0.0, 1.0, 0.5)}  # least, most, usual


def clean(x) -> dict | None:
    """A way as it may be used, or None for the voice as it is."""
    if not isinstance(x, dict) or not re.fullmatch(r"[a-z][a-z0-9-]{0,59}", str(x.get("id") or "")):
        return None
    out = {"id": x["id"], "label": str(x.get("label") or x["id"])[:60]}
    for k, (least, most, usual) in BETWEEN.items():
        v = x.get(k)
        out[k] = round(min(most, max(least, float(v))), 2) if isinstance(v, (int, float)) and not isinstance(v, bool) else usual
    return out


def paced(voice: str, text: str) -> bool:
    """Does the engine speak at the speed of the way by itself?"""
    from . import stills, voices

    return bool(stills.URDU.search(text)) or not (voices.VOICES / voice / "ref.wav").is_file()


def recorded(voice: str, text: str, way: dict | None) -> str:
    """What of a way changes the recording itself. Takes made with something else are other takes. Empty for the voice as it is."""
    from . import voices

    if not way:
        return ""
    own = (voices.VOICES / voice / "ref.wav").is_file()
    ref = voices.way_reference(voice, way["id"], urdu_text(text)) if own else None
    return json.dumps([way["speed"] if paced(voice, text) else 1, way["lively"] if own else 0.5, f"{way['id']} {int(Path(ref[0]).stat().st_mtime)}" if ref else ""])


def urdu_text(text: str) -> bool:
    from . import stills

    return bool(stills.URDU.search(text))


def qwen(way: dict | None) -> dict:
    """Below the usual 0.9 the voice keeps to one tone, above it it varies more. Past 1.15 it starts to slur."""
    return {} if not way else {k: round(0.6 + 0.6 * way["lively"] if way["lively"] < 0.5 else 0.9 + 0.5 * (way["lively"] - 0.5), 3) for k in ("temperature", "subtalker_temperature")}


def omni(way: dict | None) -> dict:
    return {} if not way else {"speed": way["speed"], "position_temperature": round(2 + 6 * way["lively"], 2), "class_temperature": round(max(0.0, way["lively"] - 0.5) * 0.8, 2)}


def kokoro(way: dict | None) -> float:
    """Its own speed setting does only about two thirds of what it says, measured in words a second."""
    return round(way["speed"] ** 1.5, 3) if way else 1
