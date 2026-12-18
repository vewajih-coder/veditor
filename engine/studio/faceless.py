"""Faceless mode: topic -> research -> script -> voice -> visual plan -> project.json."""
from __future__ import annotations

import json
from pathlib import Path

from . import catalog, llm, looks

RESEARCH_SYSTEM = """You are the researcher for a daily explainer channel. Search the web and collect
facts for the topic. Every number needs a named source and date. Prefer primary sources.
Return JSON: {"summary": str, "facts": [{"claim": str, "number": str|null, "source": str, "url": str, "date": str}],
"open_questions": [str], "visual_ideas": [str]}"""

SCRIPT_SYSTEM = """You write narration scripts for faceless explainer videos (about 140-160 words per minute).
House style, learned from the reference channel:
- Cold open on one concrete image or claim; then a "Today:" roadmap of 3-5 parts.
- One running metaphor that opens and closes the video (bookends).
- Separate the claim from the measurement: who said it, what was measured, by whom.
- Attribute every number in the line itself ("according to SteamDB...").
- End each part with a one-line takeaway; end the video with "what to watch" and a callback to the opening.
- Short sentences. One idea per sentence. No filler, no hype words.
Return JSON: {"title": str, "hook": str, "parts": [{"name": str, "lines": [str]}], "outro": [str],
"description": str, "tags": [str]}. Each entry in lines is ONE spoken sentence."""

PLAN_SYSTEM = """You are the motion-graphics editor for a faceless explainer. You get timed narration
(each sentence with start/end seconds) and the research facts. Produce the visual plan.
Rules measured from the reference style:
- Change the background shot about every 3-5 seconds (average ~4 s). Each clip: describe what footage
  to find in "label" (stock/screen capture/archive), and add credit/tag ("Demonstration", "Stock", "Archive") when known.
- Put a graphic on screen whenever a number, comparison, quote, list or date is spoken, timed to start
  on that sentence (start = sentence start - 0.1 s) and to end just before the next graphic.
- Data animates as data: counts, bars, grids, lines. Use the exact numbers from the facts with their source.
- A ChapterCard (2 s) at the start of each part. TitleCard over the cold open. AgendaList on the roadmap.
  WatchList near the end. Never two graphics in the same position at the same time.
- Keep text short: labels of 2-6 words.
{catalog}
Return JSON: {"clips": [{"start","end","label","credit"?,"tag"?}], "overlays": [{"type","start","end","props"}]}"""


def research(topic: str, out: Path) -> dict:
    res = llm.ask_json(RESEARCH_SYSTEM, f"Topic: {topic}", tools=[llm.WEB_SEARCH], effort="high")
    (out / "research.json").write_text(json.dumps(res, indent=1))
    return res


def script(topic: str, research: dict, out: Path, minutes: float = 8) -> dict:
    res = llm.ask_json(SCRIPT_SYSTEM, f"Topic: {topic}\nTarget length: {minutes} minutes\nResearch:\n{json.dumps(research)}")
    (out / "script.json").write_text(json.dumps(res, indent=1))
    return res


def script_lines(s: dict) -> list[str]:
    lines = [s["hook"]]
    for p in s["parts"]:
        lines += ["¶ " + p["lines"][0], *p["lines"][1:]]
    return lines + ["¶ " + s["outro"][0], *s["outro"][1:]] if s.get("outro") else lines


def plan(timings: list[dict], research: dict, theme: str, out: Path, voice_file: str) -> dict:
    user = "NARRATION:\n" + "\n".join(f"[{t['start']:.2f}-{t['end']:.2f}] {t['text']}" for t in timings)
    user += "\n\nFACTS:\n" + json.dumps(research.get("facts", []))
    res = llm.ask_json(PLAN_SYSTEM.replace("{catalog}", catalog.describe()) + looks.motion_rules(), user, max_tokens=64000)
    project = {"mode": "faceless", "theme": theme, "fps": 30, "voice": voice_file, "duration": timings[-1]["end"] + 1.5,
               "clips": res["clips"], "overlays": validate(res["overlays"])}
    (out / "project.json").write_text(json.dumps(project, indent=1))
    return project


def validate(overlays: list[dict]) -> list[dict]:
    """Drop unknown types and broken timings so a single bad item can't break the render."""
    ok = []
    for o in overlays:
        if o.get("type") in catalog.OVERLAYS and float(o.get("end", 0)) > float(o.get("start", 0)):
            ok.append({"type": o["type"], "start": float(o["start"]), "end": float(o["end"]), "props": o.get("props", {})})
    return sorted(ok, key=lambda o: o["start"])
