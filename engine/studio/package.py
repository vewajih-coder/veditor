"""Publishing package: title options, description with chapters and source disclosures, tags."""
from __future__ import annotations

import json
from pathlib import Path

from . import llm

SYSTEM = """You write YouTube packaging. Given the transcript/script, chapters and sources, return JSON:
{"titles": [5 options, under 60 chars, specific, no clickbait lies], "thumbnail_text": [3 options, 2-4 words],
"description": str (2-line hook, then a short summary, then "Chapters" with m:ss timestamps starting at 0:00,
then "Sources" listing every source used, then a line disclosing AI voice or AI-assisted graphics where used),
"tags": [15 tags]}"""


def package(text: str, chapters: list[dict], sources: list[dict], out: Path, ai_voice: bool) -> dict:
    user = json.dumps({"text": text[:60000], "chapters": chapters, "sources": sources, "ai_voice": ai_voice})
    res = llm.ask_json(SYSTEM, user, effort="medium")
    (out / "package.json").write_text(json.dumps(res, indent=1))
    (out / "description.txt").write_text(res.get("description", ""))
    return res
