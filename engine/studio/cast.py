"""The cast of a story and when each one's mouth moves.

`designs` turns the script's cast list (a name and a look in words) into one fixed drawing per character: skin, hair, clothes,
size, glasses, beard, hat. The same words always give the same character, so it looks the same in every scene.

`mouths` gives Rhubarb mouth shapes (A to H, X for closed) for each speaker over the whole video. Rhubarb Lip Sync (MIT) is
used when it is on this PC, on each speaker's own lines; otherwise the shapes come from the letters of each word over its
time, which also works for Urdu. Nothing is downloaded here.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

COLOURS = {
    "navy": "#1F2E5A", "blue": "#2B6FD6", "red": "#D93A2B", "green": "#2E9E5B", "yellow": "#F2C230", "gold": "#D9A520", "orange": "#F07B22",
    "purple": "#7C4DD6", "pink": "#E85A9B", "black": "#1E1E22", "white": "#F4F4F0", "grey": "#8A8F99", "gray": "#8A8F99", "brown": "#7A5232",
    "velvet": "#7A1F3D", "maroon": "#6E1E2C", "beige": "#D9C7A6", "teal": "#1F8A8A",
}
SKINS = ["#F2C9A0", "#E0B088", "#C68E62", "#A8714A", "#7E5434"]
HAIRS = {"blond": "#D9B45A", "blonde": "#D9B45A", "red hair": "#B5502A", "ginger": "#B5502A", "grey hair": "#A9A9A9", "white hair": "#E6E6E6", "black hair": "#1A1A1A", "brown hair": "#5A3A1E"}


def _seed(text: str) -> int:
    return int(hashlib.sha1(text.encode("utf-8")).hexdigest()[:8], 16)


def design(name: str, look: str = "") -> dict:
    """One character from its name and the words of its look."""
    low, s = f" {look.lower()} ", _seed(f"{name.lower()}|{look.lower()}")
    words = re.findall(r"[a-z]+(?: hair)?", low)
    found = [COLOURS[w] for w in words if w in COLOURS]
    top = found[0] if found else ["#2B6FD6", "#E8472B", "#2E9E5B", "#7C4DD6", "#F07B22"][s % 5]
    bottom = found[1] if len(found) > 1 else ["#1B1F3B", "#4E5B78", "#3A2E25"][(s >> 3) % 3]
    hair = next((v for k, v in HAIRS.items() if k in low), ["#2B1D14", "#5A3A1E", "#1A1A1A", "#7A5232"][(s >> 5) % 4])
    kid = bool(re.search(r"\b(child|kid|boy|girl|baby|little)\b", low))
    woman = bool(re.search(r"\b(woman|girl|lady|she|her|mother|mom|wife|queen)\b", low))
    style = "bald" if "bald" in low else "curly" if "curly" in low else "bun" if "bun" in low else "long" if woman or "long hair" in low else "short"
    hat = "crown" if re.search(r"crown|king|queen", low) else "chef" if "chef" in low else "cap" if re.search(r"\bcap\b|hat", low) else None
    height = 1.12 if re.search(r"\btall\b|huge|big", low) else 0.86 if re.search(r"\bshort\b|tiny|small", low) else 1.0
    build = 1.25 if re.search(r"\bfat\b|round|chubby|stout", low) else 0.85 if re.search(r"thin|skinny|slim", low) else 1.0
    return {"name": name, "skin": SKINS[(s >> 7) % len(SKINS)], "hair": hair, "hairStyle": style, "top": top, "bottom": bottom, "height": height, "build": build,
            "glasses": bool(re.search(r"glasses|spectacles", low)), "beard": bool(re.search(r"beard|moustache|mustache", low)), "hat": hat, "kid": kid}


GROUP = re.compile(r"\b(crowd|people|audience|villagers|townsfolk|everyone|passers?-?by|fans|students|workers|soldiers|guests|extras)\b")
TOPS = ["#2B6FD6", "#E8472B", "#2E9E5B", "#7C4DD6", "#F07B22", "#1F8A8A", "#E85A9B", "#D9A520", "#7A1F3D", "#1F2E5A"]


def designs(cast: list[dict] | None) -> list[dict]:
    """Every named character of the script, designed once. A design he changed by hand (`design` in the cast) is kept.
    A group (a crowd, the people) is marked `group`: each of its members is drawn as a different person, in quieter colours.
    Two named characters never wear the same colour: the later one gets other clothes."""
    out = []
    for c in cast or []:
        name = str(c.get("name") or "").strip()
        if not name or name.lower() == "narrator":
            continue
        d = design(name, str(c.get("look") or ""))
        if GROUP.search(f"{name} {c.get('look') or ''}".lower()):
            d.update(group=True, hat=None)
        if not d.get("group") and not c.get("design"):
            used = {o["top"] for o in out if not o.get("group")}
            free = [t for t in TOPS if t not in used]
            if d["top"] in used and free:
                d["top"] = free[_seed(name) % len(free)]
        out.append({**d, **(c.get("design") or {}), "name": name})
    return out


def scale_sheet(people: list[dict], tall: bool) -> str:
    """One scale for the whole video, so the people keep their sizes to each other and to things in every scene."""
    if not people:
        return ""
    frame = 1920 if tall else 1080
    adult = round(frame * (0.3 if tall else 0.4))
    rows = []
    for c in people:
        if c.get("group"):
            continue
        h = round(adult * (0.62 if c.get("kid") else 1.0) * float(c.get("height") or 1))
        rows.append(f"- {c['name']}: height={{{h} * zoom}}{' (a child)' if c.get('kid') else ''}")
    return ("\nTHE SCALE OF THIS VIDEO, the same in every scene: pick one zoom per shot (1 for a wide shot, up to 1.8 for a close one) and draw everyone in "
            "the shot with it, so no one grows or shrinks between scenes:\n" + "\n".join(rows) + "\n"
            f"Things keep the same scale: a door is about {round(adult * 1.15)} * zoom px tall, a table {round(adult * 0.45)}, a chair seat {round(adult * 0.27)}, "
            f"a lamp or lantern you hold {round(adult * 0.12)}, a rowing boat {round(adult * 1.5)} long. A building, a tree or a lighthouse is far bigger than a person, "
            "or far away and small, never the same size by accident.\n")


# ---- mouths
VOWELS = {"a": "D", "e": "C", "i": "C", "o": "E", "u": "F", "y": "C"}
CONSONANTS = {**dict.fromkeys("mbp", "A"), **dict.fromkeys("fv", "G"), "l": "H", **dict.fromkeys("w", "F")}
# Urdu letters: lips closed, rounded, open, teeth.
URDU = {**dict.fromkeys("مبپ", "A"), **dict.fromkeys("فو", "F"), **dict.fromkeys("اآع", "D"), **dict.fromkeys("یےی", "C"), "ل": "H"}


def letters(word: str, start: float, end: float) -> list[dict]:
    """Mouth shapes for one word from its letters, spread over its time. Ends closed when the next word does not follow at once."""
    chars = [ch for ch in word.lower() if ch.isalpha()]
    if not chars or end <= start:
        return []
    step = (end - start) / len(chars)
    out, last = [], None
    for i, ch in enumerate(chars):
        shape = URDU.get(ch) or VOWELS.get(ch) or CONSONANTS.get(ch) or "B"
        if shape != last:
            out.append({"t": round(start + i * step, 3), "shape": shape})
            last = shape
    return out


def from_words(words: list[dict]) -> list[dict]:
    """Shapes from word times; the mouth closes in every pause longer than a fifth of a second."""
    cues: list[dict] = []
    for i, w in enumerate(words):
        s, e = float(w.get("start", 0)), float(w.get("end", 0))
        cues += letters(str(w.get("word") or w.get("text") or ""), s, e)
        nxt = float(words[i + 1]["start"]) if i + 1 < len(words) else None
        if nxt is None or nxt - e > 0.2:
            cues.append({"t": round(e, 3), "shape": "X"})
    return cues


def rhubarb() -> str | None:
    """Rhubarb Lip Sync, when it is on this PC: added in Settings, Optional engines, on the PATH, or where STUDIO_RHUBARB or the app's tools folder has it."""
    here = os.environ.get("STUDIO_RHUBARB")
    if here and Path(here).is_file():
        return here
    from . import optional

    added = optional.home("rhubarb")
    if added and (added / "ready.json").is_file() and (added / "app" / "rhubarb.exe").is_file():
        return str(added / "app" / "rhubarb.exe")
    tools = Path(os.environ.get("VEDITOR_HOME") or Path.home() / ".veditor") / "tools"
    found = next((str(p) for p in tools.glob("rhubarb*/rhubarb.exe")), None) if tools.is_dir() else None
    return found or shutil.which("rhubarb")


