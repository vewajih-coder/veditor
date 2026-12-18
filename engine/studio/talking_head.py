"""Talking-head mode: raw recording -> transcript -> auto-cut -> layout + graphics plan -> project.json.

This automates the reference creator's workflow (which he does partly by hand):
SRT transcript -> graphics generated to the words, leaving the right or top third free for the
speaker -> speaker scaled/positioned with eased keyframes -> zooms and highlight boxes on screens."""
from __future__ import annotations

import json
from pathlib import Path

from . import catalog, llm, looks
from .faceless import validate
from .transcribe import sentences

PLAN_SYSTEM = """You are the editor of a talking-head YouTube video about AI tools. You get the cut
transcript with timings. Plan the speaker layout and the motion graphics that go over it.

How the reference channel does it (follow this):
- Motion graphics follow the transcript and illustrate each concept at the matching timestamp.
- Default to graphics and icons; use text minimally, only to emphasise key points or label things.
  The exception is a definition, where the exact words on screen help. Never caption whole sentences.
- Leave room for the speaker: most graphics use the left two thirds with the speaker in "pipRight";
  for big points, walls of examples or definitions use "pipTop" and the bottom two thirds; switch
  between them as it makes sense. Go "full" on the speaker for personal lines, opinions and jokes,
  and at the start and end. Use "circle" over full-frame screen recordings (list them in "screens").
- Rhythm: the layout or the graphic changes every 2.5-4 s. Open with a fast CardWall or Mosaic
  over the full-frame speaker in the first 5 s, then a key line.
- Every chapter starts with a ChapterCard (2.4 s, kicker = short context in caps words, title 2-4 words;
  the last word is shown in the accent colour). Put speaker "full" right after it.
- Graphics appear exactly when the words are said: use the per-item "at" props (seconds from the
  overlay start) for lists, chips, checklists, spine items, so each item lands on its word.
- Near the first mention of a link or resource: LinkBar. At the end: LowerThird with "link in description".
- A punch-in (same layout, "zoom": 1.12-1.2) on emphasis lines in "full" adds energy; use it sparingly.
- Media you need (b-roll, screenshots, screen recordings) goes in "needs" with a description and the
  time it is used; reference them by the file name you give them (e.g. "broll/claude-chat.mp4").
{catalog}
Return JSON: {"chapters": [{"title","start"}], "camera": [{"at","layout","zoom"?}],
"screens": [{"src","start","end","zoom"?,"focusX"?,"focusY"?,"label"}], "overlays": [{"type","start","end","props"}],
"needs": [{"file","what","at"}]}"""


def look_rules(theme: str) -> str:
    """Extra rules for one look, such as a client's house style. They stay on this PC: engine/local is not in git."""
    f = Path(__file__).resolve().parents[1] / "local" / "rules" / f"{Path(theme).name}.md"
    return "\n" + f.read_text(encoding="utf-8") if f.is_file() else ""


def plan(retimed_words: list[dict], segments: list[dict], theme: str, out: Path, logo: str | None = None, notes: str = "") -> dict:
    sents = sentences(retimed_words)
    user = "TRANSCRIPT (cut):\n" + "\n".join(f"[{s['start']:.2f}-{s['end']:.2f}] {s['text']}" for s in sents)
    if notes:
        user += f"\n\nCREATOR NOTES:\n{notes}"
    system = PLAN_SYSTEM.replace("{catalog}", catalog.describe()) + looks.motion_rules() + look_rules(theme)
    res = llm.ask_json(system, user, max_tokens=64000)
    layouts = set(catalog.LAYOUTS)
    camera = [c for c in res.get("camera", []) if c.get("layout") in layouts] or [{"at": 0, "layout": "full"}]
    total = sum(s["out"] - s["in"] for s in segments)
    project = {
        "mode": "talking-head",
        "theme": theme,
        "fps": 30,
        "logo": logo,
        "duration": round(total, 3),
        "segments": segments,
        "camera": sorted(camera, key=lambda c: c["at"]),
        "screens": res.get("screens", []),
        "overlays": validate(res.get("overlays", [])),
    }
    (out / "project.json").write_text(json.dumps(project, indent=1))
    (out / "needs.json").write_text(json.dumps(res.get("needs", []), indent=1))
    (out / "chapters.json").write_text(json.dumps(res.get("chapters", []), indent=1))
    from . import qa

    checks = qa.check_project(project, total, short=False)
    (out / "checks.json").write_text(json.dumps(checks, indent=1))
    print(qa.report(checks))
    return project
