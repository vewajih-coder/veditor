"""His reference library: folders of his own notes, rules, SOPs and pictures (Settings > Folders > Reference folders).

They are only ever read, never changed, moved or copied anywhere but into the temporary folder an AI reads from. Each text file
(.md, .txt) and each picture becomes a card. The cards that fit a task best by their words go with it: to the Animation plan,
to each new animation, to the script and to the social posts. Nothing here leaves this PC except what is sent to the chosen AI
with that task. STUDIO_REFERENCES holds the folders, one per line.
"""
from __future__ import annotations

import os
import re
import shutil
from pathlib import Path

TEXT, PICTURE = {".md", ".txt"}, {".png", ".jpg", ".jpeg", ".webp"}
SKIP = re.compile(r"^(\.|__pycache__$|node_modules$)")
MOST, BIG = 600, 2_000_000  # cards per folder, and the largest file read
WORD = re.compile(r"[a-z0-9\u0600-\u06ff]{3,}")
COMMON = set("the and for with that this from your you are was what when how not but all can its into out one two any each more most also only".split())


def folders() -> list[Path]:
    return [Path(d) for d in (os.environ.get("STUDIO_REFERENCES") or "").splitlines() if d.strip() and Path(d.strip()).is_dir()]


def words(text: str) -> set[str]:
    return {w for w in WORD.findall(text.lower()) if w not in COMMON}


def body(path: Path) -> str:
    """The text of a card without its front matter, in one paragraph."""
    try:
        text = path.read_text(encoding="utf-8", errors="replace")
    except OSError:
        return ""
    text = re.sub(r"\A---\n.*?\n---\n", "", text, flags=re.S)
    return re.sub(r"\s+", " ", text).strip()


def cards() -> list[dict]:
    out = []
    for root in folders():
        n = 0
        for here, dirs, files in os.walk(root):
            dirs[:] = sorted(d for d in dirs if not SKIP.match(d))
            for f in sorted(files):
                p = Path(here) / f
                kind = "text" if p.suffix.lower() in TEXT else "picture" if p.suffix.lower() in PICTURE else None
                if not kind or SKIP.match(f) or p.stat().st_size > BIG:
                    continue
                where = str(p.parent.relative_to(root)).replace("\\", " / ")
                title = p.stem if where == "." else f"{where} / {p.stem}"
                out.append({"title": f"{root.name} / {title}", "path": str(p), "kind": kind})
                n += 1
                if n >= MOST:
                    break
            if n >= MOST:
                break
    return out


def pick(about: str, n: int = 5, kind: str = "text") -> list[dict]:
    """The `n` cards whose name and words fit `about` best. The name counts three times."""
    want = words(about)
    if not want:
        return []
    scored = []
    for c in cards():
        if c["kind"] != kind:
            continue
        text = body(Path(c["path"])) if kind == "text" else ""
        score = 3 * len(want & words(c["title"])) + len(want & words(text[:6000]))
        if score >= 2:
            scored.append((score, c["title"], {**c, "text": text}))
    return [c for _, _, c in sorted(scored, key=lambda x: (-x[0], x[1]))[:n]]


def for_text(about: str, n: int = 5, size: int = 900) -> str:
    """The best cards as text, for a prompt."""
    got = pick(about, n)
    if not got:
        return ""
    return ("HIS REFERENCE LIBRARY (his own rules and notes, the ones that fit this work. Follow them where they fit; a direction he wrote for this video wins):\n"
            + "\n".join(f"- {c['title']}: {c['text'][:size]}" for c in got))


def for_folder(about: str, into: Path, n: int = 3) -> list[str]:
    """Copies the best text cards and pictures into the folder the AI reads. Returns how they are listed. His files are only read."""
    names = []
    for i, c in enumerate(pick(about, n) + pick(about, 2, "picture")):
        src = Path(c["path"])
        name = f"reference-{i + 1}{src.suffix.lower()}"
        shutil.copyfile(src, into / name)
        names.append(f"{name} ({'his notes' if c['kind'] == 'text' else 'a picture from his references'}: {c['title']})")
    return names
