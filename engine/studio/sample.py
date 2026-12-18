"""A short test video: Kokoro voice, then graphics timed to it, then a render. No Claude, so it checks the machine only.

A sample script is {"title", "theme", "seconds", "lines": [...], "overlays": [{"type", "from", "to", "props"}]} where
from/to are line numbers: a graphic starts with its first line and stays until the line after its last one starts.
"""
from __future__ import annotations

import json
from pathlib import Path

from . import models, render, tts
from .progress import result, step


def overlays_on_lines(items: list[dict], timings: list[dict], end: float) -> list[dict]:
    out = []
    for o in items:
        first, last = o["from"], o["to"]
        stop = timings[last + 1]["start"] - 0.1 if last + 1 < len(timings) else end
        out.append({"type": o["type"], "start": round(max(0.0, timings[first]["start"] - 0.1), 3), "end": round(stop, 3),
                    "props": o.get("props", {})})
    return out


def kokoro(name: str) -> tts.Engine:
    step(0.02, "Loading the voice")
    models.go_offline_if_cached(models.REPOS["kokoro"], ["config.json", "kokoro-v1_0.pth", f"voices/{name}.pt"])
    return tts.load("kokoro", voice=name, lang=name[0])  # a = American, b = British


def voice(name: str, out: Path) -> None:
    engine = kokoro(name)
    step(0.6, "Speaking")
    tts.narrate(engine, ["Every good explanation starts with one clear question. Let's find the answer together."], out)
    result(out)


def make(script: Path, out: Path, theme: str | None, voice: str, scale: float) -> Path:
    s = json.loads(script.read_text(encoding="utf-8"))
    for d in ("audio", "renders", ".build"):
        (out / d).mkdir(parents=True, exist_ok=True)
    engine = kokoro(voice)
    step(0.2, "Recording the voice")
    wav = out / "audio" / "voice.wav"
    timings = tts.narrate(engine, s["lines"], wav)
    (out / "audio" / "timings.json").write_text(json.dumps(timings, indent=1), encoding="utf-8")
    end = max(float(s.get("seconds", 0)), timings[-1]["end"] + 0.6)
    project = {"mode": "faceless", "title": s["title"], "theme": theme or s.get("theme"), "fps": 30, "duration": round(end, 3),
               "voice": str(wav.resolve()), "clips": [], "overlays": overlays_on_lines(s["overlays"], timings, end)}
    props = out / ".build" / "explainer.json"
    props.write_text(json.dumps(project, indent=1), encoding="utf-8")
    del engine
    models.free_gpu()
    video = out / "renders" / "video.mp4"
    render.render(props, video, scale, span=(0.3, 1.0), thumb=out / "thumb.jpg")
    result(video)
    return video
