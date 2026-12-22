"""Single pictures of scenes, drawn by Remotion in the chosen look. A picture is kept under a name made from everything
that is in it, so a scene that did not change is never drawn twice."""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

from . import looks, render

SIZES = {"16:9": (1920, 1080), "9:16": (1080, 1920)}
FPS = 30
URDU = re.compile(r"[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]")


def engine_stamp() -> str:
    """Changes when the code that draws the scenes changes."""
    h = hashlib.sha256()
    src = render.APP / "src"
    for f in sorted([*(src / "story").rglob("*.ts*"), src / "look.ts", src / "styles.ts", src / "theme.ts", src / "fonts.ts", src / "lib" / "anim.ts", *(render.APP / "local" / "made").glob("*.ts*")]):
        if not f.name.endswith(".test.ts"):
            h.update(f.read_bytes())
    return h.hexdigest()


def file_stamp(path: str) -> str:
    f = Path(path)
    return f"{f.name} {f.stat().st_size} {int(f.stat().st_mtime)}" if f.is_file() else path


def inside(root: Path, src) -> str:
    """A linked file of this project, or of his media library, or nothing: a scene can not bring in any other file or an address."""
    if str(src).startswith("art:"):  # a picture a style draws itself, not a file
        return str(src)
    f = (root / str(src)).resolve()
    if f.is_relative_to(root.resolve()) and f.is_file():
        return str(f)
    return in_library(str(src))


LIBRARY_TYPES = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".mp4", ".mov", ".webm", ".m4v", ".mkv"}


def in_library(src: str) -> str:
    """A file of his media library, used where it is. Accepted only when the app's own index (STUDIO_LIBRARY, written by
    studio/library.py, never by a project or the AI) lists it or one of its folders holds it, and it is a picture or a clip.
    UNC and device paths only under such a folder. Without the index nothing from outside the project is accepted."""
    data = os.environ.get("STUDIO_LIBRARY")
    p = Path(src)
    if not data or not p.is_absolute() or p.suffix.lower() not in LIBRARY_TYPES:
        return ""
    try:
        idx = json.loads((Path(data) / "index.json").read_text(encoding="utf-8"))
        f = p.resolve(strict=True)
    except (OSError, ValueError):
        return ""
    if not f.is_file() or f.suffix.lower() not in LIBRARY_TYPES:
        return ""

    def real(x) -> Path | None:
        try:
            return Path(str(x)).resolve(strict=True)
        except (OSError, ValueError):
            return None

    roots = [r for r in map(real, idx.get("roots") or []) if r and r.is_dir()]
    if any(f.is_relative_to(r) for r in roots):
        return str(f)
    special = str(f).startswith(("\\\\", "//")) or str(p).startswith(("\\\\", "//"))
    return str(f) if not special and any(real(k) == f for k in (idx.get("files") or {})) else ""


def draw(scenes: list[dict], theme, palette, subtitles, formats: list[str], out: Path, *, media_root: Path | None = None, span=(0.0, 1.0), footage: dict | None = None) -> dict[str, dict[str, str]]:
    """Draw every scene that has no picture yet. Returns {scene id: {format: file name}}."""
    theme, palette = looks.saved(theme), looks.saved(palette or None)
    engine = engine_stamp()
    names: dict[str, dict[str, str]] = {}
    todo = []
    with tempfile.TemporaryDirectory(prefix="studio-stills-") as tmp:
        public = Path(tmp) / "public"
        for turn, s in enumerate(scenes):
            turn = s.get("turn", turn)
            props = json.loads(json.dumps(s["props"]))
            shown = [x for x in render.pictures(props) if x.get("src")]
            for x in shown if media_root else []:
                x["src"] = inside(media_root, x["src"])
            said = s.get("text", "")
            long = max(1.0, s["end"] - s["start"])
            key = json.dumps([engine, theme, palette, subtitles, s["type"], props, " ".join(file_stamp(x["src"]) for x in shown), said, round(long, 2), turn % 12, *([footage, file_stamp(footage["src"]), s.get("show"), s.get("place")] if footage else [])], sort_keys=True)
            for fmt in formats:
                name = f"{s['id']}-{fmt.replace(':', 'x')}-{hashlib.sha256((key + fmt).encode()).hexdigest()[:12]}.jpg"
                names.setdefault(s["id"], {})[fmt] = name
                if (out / name).is_file():
                    continue
                w, h = SIZES[fmt]
                urdu = looks.urdu_font() if URDU.search(json.dumps(props, ensure_ascii=False) + said) else None
                words = spread(said, 0, long) if said and subtitles else []
                project = render.stage_media({"mode": "story", "theme": json.loads(json.dumps(theme)), "palette": json.loads(json.dumps(palette)), "width": w, "height": h, "fps": FPS, "duration": long, "turn": turn % 12,
                                              "subtitles": json.loads(json.dumps(subtitles)), "words": words, "urdu": str(urdu) if urdu else None, "footage": dict(footage) if footage else None,
                                              "scenes": [{"id": s["id"], "start": 0, "end": long, "type": s["type"], "props": props, "show": s.get("show"), "place": s.get("place")}]}, public)
                # Late enough that everything has come in, before the fade at the end.
                todo.append({"composition": "Story", "props": project, "frame": round((long - 0.5) * FPS) if long > 1.6 else round(long * FPS * 0.7), "out": str((out / name).resolve()), "scale": 0.5})
        if todo:
            public.mkdir(parents=True, exist_ok=True)
            shoot(todo, public, Path(tmp), span)
    return names


def shoot(todo: list[dict], public: Path, tmp: Path, span) -> None:
    """Single frames: [{"composition", "props", "frame", "out", "scale"}]."""
    listing = tmp / "stills.json"
    listing.write_text(json.dumps(todo), encoding="utf-8")
    job = {"stills": str(listing), "public": str(public), "span": list(span)}
    if subprocess.run([os.environ.get("STUDIO_NODE") or "node", str(render.APP / "render.mjs"), json.dumps(job)], cwd=render.APP, check=False).returncode:
        raise SystemExit("The pictures could not be drawn. The lines above say why.")


def spread(text: str, start: float, end: float) -> list[dict]:
    """Word times for a spoken line, shared out by length. The same as spread() in src/story/words.ts."""
    words = text.split()
    total = sum(len(w) + 2 for w in words)
    out, at = [], start
    for w in words:
        long = (len(w) + 2) / total * (end - start)
        out.append({"word": w, "start": round(at, 3), "end": round(at + long, 3)})
        at += long
    return out


def sheet(out: Path, theme: str | None, formats: list[str], only: str | None = None) -> None:
    """Every graphic of samples/scenes.json in one look."""
    listed = json.loads((render.APP / "samples" / "scenes.json").read_text(encoding="utf-8"))["scenes"]
    scenes = [{"id": f"{i:02d}-{s['type']}", "start": 0, "end": 5, **s} for i, s in enumerate(listed) if not only or s["type"] in only.split(",")]
    names = draw(scenes, theme or "clean", None, None, formats, out)
    print(len(names), "scenes in", out)
