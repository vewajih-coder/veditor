"""His media library: the folders of pictures and clips he already has.

The index lives in the app's own data folder, never inside the library. It holds a small picture of each file (a few for
a clip, with its length), and a description of what it shows, written by the AI from those small pictures only, with no
web. A later run only looks again at files that are new or whose size or change time differ. Library files are only read.

When a storyboard asks for a picture or a clip, the library is asked first. The web is only searched for what it lacks.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

from . import llm
from .head import read, write
from .progress import result, step

PICTURES = {"jpg", "jpeg", "png", "webp", "gif"}
VIDEOS = {"mp4", "mov", "webm", "m4v", "mkv"}
BATCH = 10
DEEP = 6
SMALL = {"the", "and", "with", "for", "from", "that", "this", "are", "was", "its", "into", "over", "some"}

DESCRIBE = """You describe files of a person's own media library so they can be found again later. You get small pictures of each file: one for a picture, a few frames for a clip.
Say plainly what each shows. Never name or guess who a real person is. Copy visible text exactly.
Return JSON only: {"files": [{"n": int, "name": str (2 to 5 plain words for what it shows, like "Oil pump jack" or "Man on a bench"), "about": str (one sentence), "mood": str, "people": str, "objects": [str], "text": str (visible words, or "")}]}"""

PICK = """Pick pictures and clips from the person's own media library for scenes of a video.
For each scene you get what it should show and a few candidates from the library, with their descriptions.
Choose the one candidate that really shows what the scene needs, or none when nothing fits well. A loose match is worse than none: the web is searched for the rest.
Return JSON only: {"picks": [{"id": str, "file": int, "reason": str (one short plain sentence)}]}. Leave out scenes with no good fit."""


def kind_of(p: Path) -> str | None:
    e = p.suffix.lower().lstrip(".")
    return "image" if e in PICTURES else "video" if e in VIDEOS else None


def key_of(path: str) -> str:
    return hashlib.sha1(os.path.normcase(os.path.abspath(path)).encode("utf-8")).hexdigest()[:16]


def scan(roots: list[str]) -> dict[str, tuple[int, int]]:
    """Every usable file under the library folders, with its size and change time. Only looked at."""
    out: dict[str, tuple[int, int]] = {}
    for root in roots:
        if not root or not Path(root).is_dir():
            continue
        base = len(Path(root).parts)
        for dirpath, dirs, files in os.walk(root):
            dirs[:] = [d for d in dirs if not d.startswith(".") and len(Path(dirpath).parts) - base < DEEP]
            for f in files:
                p = Path(dirpath) / f
                if kind_of(p):
                    try:
                        st = p.stat()
                    except OSError:
                        continue
                    out[str(p)] = (st.st_size, int(st.st_mtime))
    return out


def changed(entry: dict | None, size: int, mtime: int) -> bool:
    """A file is indexed again when it is new, or its size or change time is not what was indexed."""
    return not entry or entry.get("bytes") != size or entry.get("mtime") != mtime or not entry.get("thumbs")


def todo(files: dict, found: dict[str, tuple[int, int]]) -> list[str]:
    return [p for p, (size, mtime) in sorted(found.items()) if changed(files.get(p), size, mtime)]


def probe(p: Path) -> tuple[float, list[int] | None]:
    try:
        r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", str(p)], capture_output=True, text=True, encoding="utf-8", errors="replace")
        j = json.loads(r.stdout or "{}")
    except (OSError, ValueError):
        return 0.0, None
    s = (j.get("streams") or [{}])[0]
    size = [int(s["width"]), int(s["height"])] if s.get("width") and s.get("height") else None
    try:
        return float((j.get("format") or {}).get("duration") or 0), size
    except ValueError:
        return 0.0, size


def thumbs(p: Path, kind: str, out: Path) -> tuple[list[str], float, list[int] | None]:
    """Small pictures of one file, written to `out`. Returns their names, a clip's length and the size."""
    out.mkdir(parents=True, exist_ok=True)
    k = key_of(str(p))
    long, size = probe(p)
    made = []
    at = [0.0] if kind == "image" or long <= 0 else [long * f for f in (0.15, 0.5, 0.85)]
    for i, t in enumerate(at):
        name = f"{k}-{i}.jpg"
        (out / name).unlink(missing_ok=True)
        cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y", *(["-ss", f"{t:.2f}"] if t else []), "-i", str(p), "-frames:v", "1", "-vf", "scale='min(320,iw)':-2", str(out / name)]
        try:
            subprocess.run(cmd, capture_output=True)
        except OSError:
            break
        if (out / name).is_file():
            made.append(name)
    return made, round(long, 2) if kind == "video" else 0.0, size


def describe(batch: list[dict], thumbs_dir: Path) -> dict[int, dict]:
    """What the AI sees in each file, from its small pictures only, in a temporary folder. No web."""
    with tempfile.TemporaryDirectory(prefix="studio-library-") as tmp:
        lines = []
        for n, e in enumerate(batch, 1):
            names = []
            for j, t in enumerate(e["thumbs"]):
                shown = f"{n}{'abc'[j] if len(e['thumbs']) > 1 else ''}.jpg"
                shutil.copyfile(thumbs_dir / t, Path(tmp) / shown)
                names.append(shown)
            lines.append(f"- file {n}: " + (f"a clip of {e['seconds']:.0f} seconds, frames {', '.join(names)}" if e["kind"] == "video" else f"a picture, {names[0]}"))
        try:
            res = llm.ask_json(DESCRIBE, "Read each picture named below from the working folder, then describe the files.\n" + "\n".join(lines), folder=tmp, effort="low")
        except llm.Unreadable:
            return {}
    got = {}
    for f in res.get("files", []) if isinstance(res, dict) else []:
        if isinstance(f, dict) and isinstance(f.get("n"), int):
            got[f["n"]] = {k: f[k] for k in ("name", "about", "mood", "people", "objects", "text") if f.get(k)}
    return got


