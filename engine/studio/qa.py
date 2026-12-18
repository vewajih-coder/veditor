"""Checks on a finished video.

- Export specs (lesson 04): shorts at least 1080x1920, 100 MB or less, 10 Mbps or lower; under 60 s is the
  target, under 90 s is fine, 3 minutes is the hard cap.
- Re-engagement (lessons 02, 05, 13): longform needs a zoom, text, animation, layout change or chapter
  device every 7 to 15 s; shorts every 3 to 5 s. Stock b-roll alone does not count.
- Hook (lesson 03): shorts hook inside the first 1-3 s, longform inside 5-15 s; speech must start at once.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

# Overlays that are stock or neutral media: they do not count as a re-engagement by themselves.
NOT_ENGAGEMENT = {"SafeZone", "MediaPanel", "Mosaic", "CardWall"}


def probe(path: Path) -> dict:
    out = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration,bit_rate,size:stream=codec_type,width,height",
         "-of", "json", str(path)], capture_output=True, text=True, check=True).stdout
    j = json.loads(out)
    v = next((s for s in j["streams"] if s.get("codec_type") == "video"), {})
    f = j["format"]
    return {"width": v.get("width"), "height": v.get("height"), "duration": float(f["duration"]),
            "mbps": int(f.get("bit_rate", 0)) / 1e6, "mb": int(f["size"]) / 1e6}


def check_short_file(path: Path) -> list[dict]:
    p = probe(path)
    d = p["duration"]
    res = [
        {"check": "resolution >= 1080x1920", "ok": (p["width"] or 0) >= 1080 and (p["height"] or 0) >= 1920, "value": f"{p['width']}x{p['height']}"},
        {"check": "file size <= 100 MB", "ok": p["mb"] <= 100, "value": f"{p['mb']:.1f} MB"},
        {"check": "bitrate <= 10 Mbps", "ok": p["mbps"] <= 10, "value": f"{p['mbps']:.2f} Mbps"},
        {"check": "length < 3 min (hard cap)", "ok": d < 180, "value": f"{d:.1f} s"},
        {"check": "length < 90 s (fine) / < 60 s (target)", "ok": d < 90, "value": "target met" if d < 60 else ("ok, over 60 s target" if d < 90 else "too long")},
    ]
    return res


def engagement_marks(project: dict) -> list[float]:
    """Times (s) at which something changes on screen that re-engages the viewer."""
    marks: list[float] = []
    for o in project.get("overlays", []):
        if o.get("type") not in NOT_ENGAGEMENT:
            marks.append(float(o["start"]))
    for k in project.get("camera", []) + project.get("punch", []):
        marks.append(float(k["at"]))
    # Reels: each new caption chunk is text on screen, but captions alone are not a re-engagement in
    # longform; in shorts, a hard cut between kept segments counts (jump cut).
    for t in project.get("cutPoints", []):
        marks.append(float(t))
    return sorted(set(round(m, 2) for m in marks))


def reengagement_gaps(project: dict, total: float, max_gap: float) -> list[dict]:
    marks = [0.0] + engagement_marks(project) + [total]
    gaps = []
    for a, b in zip(marks, marks[1:]):
        if b - a > max_gap:
            gaps.append({"from": round(a, 2), "to": round(b, 2), "seconds": round(b - a, 1)})
    return gaps


def check_project(project: dict, total: float, short: bool) -> list[dict]:
    max_gap = 5.0 if short else 15.0
    gaps = reengagement_gaps(project, total, max_gap)
    res = [{"check": f"re-engagement at least every {max_gap:g} s", "ok": not gaps, "value": gaps or "ok"}]
    caps = project.get("captions") or []
    if short and caps:
        res.append({"check": "speech starts at once (hook in first 1-3 s)", "ok": caps[0]["start"] <= 0.4, "value": f"first word at {caps[0]['start']:.2f} s"})
    return res


def report(items: list[dict]) -> str:
    return "\n".join(f"  [{'ok' if i['ok'] else 'FIX'}] {i['check']}: {i['value']}" for i in items)
