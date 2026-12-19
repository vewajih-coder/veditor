"""What he gives Claude to read first: links, documents, pictures, videos and folders, each with a note.

His files are only read where they are. Text is taken out of them here; PDFs and pictures go to Claude as they are, as
copies in a temporary folder that is the only place Claude can read. Recordings are written out with Whisper.
"""
from __future__ import annotations

import html
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from .progress import step

TEXT = {".txt", ".md", ".srt", ".vtt", ".csv", ".json", ".html", ".htm", ".rtf"}
PICTURE = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
MOVING = {".mp4", ".mov", ".mkv", ".webm", ".m4v", ".avi"}
SOUND = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
READABLE = TEXT | PICTURE | MOVING | SOUND | {".pdf", ".docx"}
LONGEST = 120_000  # letters of one text
IN_FOLDER = 30


def kind(path: Path) -> str:
    return "video" if path.suffix.lower() in MOVING | SOUND else "image" if path.suffix.lower() in PICTURE else "file"


def needs_whisper(sources: list[dict]) -> bool:
    return any(kind(f) == "video" for s in sources for f in files_of(s))


def files_of(source: dict) -> list[Path]:
    if source["kind"] in ("link", "note"):
        return []
    p = Path(source["at"])
    if p.is_dir():
        found = sorted(f for f in p.rglob("*") if f.is_file() and f.suffix.lower() in READABLE and not any(x.startswith(".") for x in f.relative_to(p).parts))
        return found[:IN_FOLDER]
    return [p] if p.is_file() else []


def plain(path: Path) -> str:
    """The words of a document, without its formatting."""
    ext = path.suffix.lower()
    if ext == ".docx":
        with zipfile.ZipFile(path) as z:
            inside = z.read("word/document.xml").decode("utf-8", "replace")
        text = "\n".join(html.unescape("".join(re.findall(r"<w:t(?: [^>]*)?>([^<]*)</w:t>", p))) for p in inside.split("</w:p>"))
    else:
        raw = path.read_bytes()[:4_000_000]
        text = next((raw.decode(e) for e in ("utf-8-sig", "utf-16", "cp1252") if fits(raw, e)), raw.decode("utf-8", "replace"))
        if ext in (".html", ".htm"):
            text = html.unescape(re.sub(r"<[^>]+>", " ", re.sub(r"(?is)<(script|style).*?</\1>", " ", text)))
        elif ext == ".rtf":
            text = re.sub(r"\\'[0-9a-f]{2}|\\[a-z]+-?\d* ?|[{}]", "", text)
        elif ext in (".srt", ".vtt"):
            text = captions(text)
    return re.sub(r"\n\s*\n+", "\n\n", text).strip()


def fits(raw: bytes, encoding: str) -> bool:
    if encoding == "utf-16" and raw[:2] not in (b"\xff\xfe", b"\xfe\xff"):
        return False
    try:
        raw.decode(encoding)
        return True
    except UnicodeDecodeError:
        return False


def captions(text: str) -> str:
    """A subtitle file as running text. Automatic captions say every line twice."""
    out: list[str] = []
    for line in text.splitlines():
        line = re.sub(r"<[^>]+>", "", line).strip()
        if not line or "-->" in line or line.isdigit() or line.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")):
            continue
        if line not in out[-2:]:
            out.append(line)
    return " ".join(out)


def recording(path: Path) -> str:
    from . import models, transcribe

    words = transcribe.transcribe(str(path))
    models.free_gpu()
    return " ".join(w["word"].strip() for w in words)


def frames(path: Path, out: Path, stem: str) -> list[Path]:
    """Four pictures from a video, so Claude also sees it."""
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "format=duration", "-of", "csv=p=0", str(path)], capture_output=True, text=True)
    try:
        long = float(r.stdout.strip())
    except ValueError:
        return []
    made = []
    for i in range(4):
        f = out / f"{stem}-{i + 1}.jpg"
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{long * (i + 0.5) / 4:.2f}", "-i", str(path), "-frames:v", "1", "-vf", "scale=960:-2", str(f)], capture_output=True)
        if f.is_file():
            made.append(f)
    return made