def index(data: Path, roots: list[str], *, see=describe) -> Path:
    """Index new and changed files. Saved after every batch, so a stopped run goes on where it was."""
    file, tdir = data / "index.json", data / "thumbs"
    idx = read(file) or {}
    files: dict = idx.get("files") or {}
    step(0.02, "Looking through your library")
    found = scan(roots)
    for p in [p for p in files if p not in found]:
        for t in files[p].get("thumbs", []):
            (tdir / t).unlink(missing_ok=True)
        del files[p]
    work = todo(files, found)
    idx = {"roots": roots, "files": files, "at": int(time.time() * 1000)}
    for i in range(0, len(work), BATCH):
        step(0.05 + 0.9 * i / len(work), f"Looking at {i + 1} to {min(i + BATCH, len(work))} of {len(work)} new files")
        part = []
        for p in work[i:i + BATCH]:
            kind = kind_of(Path(p))
            names, long, size = thumbs(Path(p), kind, tdir)
            part.append({"path": p, "kind": kind, "bytes": found[p][0], "mtime": found[p][1], "thumbs": names, "seconds": long, **({"size": size} if size else {})})
        seen = [e for e in part if e["thumbs"]]
        said = see(seen, tdir) if seen else {}
        for n, e in enumerate(seen, 1):
            e |= said.get(n, {})
        for e in part:
            files[e["path"]] = e
        write(file, idx)
    write(file, idx)
    step(1.0, f"{len(found)} file{'' if len(found) == 1 else 's'} in your library, {len(work)} new or changed")
    result(file)
    return file


def words(text: str) -> list[str]:
    return [w for w in re.findall(r"[a-z]+", text.lower()) if len(w) > 2 and w not in SMALL]


def blob(e: dict) -> str:
    return " ".join(str(x) for x in (e.get("name"), e.get("about"), e.get("mood"), e.get("people"), " ".join(e.get("objects") or []), e.get("text"), Path(e["path"]).stem) if x)


def search(files: dict, text: str, kind: str | None = None, most: int = 8) -> list[dict]:
    """The files whose description shares the most words with `text`. The same rule as searchLibrary() in src/Library.tsx."""
    want = set(words(text))
    scored = []
    for e in files.values():
        if kind and e.get("kind") != kind:
            continue
        have = set(words(blob(e)))
        hit = sum(1.0 if w in have else 0.5 if any(h[:5] == w[:5] for h in have if len(w) > 4) else 0 for w in want)
        if hit:
            scored.append((hit, e))
    scored.sort(key=lambda x: -x[0])
    return [e for _, e in scored[:most]]


def load() -> dict:
    d = os.environ.get("STUDIO_LIBRARY")
    return ((read(Path(d) / "index.json") or {}).get("files") or {}) if d else {}


def pick(looking: list[dict], files: dict, *, on=None, ask=None) -> dict[str, dict]:
    """The best library file for each place, with a reason. Places where nothing fits are left out."""
    cands = {x["id"]: [e for e in search(files, x["search"], x["kind"], 6) if Path(e["path"]).is_file()] for x in looking}
    cands = {k: v for k, v in cands.items() if v}
    if not cands:
        return {}
    text = []
    for x in looking:
        if x["id"] in cands:
            text.append(f"Scene {x['id']}: a {x['kind']} of {x['search']}")
            text += [f"  file {n}: {e.get('about') or e.get('name') or Path(e['path']).stem}" for n, e in enumerate(cands[x["id"]], 1)]
    try:
        res = (ask or (lambda s, u: llm.ask_json(s, u, effort="low", on=on)))(PICK, "\n".join(text))
    except llm.Unreadable:
        return {}
    out = {}
    for p in res.get("picks", []) if isinstance(res, dict) else []:
        c = cands.get(str(p.get("id"))) if isinstance(p, dict) else None
        n = p.get("file") if c else None
        if isinstance(n, int) and 1 <= n <= len(c):
            out[str(p["id"])] = {**c[n - 1], "reason": str(p.get("reason") or "")}
    return out


def free_name(folder: Path, src: Path) -> Path:
    n = 1
    while (p := folder / (f"{src.stem}{src.suffix.lower()}" if n == 1 else f"{src.stem} {n}{src.suffix.lower()}")).exists():
        n += 1
    return p


def bring(project: Path, src: Path, kind: str, copy: bool, scene: str, reason: str) -> str:
    """Link a library file to the project: a checked copy in its assets, or the file where it is. The original is only read."""
    media = project / "assets" / "media.json"
    if copy:
        rel = "assets/images" if kind == "image" else "assets/videos"
        folder = project / rel
        folder.mkdir(parents=True, exist_ok=True)
        to = free_name(folder, src)
        part = to.with_name(to.name + ".partial")
        shutil.copyfile(src, part)
        if part.read_bytes() != src.read_bytes():
            part.unlink(missing_ok=True)
            raise OSError(f"The copy of {src.name} did not match the original, so it was not used.")
        os.replace(part, to)
        file = f"{rel}/{to.name}"
    else:
        file = str(src)
    listed = [m for m in (read(media) or []) if m.get("file") != file]
    listed.append({"file": file, "kind": kind, "from": str(src), "link": "", "licence": "Your own library", "scene": scene, "moved": False,
                   "library": True, "where": "copy" if copy else "library", "reason": reason, "at": int(time.time() * 1000)})
    write(media, listed)
    return file


def run(data: str, roots: list[str]) -> None:
    index(Path(data), [r for r in roots if r])
