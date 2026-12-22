"""Pictures and clips he gives for one video: each is looked at and put in the empty picture place it really shows.
What fits nowhere stays in the project for him to place by hand. His files are only read; they are copied into the project, or
used where they are, as Settings says."""
from __future__ import annotations

import json
import os
import subprocess
import tempfile
from pathlib import Path

from . import library, llm, story, suggest
from .head import read, write
from .progress import notice, result, step

MATCH = """Put the person's own pictures and clips in the places of a video that still need one.
You get the places, each with what it should show, and the files in this folder: given-1.jpg, given-2.jpg and so on (a clip is shown by one frame). Open every file with Read and look at it.
For each place choose the one file that really shows what it needs, or none. Use a file at most once. A loose match is worse than none: the place then stays empty for him.
Return JSON only: {"picks": [{"id": str, "file": int, "reason": str (one short plain sentence about what is seen)}]}. Leave out places with no good fit."""


def size_of(path: Path, kind: str) -> list[int] | None:
    try:
        if kind == "image":
            from PIL import Image

            with Image.open(path) as im:
                return list(im.size)
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", str(path)], capture_output=True, text=True)
        s = json.loads(r.stdout or "{}").get("streams") or [{}]
        return [int(s[0]["width"]), int(s[0]["height"])] if s[0].get("width") else None
    except Exception:  # noqa: BLE001  a size is only a hint
        return None


def look_at(path: Path, kind: str, out: Path) -> bool:
    """A small picture of the file for the AI to look at."""
    try:
        if kind == "image":
            from PIL import Image

            with Image.open(path) as im:
                im = im.convert("RGB")
                im.thumbnail((768, 768))
                im.save(out, quality=82)
            return True
        r = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", "1", "-i", str(path), "-frames:v", "1", "-vf", "scale=768:-2", str(out)], capture_output=True)
        return r.returncode == 0 and out.is_file()
    except Exception:  # noqa: BLE001  a file that cannot be opened is skipped
        return False


def places(b: dict) -> list[dict]:
    """The picture places of the storyboard, its layers too, that are still empty."""
    every = {s["id"]: s for s in b.get("scenes", []) + b.get("layers", [])}
    return [x for x in suggest.wanted(list(every.values())) if not (suggest.slot_at(every[x["id"].split("/")[0]]["props"], x["id"].partition("/")[2]) or {}).get("src")]


def match(project: Path, cut: str, ask: dict) -> None:
    file = story.path(project, "board", cut)
    b = read(file)
    if not b:
        raise SystemExit("Make the storyboard first.")
    files = [Path(f) for f in ask.get("files") or [] if Path(f).is_file() and library.kind_of(Path(f))]
    if not files:
        raise SystemExit("Choose pictures or clips.")
    copy = os.environ.get("STUDIO_COPY_PICKED", "1") != "0"
    empty = places(b)
    every = {s["id"]: s for s in b.get("scenes", []) + b.get("layers", [])}
    picks: dict[str, dict] = {}
    if empty:
        step(0.05, f"{llm.name()} is looking at your {len(files)} file{'s' if len(files) != 1 else ''}")
        with tempfile.TemporaryDirectory(prefix="studio-given-") as tmp:
            seen = [f for i, f in enumerate(files, 1) if look_at(f, library.kind_of(f), Path(tmp) / f"given-{i}.jpg")]
            listing = "\n".join(f"- place {x['id']}: a {x['kind']} of {x['search']}" for x in empty)
            names = "\n".join(f"- given-{i}.jpg: a {library.kind_of(f)}" for i, f in enumerate(files, 1) if f in seen)
            try:
                res = llm.ask_json(MATCH, f"PLACES:\n{listing}\n\nFILES:\n{names}", folder=Path(tmp), effort="low", on=story.working(0.05, 0.7))
            except llm.Unreadable:
                res = {}
        used = set()
        for p in res.get("picks", []) if isinstance(res, dict) else []:
            n = p.get("file") if isinstance(p, dict) else None
            if p.get("id") in {x["id"] for x in empty} and isinstance(n, int) and 1 <= n <= len(files) and n not in used:
                used.add(n)
                picks[str(p["id"])] = {"file": files[n - 1], "reason": str(p.get("reason") or "")}
    step(0.75, "Putting them in their places")
    put = 0
    for f in files:
        place = next((k for k, v in picks.items() if v["file"] == f), None)
        kind = library.kind_of(f)
        rel = library.bring(project, f, kind, copy, place.split("/")[0] if place else "", picks[place]["reason"] if place else "Given for this video")
        if not place:
            continue
        slot = suggest.slot_at(every[place.split("/")[0]]["props"], place.partition("/")[2])
        if slot is None:
            continue
        slot.update({"src": rel, "kind": kind, **({"size": s} if (s := size_of(f, kind)) else {})})
        for k in ("focus", "mark", "found"):
            slot.pop(k, None)
        every[place.split("/")[0]]["state"] = "open"
        put += 1
    if put:
        b["approved"] = None
        write(file, b)
    left = len(places(b))
    notice(f"{put} of {len(files)} went into a place." + (f" {len(files) - put} stay in the project for you to place." if put < len(files) else "") + (f" {left} place{'s' if left != 1 else ''} still empty." if left else " Every picture place is filled."))
    if put:
        story.pictures(project, cut, (0.8, 1.0))
    result(file)