def online_captions(url: str) -> str:
    """What is said in an online video, from its own captions. Nothing of the video is downloaded."""
    tool = shutil.which("yt-dlp")
    if not tool or not re.match(r"https?://([a-z]+\.)?(youtube\.com|youtu\.be|vimeo\.com)/", url):
        return ""
    with tempfile.TemporaryDirectory(prefix="studio-captions-") as tmp:
        subprocess.run([tool, "--ignore-config", "--no-playlist", "--skip-download", "--write-subs", "--write-auto-subs", "--sub-langs", "en.*,ur", "--sub-format", "vtt", "-o", os.path.join(tmp, "c"), "--", url],
                       capture_output=True, timeout=120)
        found = sorted(Path(tmp).glob("*.vtt"), key=lambda f: -f.stat().st_size)
        return captions(found[0].read_text(encoding="utf-8", errors="replace")) if found else ""


def gather(sources: list[dict], into: Path, span=(0.0, 0.2)) -> tuple[str, list[dict]]:
    """Puts everything readable into `into`. Returns the list for Claude, and what was read for the app."""
    into.mkdir(parents=True, exist_ok=True)
    lines, read = [], []
    n = 0
    for i, s in enumerate(sources):
        step(span[0] + (span[1] - span[0]) * i / max(1, len(sources)), f"Reading {name_of(s)}")
        note = f" His note: {s['note']}" if s.get("note") else ""
        if s["kind"] == "note":
            lines.append(f"- He wrote: {s['at'][:20000]}")
            continue
        if s["kind"] == "link":
            try:
                said = online_captions(s["at"])
            except (subprocess.SubprocessError, OSError):
                said = ""
            if said:
                n += 1
                (into / f"source-{n}.txt").write_text(said[:LONGEST], encoding="utf-8")
                lines.append(f"- {s['at']} (a video; its captions are in source-{n}.txt).{note}")
            else:
                lines.append(f"- {s['at']} (open this page).{note}")
            read.append({"at": s["at"], "ok": True})
            continue
        files = files_of(s)
        if not files:
            read.append({"at": s["at"], "ok": False, "why": "It is not there any more, or nothing in it can be read."})
            continue
        for f in files:
            n += 1
            try:
                if f.suffix.lower() in PICTURE | {".pdf"}:
                    dest = into / f"source-{n}{f.suffix.lower()}"
                    shutil.copyfile(f, dest)
                    lines.append(f"- {dest.name} ({f.name}).{note}")
                elif kind(f) == "video":
                    said = recording(f)
                    (into / f"source-{n}.txt").write_text(said[:LONGEST], encoding="utf-8")
                    seen = [x.name for x in frames(f, into, f"source-{n}")] if f.suffix.lower() in MOVING else []
                    lines.append(f"- source-{n}.txt (what is said in {f.name}){', pictures from it: ' + ', '.join(seen) if seen else ''}.{note}")
                else:
                    (into / f"source-{n}.txt").write_text(plain(f)[:LONGEST], encoding="utf-8")
                    lines.append(f"- source-{n}.txt ({f.name}).{note}")
                read.append({"at": str(f), "ok": True})
            except SystemExit:
                raise  # a missing model: the app offers to install it
            except Exception as e:  # one broken file should not stop the research
                print(f"could not read {f}: {e!r}")
                read.append({"at": str(f), "ok": False, "why": "The file could not be read."})
    return "\n".join(lines), read


def glance(examples: list[dict], into: Path) -> str:
    """Examples to look at: pictures, and a few frames of videos. Nothing is written down."""
    lines = []
    for i, s in enumerate(examples, 1):
        note = f" He likes: {s['note']}" if s.get("note") else ""
        if s["kind"] == "link":
            lines.append(f"- {s['at']}{note}")
            continue
        shown = []
        for n, f in enumerate([f for f in files_of(s) if f.suffix.lower() in PICTURE | MOVING][:6], 1):
            if f.suffix.lower() in PICTURE:
                shutil.copyfile(f, into / f"example-{i}-{n}{f.suffix.lower()}")
                shown.append(f"example-{i}-{n}{f.suffix.lower()}")
            else:
                shown += [x.name for x in frames(f, into, f"example-{i}-{n}")]
        if shown:
            lines.append(f"- {', '.join(shown)}{note}")
    return "\n".join(lines)


def name_of(s: dict) -> str:
    if s["kind"] == "note":
        return "your note"
    return re.sub(r"^https?://(www\.)?", "", s["at"])[:60] if s["kind"] == "link" else Path(s["at"]).name