def parse_rhubarb(text: str, offset: float = 0.0) -> list[dict]:
    """Rhubarb's JSON: mouthCues with start and value."""
    data = json.loads(text)
    return [{"t": round(float(c["start"]) + offset, 3), "shape": c["value"] if c["value"] in "ABCDEFGHX" else "X"} for c in data.get("mouthCues", [])]


def from_recording(exe: str, sound: Path, start: float, end: float, urdu: bool) -> list[dict]:
    """Runs Rhubarb on one stretch of the recording. Phonetic mode for Urdu, which its English recogniser does not know."""
    with tempfile.TemporaryDirectory(prefix="studio-lips-") as tmp:
        clip = Path(tmp) / "line.wav"
        cut = subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{start:.3f}", "-to", f"{end:.3f}", "-i", str(sound), "-ac", "1", "-ar", "16000", str(clip)], capture_output=True)
        if cut.returncode:
            return []
        r = subprocess.run([exe, "-f", "json", "--extendedShapes", "GHX", *(["-r", "phonetic"] if urdu else []), str(clip)], capture_output=True, text=True, encoding="utf-8", timeout=300)
        return parse_rhubarb(r.stdout, start) if r.returncode == 0 and r.stdout.strip() else []


def mouths(lines: list[dict], words: list[dict], sound: Path | None = None, urdu: bool = False) -> dict[str, list[dict]]:
    """Mouth shapes for every speaker, over the whole video. `lines` have start, end and speaker; narrators have no mouth."""
    exe = rhubarb() if sound and Path(sound).is_file() else None
    out: dict[str, list[dict]] = {}
    for ln in lines:
        who = str(ln.get("speaker") or "").strip()
        if not who or who.lower() == "narrator":
            continue
        s, e = float(ln.get("start", 0)), float(ln.get("end", 0))
        cues = from_recording(exe, Path(sound), s, e, urdu) if exe else []
        if not cues:
            cues = from_words([w for w in words if s - 0.05 <= float(w.get("start", 0)) < e])
        out.setdefault(who, []).extend(cues)
    for cues in out.values():
        cues.sort(key=lambda c: c["t"])
    return out
