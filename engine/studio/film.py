"""The moving video, from an approved storyboard to approved tracks.

tracks/film.json is everything the preview and the export play:
  lines      the spoken lines with their real times, which take of the voice each one uses, and how that line is said
  words      every spoken word with its time, for the subtitles
  scenes     the graphics, each on its track
  names      name titles (lower thirds) he added
  notes      what he pinned to a moment of the preview, and what came of it
  music      one piece of music under it, and effects: short sounds at their moments. See studio/sounds.py
  voice      speed, pitch and pause of a voice that reads the script
  sound      the voice, or the sound of his recording
  footage    his cut recording, when the graphics go over it
Every change is a new version in tracks/versions/<main|vertical>/<number>.json, so any of them can come back.

audio/takes/<voice and words>-<n>.wav keeps every take as it was spoken, with its word times beside it. Speed, pitch, pauses and
trims are applied to copies.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import subprocess
import tempfile
from pathlib import Path

from . import llm, looks, optional, render, sounds, stills, story, titles, urdu, ways, words
from .head import ffmpeg, read, write
from .progress import notice, result, step

GAP, NEW_PART, AFTER = 0.35, 0.35, 0.8  # pause between lines, what a new section adds, and the picture after the last word


def file(project: Path, cut: str) -> Path:
    return project / "tracks" / f"film{'-vertical' if cut == 'vertical' else ''}.json"


def needed(project: Path, cut: str) -> dict:
    film = read(file(project, cut))
    if not film:
        raise SystemExit("Make the moving tracks first.")
    return film


def put(project: Path, cut: str, film: dict, why: str) -> None:
    """Saves a change as a new version. The one before it is kept as it was at that moment, with what he edited by hand."""
    f, keep = file(project, cut), project / "tracks" / "versions" / cut
    keep.mkdir(parents=True, exist_ok=True)
    old = read(f)
    if old:
        write(keep / f"{old['version']}.json", old)
    n = 1 + max((int(x.stem) for x in keep.glob("*.json") if x.stem.isdigit()), default=0)
    film |= {"version": n, "parent": old["version"] if old else None, "made": story.now(), "why": why, "check": None}
    write(keep / f"{n}.json", film)
    write(f, film)
    result(f)


# ---- from the storyboard

def make(project: Path, cut: str, ask: dict) -> None:
    p, b = story.load(project), read(story.path(project, "board", cut))
    if not b or not b.get("approved"):
        raise SystemExit("Approve the storyboard first.")
    planned = story.timed(project, cut)
    known = {x["id"] for x in planned}
    if any(i not in known for s in b["scenes"] + b.get("layers", []) for i in s["lines"]):
        raise SystemExit("The script changed after this storyboard was made. Make the storyboard again.")
    old = read(file(project, cut)) or {}
    was = {x["id"]: x for x in old.get("lines", [])}
    film = {
        "lines": [{"id": x["id"], "text": x["text"], "start": x["start"], "end": x["end"], "new": bool(x["section"]) and i > 0,
                   **({k: was[x["id"]][k] for k in ("shown", "say") if was[x["id"]].get(k)} if was.get(x["id"], {}).get("text") == x["text"] else {})} for i, x in enumerate(planned)],
        "scenes": [{k: s[k] for k in ("id", "lines", "text", "start", "end", "type", "track", "props", "idea", "show", "place") if k in s} for s in b["scenes"]],
        # The plan's titles, lists and pictures, each on its own track over the scenes.
        "layers": [{k: s[k] for k in ("id", "lines", "text", "start", "end", "type", "track", "props", "idea", "show", "place", "moment", "alpha") if k in s} for s in b.get("layers", [])],
        "names": old.get("names", []), "notes": old.get("notes", []), "approved": {}, "voice": old.get("voice"), "sound": None, "footage": None, "words": [],
        "music": old.get("music"), "effects": old.get("effects") or [],
        "board": b["approved"],
    }
    s = read(story.path(project, "script", cut)) or {}
    if p["mode"] == "footage":
        film["footage"] = {"file": cut_footage(project), "face": b.get("face") or (old.get("footage") or {}).get("face") or "centre"}
        film["voice"] = None
        film["words"] = footage_words(project)
    elif s.get("timed"):
        film["voice"] = None
        film["words"] = [w for x in story.all_lines(s) for w in x.get("words") or stills.spread(x["text"], x["start"], x["end"])]
        media = Path(s["timed"].get("media") or "")
        if media.is_file():
            film["sound"] = recording(project, media)
    elif p.get("voice") and "t5" in p["tracks"]:
        film["voice"] = {"speed": 1.0, "pitch": 0, "gap": GAP, **(film["voice"] or {}), "name": p["voice"]}
        with_way(film["voice"], p)
        speak(project, cut, film, [])
    else:
        film["voice"] = None
        film["words"] = [w for x in film["lines"] for w in stills.spread(x["text"], x["start"], x["end"])]
        if "t5" in p["tracks"]:
            notice("No voice is chosen in the Brief, so the video is silent and its times are estimates.")
    correct(film)
    film["duration"] = end_of(film)
    at = {x["id"]: x["start"] for x in film["lines"]}
    both = [(x["start"], at[x["id"]]) for x in old.get("lines", []) if x["id"] in at]
    for e in film["effects"]:  # each stays as far from the line it belongs to as it was
        a, b = max((p for p in both if p[0] <= e["at"] + 0.3), default=(0.0, 0.0))
        e["at"] = round(min(film["duration"], max(0.0, e["at"] - a + b)), 2)
    # With the sounds switched on they come with the animations. His own and the ones he changed stay.
    if (p.get("sfx") or "track") != "off" and not any(e.get("suggested") for e in film["effects"]) and optional.python("sound-effects"):
        try:
            sounds.plan(project, film)
        except SystemExit as problem:
            notice(f"The video is ready, but without suggested sound effects: {problem}")
    put(project, cut, film, "Made from the storyboard")
    sounds.listed(project, cut, p, film)


def end_of(film: dict) -> float:
    return round(max([film["lines"][-1]["end"] + (film["lines"][-1].get("say") or {}).get("after", 0) + AFTER, *(s["end"] for s in film["scenes"] + film.get("layers", [])), *(n["end"] for n in film["names"])]), 3)


def correct(film: dict) -> None:
    """His corrections to the subtitles, on the words of the lines they belong to."""
    if not any(x.get("shown") for x in film["lines"]):
        return
    out, lines = [], film["lines"]
    for i, x in enumerate(lines):
        until = lines[i + 1]["start"] if i + 1 < len(lines) else 1e9
        mine = [w for w in film["words"] if (x["start"] if i else -1) <= w["start"] + 0.001 < until]
        if x.get("shown") and mine:
            now = x["shown"].split()
            mine = [{**w, "word": n} for w, n in zip(mine, now)] if len(now) == len(mine) else stills.spread(x["shown"], mine[0]["start"], mine[-1]["end"])
        out += mine
    film["words"] = out


# ---- his recording

def cut_footage(project: Path) -> str:
    """The talking head as it is cut now. Cut again only when it changed since the last time."""
    from . import head

    done, asked = project / "renders" / "talking-head.mp4", read(project / "tracks" / "head.json")
    if not done.is_file() or read(done.with_suffix(".json")) != asked:
        head.render(project)
    small = project / ".cache" / "film" / "footage.mp4"
    small.parent.mkdir(parents=True, exist_ok=True)
    if not small.is_file() or small.stat().st_mtime < done.stat().st_mtime:
        part = small.with_suffix(".partial.mp4")
        ffmpeg(["-i", str(done), "-vf", "scale='min(1280,iw)':-2,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "24", "-g", "15", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", str(part)],
               long_of(done), (0.9, 0.98), "Making the preview of your recording")
        os.replace(part, small)
    return "renders/talking-head.mp4"


def footage_words(project: Path) -> list[dict]:
    from fractions import Fraction

    from . import head

    info, cut = read(project / "sources" / "footage.json"), read(project / "tracks" / "head.json")
    return head.retimed(read(project / "script" / "transcript.json"), (cut or {}).get("pieces") or [[0, info["frames"]]], Fraction(*info["fps"]))


def long_of(media: Path) -> float:
    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(media)], capture_output=True, text=True)
    try:
        return float(r.stdout.strip())
    except ValueError:
        raise SystemExit(f"{media.name} could not be opened.") from None


def recording(project: Path, media: Path) -> str:
    """The sound of the recording a transcript came from. The recording itself is only read."""
    st = media.stat()
    out = project / "audio" / f"recording-{hashlib.sha256(f'{media} {st.st_size} {int(st.st_mtime)}'.encode()).hexdigest()[:10]}.flac"
    if not out.is_file():
        out.parent.mkdir(exist_ok=True)
        part = out.with_suffix(".partial.flac")
        ffmpeg(["-i", str(media), "-map", "0:a:0", "-ar", "48000", str(part)], long_of(media), (0.1, 0.9), "Reading the sound of the recording")
        os.replace(part, out)
    return f"audio/{out.name}"


# ---- the voice

def key(voice: str, text: str, way: dict | None = None) -> str:
    how = ways.recorded(voice, text, way)
    return hashlib.sha256((f"{voice}\n{text}" + (f"\n{how}" if how else "")).encode()).hexdigest()[:12]


def way_of(film: dict, line: dict) -> dict | None:
    """The way of speaking of one line: its own, else the one of the video."""
    return ways.clean((line.get("say") or {}).get("way")) or ways.clean(film["voice"].get("way"))


def takes_of(project: Path, voice: str, text: str, way: dict | None = None) -> list[str]:
    found = [f.stem for f in (project / "audio" / "takes").glob(f"{key(voice, text, way)}-*.wav") if f.with_suffix(".json").is_file()]
    return sorted(found, key=lambda n: int(n.rsplit("-", 1)[1]))


def with_way(v: dict, p: dict) -> None:
    """The way of speaking from the Brief. Choosing another one brings its pause along; his own pause stays otherwise."""
    way = ways.clean(p.get("way"))
    if way != v.get("way"):
        v["gap"] = way["gap"] if way else GAP
        v.pop("way", None)
        v |= {"way": way} if way else {}


def unpaid(film: dict) -> bool:
    """Was any line of this video spoken by OmniVoice? Then it may not be used for paid work."""
    return bool(film.get("voice")) and any(stills.URDU.search(x["text"]) for x in film.get("lines") or [])


def record(project: Path, voice: str, asked: list[tuple[str, dict | None]], span: tuple[float, float]) -> None:
    """One new take of each text in its way of speaking, with the time of every word in it."""
    import numpy as np
    import soundfile as sf
    from math import gcd
    from scipy.signal import resample_poly

    from . import models, voices

    urdu.in_urdu([text for text, _ in asked])
    folder = project / "audio" / "takes"
    folder.mkdir(parents=True, exist_ok=True)
    a, b = span
    engine = voices.engine_for(voice)
    made: list[tuple[str, str, float]] = []
    heard, at, segments = [], 0.0, []
    asked = sorted(asked, key=lambda t: bool(stills.URDU.search(t[0])))  # each language has an engine of its own, so one after the other
    texts = [t for t, _ in asked]
    for i, (text, way) in enumerate(asked):
        step(a + (b - a) * (0.15 + 0.7 * i / len(texts)), f"Recording line {i + 1} of {len(texts)}")
        x = tight(np.asarray(engine.say(text, way) if way else engine.say(text), dtype=np.float32), engine.sr)
        if len(x) < engine.sr * 0.1:
            raise SystemExit(f"The voice said nothing for: {text[:80]}")
        have = takes_of(project, voice, text, way)
        name = f"{key(voice, text, way)}-{int(have[-1].rsplit('-', 1)[1]) + 1 if have else 1}"
        sf.write(folder / f"{name}.wav", x, engine.sr)
        long, g = len(x) / engine.sr, gcd(16000, engine.sr)
        made.append((name, text, long))
        # A written-down take is complete; without exact times yet, so a stopped task keeps it.
        write(folder / f"{name}.json", {"text": text, "voice": voice, "seconds": round(long, 3), "words": stills.spread(text, 0, long)})
        heard += [resample_poly(x, 16000 // g, engine.sr // g).astype(np.float32), np.zeros(8000, np.float32)]
        segments.append({"text": text, "start": at, "end": at + long})
        at += len(heard[-2]) / 16000 + 0.5
    del engine
    models.free_gpu()
    step(a + (b - a) * 0.88, "Placing every word exactly")
    with tempfile.TemporaryDirectory(prefix="studio-voice-") as tmp:
        wav = Path(tmp) / "takes.wav"
        sf.write(wav, np.concatenate(heard), 16000)
        exact = words.align(wav, segments, words.guess([{"text": t} for t in texts]))
    for (name, text, long), s, x in zip(made, segments, exact):
        if x:
            mine = [{"word": w["word"], "start": round(max(0, w["start"] - s["start"]), 3), "end": round(min(long, w["end"] - s["start"]), 3)} for w in x]
            write(folder / f"{name}.json", {"text": text, "voice": voice, "seconds": round(long, 3), "words": mine, "exact": True})


def tight(x, sr: int):
    """Without the silence a voice leaves before and after a line, so the pause he sets is the pause he hears."""
    import numpy as np

    hop = sr // 100
    loud = np.sqrt((x[: len(x) // hop * hop].reshape(-1, hop) ** 2).mean(1))
    on = np.flatnonzero(loud > max(0.002, loud.max() * 0.02)) if len(loud) else []
    return x[max(0, on[0] - 4) * hop:(on[-1] + 9) * hop] if len(on) else x


def line_voices(project: Path, cut: str, film: dict) -> dict[str, str]:
    """The voice of every line: the one the Brief gives each character in castVoices ("Narrator" for the telling), else the video's voice."""
    given = {str(k).strip().lower(): str(v) for k, v in (story.load(project).get("castVoices") or {}).items() if str(v).strip()}
    if not given:
        return {}
    script = read(story.path(project, "script", cut)) or {}
    speaker = {x["id"]: x.get("speaker") or "narrator" for sec in script.get("sections", []) for x in sec.get("lines", [])}
    return {x["id"]: given[speaker.get(x["id"], "narrator").lower()] for x in film["lines"] if speaker.get(x["id"], "narrator").lower() in given}


def speak(project: Path, cut: str, film: dict, again: list[str], span=(0.02, 0.9)) -> None:
    """Records what is missing and what he wants again, then joins the chosen takes and moves everything to the new times.
    Each character can have a voice of their own; the lines are recorded voice by voice."""
    v = film["voice"]
    per = line_voices(project, cut, film)
    vo = lambda x: per.get(x["id"], v["name"])  # noqa: E731
    by: dict[str, dict] = {}
    for x in film["lines"]:
        way = way_of(film, x)
        if x["id"] in again or not takes_of(project, vo(x), x["text"], way):
            by.setdefault(vo(x), {})[key(vo(x), x["text"], way)] = (x["text"], way)
    a, b = span
    for i, (name, want) in enumerate(by.items()):
        record(project, name, list(want.values()), (a + (b - a) * i / len(by), a + (b - a) * (i + 1) / len(by)))
    for x in film["lines"]:
        have = takes_of(project, vo(x), x["text"], way_of(film, x))
        if x["id"] in again or x.get("take") not in have:
            x["take"] = have[-1]
            x.pop("trim", None)
    follow(film, join(project, cut, film))
    correct(film)


SAY = {"speed": (0.6, 1.5, 1.0), "pitch": (-6.0, 6.0, 0.0), "before": (0.0, 3.0, 0.0), "after": (0.0, 3.0, 0.0)}  # least, most, and what changes nothing


def said_as(ask, text: str) -> dict | None:
    """How one line is said, on top of the settings of the whole voice. Nothing that changes nothing is kept."""
    if not isinstance(ask, dict):
        return None
    out = {}
    for k, (least, most, usual) in SAY.items():
        if isinstance(ask.get(k), (int, float)) and (n := round(min(most, max(least, float(ask[k]))), 2)) != usual:
            out[k] = n
    if way := ways.clean(ask.get("way")):
        out["way"] = way
    strong = sorted({i for i in ask.get("strong") or [] if isinstance(i, int) and 0 <= i < len(text.split())})
    return out | ({"strong": strong} if strong else {}) or None


def bent(sound, sr: int, tempo: float, pitch: float):
    """The same words faster or slower, higher or lower."""
    import numpy as np

    if abs(tempo - 1) < 0.001 and not pitch:
        return sound
    raw = ["-f", "f32le", "-ar", str(sr), "-ac", "1"]
    r = subprocess.run(["ffmpeg", "-v", "error", *raw, "-i", "-", "-af", f"rubberband=tempo={tempo:.4f}:pitch={2 ** (pitch / 12):.6f}:formant=preserved", *raw, "-"], input=sound.astype(np.float32).tobytes(), capture_output=True)
    if r.returncode or not r.stdout:
        raise SystemExit(f"A line could not be changed: {r.stderr.decode(errors='replace').strip()[-300:]}")
    return np.frombuffer(r.stdout, np.float32).copy()


def stress(sound, sr: int, spoken: list[dict], strong: list[int]):
    """The chosen words a good deal louder, with soft edges, so they stand out from the rest of the line."""
    import numpy as np

    gain = np.ones(len(sound), np.float32)
    for i in strong:
        if i < len(spoken):
            a, b = int(max(0, spoken[i]["start"] - 0.02) * sr), int((spoken[i]["end"] + 0.02) * sr)
            edge = int(0.04 * sr)
            x = np.arange(len(sound))
            gain = np.maximum(gain, 1 + 0.7 * np.clip(np.minimum((x - a) / edge + 1, (b - x) / edge + 1), 0, 1).astype(np.float32))
    return np.clip(sound * gain, -1, 1)


def fit(project: Path, cut: str, film: dict, folder: Path, speed: float) -> float:
    """How much of each pause between lines stays, so the voice fits the length he set (never under a third of a pause).
    It says so when the words alone are already longer."""
    if not (project / "project.json").is_file():
        return 1.0
    want = (story.cuts(story.load(project)).get(cut) or {}).get("minutes")
    if not want:
        return 1.0
    v, talk, gaps = film["voice"], 0.0, 0.0
    for i, x in enumerate(film["lines"]):
        meta = read(folder / f"{x['take']}.json") or {}
        a, b = x.get("trim") or (0.0, meta.get("seconds", 0.0))
        talk += max(0.0, b - a)
        if i:
            gaps += ((x.get("say") or {}).get("way") or {}).get("gap", v["gap"]) + (NEW_PART if x.get("new") else 0)
    room = want * 60 * speed - talk - AFTER
    keep = 1.0 if gaps <= 0 or room >= gaps else max(1 / 3, room / gaps)
    over = (talk + gaps * keep + AFTER) / speed - want * 60
    if over > want * 60 * 0.05:
        notice(f"The voice is {round(over)} s longer than the {fmt_len(want)} you set, even with shorter pauses. Shorten the script or speak faster.")
    return keep


def fmt_len(minutes: float) -> str:
    return f"{round(minutes * 60)} s" if minutes < 2 else f"{minutes:g} minutes"


def join(project: Path, cut: str, film: dict) -> list[dict]:
    """The chosen takes as one sound. Returns the lines with their new times and fills in the words."""
    import numpy as np
    import soundfile as sf

    v, folder = film["voice"], project / "audio" / "takes"
    speed = min(1.5, max(0.6, float(v["speed"])))
    # When a line has a speed or a pitch of its own, every line is changed once by itself. Else the whole voice is, in one go.
    # A way of speaking has a speed and a pitch too, except where the engine already spoke at that speed.
    hows = [way_of(film, x) for x in film["lines"]]
    each = any(hows) or any((x.get("say") or {}).get(k) for x in film["lines"] for k in ("speed", "pitch"))
    stretch = 1.0 if each else speed
    squeeze = fit(project, cut, film, folder, speed)
    parts, lines, said, at, sr, rest = [], [], [], 0.0, 0, 0.0
    for i, x in enumerate(film["lines"]):
        meta = read(folder / f"{x['take']}.json")
        sound, rate = sf.read(folder / f"{x['take']}.wav", dtype="float32")
        sr, say = sr or rate, x.get("say") or {}
        rest += say.get("before", 0)
        a, b = x.get("trim") or (0.0, meta["seconds"])
        a = min(max(0.0, a), meta["seconds"] - 0.1)
        b = min(max(a + 0.1, b), meta["seconds"])
        piece = sound[int(a * sr):int(b * sr)].copy()
        edge = min(len(piece) // 4, int(0.006 * sr))
        ramp = np.linspace(0, 1, edge, dtype=np.float32)
        piece[:edge] *= ramp
        piece[len(piece) - edge:] *= ramp[::-1]
        if i:
            rest += (((say.get("way") or {}).get("gap", v["gap"])) + (NEW_PART if x.get("new") else 0)) * squeeze
        if rest:
            parts.append(np.zeros(int(rest * stretch * sr), np.float32))  # stretched with the rest below
            at += len(parts[-1]) / sr
        rest = say.get("after", 0)
        whole_of = len(piece) / sr
        if say.get("strong"):
            piece = stress(piece, sr, [{"start": w["start"] - a, "end": w["end"] - a} for w in meta["words"]], say["strong"])
        if each:
            how = hows[i] or {"speed": 1, "pitch": 0}
            tempo = speed * say.get("speed", 1) * (1 if ways.paced(v.get("name") or "", x["text"]) else how["speed"])
            piece = bent(piece, sr, min(2.0, max(0.5, tempo)), min(12.0, max(-12.0, float(v["pitch"]) + say.get("pitch", 0) + how["pitch"])))
        longer = len(piece) / sr / whole_of
        for w in meta["words"]:
            if (w["start"] + w["end"]) / 2 >= a and (w["start"] + w["end"]) / 2 <= b:
                said.append({"word": w["word"], "start": at + max(0, w["start"] - a) * longer, "end": at + (min(b, w["end"]) - a) * longer})
        lines.append({**x, "start": at, "end": at + len(piece) / sr, "seconds": meta["seconds"]})
        parts.append(piece)
        at += len(piece) / sr
    what = json.dumps([[x["take"], x.get("trim"), x.get("new"), *([x["say"]] if x.get("say") else [])] for x in film["lines"]] + [speed, v["pitch"], v["gap"], round(squeeze, 4), *([v["way"]] if v.get("way") else [])])
    out = project / "audio" / f"voice{'-vertical' if cut == 'vertical' else ''}-{hashlib.sha256(what.encode()).hexdigest()[:10]}.flac"
    if not out.is_file():
        step(0.92, "Joining the voice")
        with tempfile.TemporaryDirectory(prefix="studio-voice-") as tmp:
            whole, part = Path(tmp) / "voice.wav", out.with_suffix(".partial.flac")
            sf.write(whole, np.concatenate(parts), sr)
            change = f"rubberband=tempo={speed}:pitch={2 ** (float(v['pitch']) / 12):.6f}:formant=preserved," if not each and (speed != 1 or v["pitch"]) else ""
            r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-nostdin", "-i", str(whole), "-af", f"{change}loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", str(part)], capture_output=True, text=True)
            if r.returncode:
                raise SystemExit(f"The voice could not be joined: {r.stderr.strip()[-300:]}")
            os.replace(part, out)
    # What the stretched sound really measures, so words never drift in a long video.
    scale = sf.info(out).duration / at
    if abs(scale * stretch - 1) > 0.02:
        raise SystemExit("The joined voice does not have the length it should have. Try again.")
    for x in [*lines, *said]:
        x["start"], x["end"] = round(x["start"] * scale, 3), round(x["end"] * scale, 3)
    film["sound"], film["words"] = f"audio/{out.name}", said
    return lines


def follow(film: dict, lines: list[dict]) -> None:
    """Every graphic stays with the words it was made for when their times change."""
    import numpy as np

    old = film["lines"]
    a = [x["start"] for x in old] + [old[-1]["end"]]
    b = [x["start"] for x in lines] + [lines[-1]["end"]]

    def to(t: float) -> float:
        if t <= a[0] or t >= a[-1]:
            return max(0.0, t + (b[0] - a[0] if t <= a[0] else b[-1] - a[-1]))
        return float(np.interp(t, a, b))

    def inside(x, start: float, new: float, latest: float):
        if isinstance(x, list):
            return [inside(y, start, new, latest) for y in x]
        if not isinstance(x, dict):
            return x
        x = {k: inside(y, start, new, latest) for k, y in x.items()}
        if isinstance(x.get("at"), (int, float)):
            x["at"] = round(min(latest, max(0.0, to(start + x["at"]) - new)), 2)
        return x

    for s in film["scenes"] + film.get("layers", []):
        start, end = to(s["start"]), to(s["end"])
        s["props"] = inside(s["props"], s["start"], start, max(0.0, end - start - 0.5))
        s["start"], s["end"] = round(start, 3), round(end, 3)
    for x in [*film["names"], *(n for n in film["notes"] if n["state"] == "open"), *(film.get("effects") or [])]:
        for k in ("start", "end", "at"):
            if k in x:
                x[k] = round(to(x[k]), 3)
    film["lines"] = lines


def voice(project: Path, cut: str, ask: dict) -> None:
    """New settings, another take of some lines, or another voice from the Brief."""
    p, film = story.load(project), needed(project, cut)
    if not film.get("voice"):
        raise SystemExit("This video has no voice that reads the script.")
    if not p.get("voice"):
        raise SystemExit("Choose a voice in the Brief first.")
    v, before = film["voice"], film["voice"]["name"]
    for k, least, most in (("speed", 0.6, 1.5), ("pitch", -6, 6), ("gap", 0.0, 2.0)):
        if isinstance(ask.get(k), (int, float)):
            v[k] = min(most, max(least, ask[k]))
    v["name"] = p["voice"]
    with_way(v, p)
    for x in film["lines"]:
        mine = (ask.get("lines") or {}).get(x["id"]) or {}
        if mine.get("take") and mine["take"] in takes_of(project, v["name"], x["text"], way_of(film, x)) and mine["take"] != x.get("take"):
            x["take"] = mine["take"]
            x.pop("trim", None)
        if "trim" in mine:
            x.pop("trim", None)
            if mine["trim"]:
                x["trim"] = [round(float(t), 3) for t in mine["trim"][:2]]
        if "say" in mine:
            x.pop("say", None)
            if how := said_as(mine["say"], x["text"]):
                x["say"] = how
    again = [str(i) for i in ask.get("again") or []]
    speak(project, cut, film, again)
    film["duration"] = end_of(film)
    film["approved"] = {k: x for k, x in film["approved"].items() if k not in ("t5", "captions")}
    put(project, cut, film, "Another voice" if v["name"] != before else f"New take of {len(again)} line{'s' if len(again) != 1 else ''}" if again else "The voice was changed")


# ---- notes

CHANGE = """You are the motion designer of an explainer video that is already animated. He watched it and pinned notes to moments. Change only the scenes listed below, and in each do exactly what its notes ask. Keep every text, number, colour, part and time that no note mentions, word for word.

Each note comes with the frame he was looking at (open the file with Read). A ring in the frame marks the spot he clicked.
- "props" are complete: send back everything the scene needs, also what stays.
- "at" inside props is seconds after the scene starts, when that part appears. An "at" directly in props holds the whole graphic back. Use them when he wants something sooner or later.
- "start" and "end" of a scene are seconds in the video. Change them only when he asks for the scene itself to come, stay or go at another time.
- "colours" directly in props gives this one scene its own colours, any of: text, primary (highlights), info, alt, negative, as "#RRGGBB". Only when he asks for a colour. It must be easy to read on the background in the frame.
- Use another graphic only when he asks for one or when his wish can not be done with this one.
- Every number, name, date and quote on screen must be in the lines, in the scene as it is now, or in his note.
- "said": one short sentence telling him what you changed. If a note can not be done with these graphics, send the scene back exactly as it is and say why.

GRAPHICS you may use:
{types}
{look}{rules}
Return JSON only: {{"scenes": [{{"id": str, "type": str, "props": {{}}, "idea": str, "start": number, "end": number, "said": str}}]}}"""


def scene_at(film: dict, note: dict) -> dict | None:
    on = [s for s in film["scenes"] if s["start"] <= note["at"] < s["end"]] or sorted(film["scenes"], key=lambda s: min(abs(s["start"] - note["at"]), abs(s["end"] - note["at"])))
    return next((s for s in film["scenes"] if s["id"] == note.get("scene")), None) or (on[0] if on else None)


def revise(project: Path, cut: str, ask: dict) -> None:
    p, film = story.load(project), needed(project, cut)
    notes = [n for n in film["notes"] if n["state"] == "open" and n["text"].strip() and n["track"] not in ("t5", "captions", "names")]
    if not notes:
        raise SystemExit("Write a note first.")
    by: dict[str, list[dict]] = {}
    for n in notes:
        if s := scene_at(film, n):
            by.setdefault(s["id"], []).append(n)
    types = story.allowed(p)
    with tempfile.TemporaryDirectory(prefix="studio-notes-") as tmp:
        step(0.03, "Looking at the moments you marked")
        frames(project, cut, film, notes, Path(tmp))
        told = []
        for id_, mine in by.items():
            s = next(x for x in film["scenes"] if x["id"] == id_)
            told.append(f"SCENE {id_}, {s['start']:.2f} to {s['end']:.2f}, {s['type']}\nprops now: {json.dumps(s['props'], ensure_ascii=False)}\nspoken: {s['text']}\n"
                        + "\n".join(f"Note at {n['at']:.2f} (frame note-{notes.index(n) + 1}.jpg{', the ring marks the spot' if n.get('spot') else ''}): {n['text']}" for n in mine))
        lines = [{"section": "", "facts": [], **x} for x in film["lines"]]
        step(0.15, f"{llm.name()} is changing {len(by)} scene{'s' if len(by) > 1 else ''}")
        res = story.ask_in(p, CHANGE.format(types=story.listing(types), look=story.look_words(p), rules=looks.motion_rules()), story.script_text(lines) + "\n\nCHANGE THESE:\n\n" + "\n\n".join(told),
                           folder=Path(tmp), on=story.working(0.15, 0.95), effort="high")
    done = apply(film, by, story.listed(res.get("scenes"), "id"), {t["id"] for t in types}, lines)
    if not done and any(n.get("said") for n in notes):
        write(file(project, cut), film)  # nothing changed, so no new version: only the answers to his notes
        notice(f"Nothing was changed. {llm.name()} wrote the reason under your note.")
        result(file(project, cut))
        return
    if not done:
        raise SystemExit(f"{llm.name()} sent back nothing usable. Your notes are still here: try again, or say it in other words.")
    if len(done) < len(by):
        notice(f"{len(by) - len(done)} scene{'s' if len(by) - len(done) > 1 else ''} could not be changed. The notes on {'them' if len(by) - len(done) > 1 else 'it'} are still open.")
    film["duration"] = end_of(film)
    put(project, cut, film, "Changed: " + "; ".join(n["text"].strip() for i in done for n in by[i])[:160])


COLOURS = {"text", "primary", "info", "alt", "negative"}
HEX = re.compile(r"#[0-9a-fA-F]{6}")


def apply(film: dict, by: dict[str, list[dict]], got: list[dict], types: set[str], lines: list[dict]) -> list[str]:
    """Puts the changed scenes in place and leaves every other one alone. Returns which ones changed."""
    version, done = film["version"] + 1, []
    for new in got:
        i = next((i for i, s in enumerate(film["scenes"]) if s["id"] == new["id"]), None)
        if i is None or new["id"] not in by or new["id"] in done:
            continue
        s = film["scenes"][i]
        if not story.complete(new.get("type"), new.get("props"), types):
            continue
        pages = {x["url"] for x in render.pictures(s["props"]) if x.get("url")} | {u for n in by[new["id"]] for u in re.findall(r"https?://\S+", n.get("text", ""))}
        kind, props = story.usable(new["type"], new["props"], types, [{"text": s["text"], "pages": pages}])
        props = story.with_times(props, lines, s["start"], max(0.0, s["end"] - s["start"] - 0.5))
        story.keep_links(s["props"], props)
        if "colours" in props:
            mine = props.pop("colours")
            if mine := {k: v for k, v in mine.items() if k in COLOURS and HEX.fullmatch(str(v))} if isinstance(mine, dict) else {}:
                props["colours"] = mine
        said, times = str(new.get("said") or "")[:300], [(x["start"], x["end"]) for x in film["scenes"]]
        film["scenes"][i] = {**s, "type": kind, "track": story.TYPES[kind]["track"], "props": props, "idea": str(new.get("idea") or s["idea"])}
        move(film["scenes"], i, new.get("start"), new.get("end"))
        if (kind, props) == (s["type"], s["props"]) and times == [(x["start"], x["end"]) for x in film["scenes"]]:
            film["scenes"][i] = s
            for n in by[new["id"]]:
                n["said"] = said or "Nothing was changed."
            continue
        for t in {s["track"], film["scenes"][i]["track"]}:
            film["approved"].pop(t, None)
        for n in by[new["id"]]:
            n |= {"state": "applied", "version": version, "said": said}
        done.append(new["id"])
    return done


def move(scenes: list[dict], i: int, start, end) -> None:
    """Another start or end, never into a neighbour. A neighbour that touched it goes along, and keeps at least a second."""
    s = scenes[i]
    before, after = scenes[i - 1] if i else None, scenes[i + 1] if i + 1 < len(scenes) else None
    if isinstance(start, (int, float)) and abs(start - s["start"]) > 0.05:
        touching = before is not None and abs(before["end"] - s["start"]) < 0.05
        start = round(min(s["end"] - 1, max(0.0 if not before else before["start"] + 1 if touching else before["end"], start)), 3)
        if touching:
            before["end"] = start
        s["start"] = start
    if isinstance(end, (int, float)) and abs(end - s["end"]) > 0.05:
        touching = after is not None and abs(after["start"] - s["end"]) < 0.05
        end = round(max(s["start"] + 1, min(end if not after else after["end"] - 1 if touching else after["start"], end)), 3)
        if touching:
            after["start"] = end
        s["end"] = end


# ---- what the renderer gets

def empty_layer(s: dict) -> bool:
    """A picture on its own track that has no picture yet. The previews show its place; the finished video leaves it out."""
    got = render.pictures(s.get("props") or {})
    return bool(got) and not any(x.get("src") for x in got)


def without_empty(scenes: list[dict]) -> list[dict]:
    """A picture scene still waiting for its picture is not in the finished video: the scene before it stays on a little longer."""
    out: list[dict] = []
    for s in scenes:
        if empty_layer(s) and out and abs(out[-1]["end"] - s["start"]) < 0.05:
            out[-1] = {**out[-1], "end": s["end"]}
        elif not empty_layer(s):
            out.append(s)
    return out


def props_of(project: Path, cut: str, film: dict, fmt: str, *, small: bool = False, final: bool = False) -> dict:
    p = story.load(project)
    w, h = stills.SIZES[fmt]
    look = p.get("look") or "clean"
    scenes = titles.timed(json.loads(json.dumps(film["scenes"])), p.get("titles"))
    layers = [x for x in json.loads(json.dumps(film.get("layers", []))) if not (final and empty_layer(x))]
    if final:
        scenes = without_empty(scenes)
    for s in scenes + layers:
        for x in render.pictures(s["props"]):
            if x.get("src"):
                x["src"] = stills.inside(project, x["src"])
    foot = film.get("footage")
    if foot:
        light = project / ".cache" / "film" / "footage.mp4"
        foot = {**foot, "src": str(light if small and light.is_file() else project / foot["file"])}
    urdu = looks.urdu_font() if stills.URDU.search(json.dumps([scenes, film["words"], film["names"]], ensure_ascii=False)) else None
    music = film.get("music")
    hook = p.get("hookLook")
    who = lip_sync(project, cut, film, small)
    return {**who, "mode": "story", "theme": looks.saved(look), "palette": looks.saved(p.get("palette") or None), "opening": {"theme": looks.saved(hook), "until": opening_end(scenes)} if hook else None, "width": w, "height": h, "fps": stills.FPS, "duration": film["duration"],
            "subtitles": looks.subtitles(look, p.get("subtitles")) if p.get("captions") and not p.get("noText") else None, "words": film["words"], "punctuation": p.get("punctuation", True) is not False, "busy": story.busy(p), "urdu": str(urdu) if urdu else None, "scenes": scenes, "layers": layers, "names": [] if p.get("noText") else film["names"],
            "voice": str(project / film["sound"]) if film.get("sound") else None, "footage": foot,
            "bed": {**music, "file": str(project / music["file"])} if music else None, "titles": None if p.get("noText") else p.get("titles") or None, "effects": [{**e, "file": str(project / e["file"])} for e in sounds.heard(p, film)]}


def lip_sync(project: Path, cut: str, film: dict, small: bool) -> dict:
    """The cast designs and every speaker's mouth shapes, for stories whose script has characters. Empty otherwise."""
    from . import cast

    script = read(story.path(project, "script", cut)) or {}
    if not script.get("cast"):
        return {}
    speaker = {x["id"]: x.get("speaker") for sec in script.get("sections", []) for x in sec.get("lines", [])}
    lines = [{**x, "speaker": speaker.get(x["id"])} for x in film["lines"] if speaker.get(x["id"])]
    sound = project / film["sound"] if film.get("sound") and not small else None
    urdu = story.load(project).get("language") == "Urdu"
    return {"cast": cast.designs(script["cast"]), "mouths": cast.mouths(lines, film.get("words") or [], sound, urdu)}


def opening_end(scenes: list[dict], about: float = 30.0) -> float:
    """Where the opening ends: at the start of the first scene that starts after about 30 seconds, so no scene is split."""
    later = [s["start"] for s in scenes if s.get("start", 0) >= about - 2]
    return min(later) if later else about


SILENT = {"voice": None, "bed": None, "effects": []}


def frames(project: Path, cut: str, film: dict, notes: list[dict], out: Path) -> None:
    """note-<n>.jpg: the moment of each note as he saw it, with a ring around the spot."""
    from PIL import Image, ImageDraw

    formats = story.cuts(story.load(project))[cut]["formats"]
    todo = []
    with tempfile.TemporaryDirectory(prefix="studio-frames-") as tmp:
        public = Path(tmp) / "public"
        public.mkdir()
        ready = {f: render.stage_media({**props_of(project, cut, film, f, small=True), **SILENT}, public) for f in {n["shape"] if n.get("shape") in formats else formats[0] for n in notes}}
        for i, n in enumerate(notes):
            shape = n["shape"] if n.get("shape") in formats else formats[0]
            todo.append({"composition": "Story", "props": ready[shape], "frame": round(n["at"] * stills.FPS), "out": str(out / f"note-{i + 1}.jpg"), "scale": 0.5})
        stills.shoot(todo, public, Path(tmp), (0.03, 0.15))
    for i, n in enumerate(notes):
        if not n.get("spot"):
            continue
        with Image.open(out / f"note-{i + 1}.jpg") as im:
            im = im.convert("RGB")
            x, y, r = n["spot"][0] * im.width, n["spot"][1] * im.height, 46
            d = ImageDraw.Draw(im)
            d.ellipse((x - r, y - r, x + r, y + r), outline=(0, 0, 0), width=11)
            d.ellipse((x - r + 3, y - r + 3, x + r - 3, y + r - 3), outline=(255, 40, 40), width=5)
            im.save(out / f"note-{i + 1}.jpg", quality=90)


# ---- a second pair of eyes

LOOK = """You check the pictures of an explainer video before it is shown. Each sheet shows scenes as they stand just before they end, with their number above. Open every sheet with Read and look at each scene closely.

Report only real problems somebody would see while watching: text that overlaps or is cut off, text too small or too faint to read on a phone, something outside the frame, an empty or broken picture, a number or word that contradicts what is spoken, the same picture twice in a row. Do not report taste, and do not report an outlined box that says "Picture:" or "Clip:", which is a place he still has to fill. The designer can change the words, numbers, colours, parts and times of a scene, or use another kind of graphic.

Return JSON only: {"problems": [{"scene": int, "note": str}]}   "note" is an instruction to the designer: what to change, in one sentence. An empty list is a good answer."""


def look_over(project: Path, cut: str, ask: dict) -> None:
    """One frame of every scene goes to the AI. What it finds becomes notes he can send or throw away."""
    from PIL import Image, ImageDraw

    p, film = story.load(project), needed(project, cut)
    fmt = story.cuts(p)[cut]["formats"]
    with tempfile.TemporaryDirectory(prefix="studio-look-") as tmp:
        found = []
        for shape in fmt:
            pictures = scene_frames(project, cut, film, shape, Path(tmp) / "one")
            wide, high, per = (640, 360, 9) if shape == "16:9" else (400, 712, 8)
            across = 3 if shape == "16:9" else 4
            sheets = Path(tmp) / "sheets"
            sheets.mkdir(exist_ok=True)
            for n in range(0, len(pictures), per):
                some = pictures[n:n + per]
                rows = -(-len(some) // across)
                sheet = Image.new("RGB", (across * (wide + 12), rows * (high + 40)), "white")
                for i, f in enumerate(some):
                    x, y = i % across * (wide + 12) + 6, i // across * (high + 40)
                    ImageDraw.Draw(sheet).text((x + 4, y + 8), f"Scene {n + i + 1}", fill="black", font_size=22)
                    with Image.open(f) as im:
                        sheet.paste(im.resize((wide, high)), (x, y + 36))
                sheet.save(sheets / f"{shape.replace(':', 'x')}-{n // per + 1:02}.jpg", quality=88)
        said = "\n".join(f"{i + 1}. {s['text']}" for i, s in enumerate(film["scenes"]))
        res = llm.ask_json(LOOK, f"Sheets in this folder: {', '.join(sorted(f.name for f in sheets.iterdir()))}\n\nSPOKEN, by scene number:\n{said}", folder=sheets, on=story.working(0.5, 0.95), effort="medium")
        for x in story.listed(res.get("problems"), "note"):
            if isinstance(x.get("scene"), int) and 0 < x["scene"] <= len(film["scenes"]):
                s = film["scenes"][x["scene"] - 1]
                found.append({"id": story.new_id("n"), "at": late(s), "scene": s["id"], "track": s["track"], "text": str(x["note"])[:500], "state": "open", "by": "ai", "shape": fmt[0]})
    film = needed(project, cut)  # he may have worked on while it was looking
    film["notes"] = [n for n in film["notes"] if not (n.get("by") == "ai" and n["state"] == "open")] + found
    film["looked"] = {"version": film["version"], "found": len(found), "by": llm.name()}
    write(file(project, cut), film)
    result(file(project, cut))


def late(s: dict) -> float:
    return round(max(s["start"], s["end"] - 0.5 if s["end"] - s["start"] > 1.6 else s["start"] + (s["end"] - s["start"]) * 0.7), 2)


def scene_frames(project: Path, cut: str, film: dict, shape: str, out: Path) -> list[Path]:
    names = [out / f"{shape.replace(':', 'x')}-{s['id']}.jpg" for s in film["scenes"]]
    with tempfile.TemporaryDirectory(prefix="studio-frames-") as tmp:
        public = Path(tmp) / "public"
        public.mkdir()
        props = render.stage_media({**props_of(project, cut, film, shape, small=True), **SILENT}, public)
        stills.shoot([{"composition": "Story", "props": props, "frame": round(late(s) * stills.FPS), "out": str(f), "scale": 0.34 if shape == "16:9" else 0.38} for s, f in zip(film["scenes"], names)], public, Path(tmp), (0.02, 0.5))
    return names


# ---- flashing

SMALL = (64, 36)


def check(project: Path, cut: str, ask: dict) -> None:
    """Draws the whole video small, frame by frame, and measures it for flashes. The export is measured again."""
    p, film = story.load(project), needed(project, cut)
    formats = story.cuts(p)[cut]["formats"]
    found = []
    for i, shape in enumerate(formats):
        a, b = i / len(formats), (i + 1) / len(formats)
        with tempfile.TemporaryDirectory(prefix="studio-check-") as tmp:
            public, out = Path(tmp) / "public", Path(tmp) / "small.mp4"
            public.mkdir()
            props = Path(tmp) / "props.json"
            props.write_text(json.dumps(render.stage_media({**props_of(project, cut, film, shape, small=True), **SILENT}, public)), encoding="utf-8")
            job = {"composition": "Story", "props": str(props), "public": str(public), "out": str(out), "scale": 0.2, "span": [a, a + (b - a) * 0.95]}
            if subprocess.run([os.environ.get("STUDIO_NODE") or "node", str(render.APP / "render.mjs"), json.dumps(job)], cwd=render.APP, check=False).returncode:
                raise SystemExit("The video could not be drawn. The lines above say why.")
            step(a + (b - a) * 0.96, "Looking for flashes")
            found += [{"shape": shape, "start": x, "end": y} for x, y in flashes(out)]
    film = needed(project, cut)
    film["check"] = {"at": story.now(), "flashes": found, "formats": formats}
    write(file(project, cut), film)
    result(file(project, cut))


def flashes(video: Path) -> list[tuple[float, float]]:
    """Stretches with more than three flashes in a second over a quarter of the picture, after the usual broadcast and web
    rule: a flash is a pair of opposite changes of at least a tenth of full brightness, with the darker side below 0.8, or the
    same with strong red. It is a measurement, not a medical certificate."""
    import numpy as np

    w, h = SMALL
    r = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(video), "-vf", f"fps=30,scale={w}:{h}:flags=area,format=rgb24", "-f", "rawvideo", "-"], capture_output=True)
    frames = np.frombuffer(r.stdout, np.uint8)
    frames = frames[: len(frames) // (w * h * 3) * w * h * 3].reshape(-1, w * h, 3)
    if not len(frames):
        raise SystemExit("The drawn video could not be read.")
    c = frames.astype(np.float32) / 255
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    light = lin @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    red = np.maximum(0, lin[..., 0] - lin[..., 1] - lin[..., 2]) * 320
    strong = lin[..., 0] / np.maximum(1e-4, lin.sum(-1)) >= 0.8
    return merged(turns(light, 0.1, light, 0.8), len(frames)) + merged(turns(red, 20, np.where(strong, 0, 1), 0.5), len(frames))


def turns(v, least: float, gate, below: float):
    """For every frame, the share of the picture that turned brighter there, and the share that turned darker."""
    import numpy as np

    up, down = np.zeros(len(v)), np.zeros(len(v))
    low, high, lowgate = v[0].copy(), v[0].copy(), gate[0].copy()
    way = np.zeros(v.shape[1], np.int8)  # which way each cell went last
    for i in range(1, len(v)):
        x = v[i]
        lowgate = np.where(x < low, gate[i], np.minimum(lowgate, gate[i]) if least > 1 else lowgate)
        low, high = np.minimum(low, x), np.maximum(high, x)
        rose = (x - low >= least) & ((low if least < 1 else lowgate) < below) & (way != 1)
        fell = (high - x >= least) & ((x if least < 1 else np.minimum(lowgate, gate[i])) < below) & (way != -1)
        up[i], down[i] = rose.mean(), fell.mean()
        way = np.where(rose, 1, np.where(fell, -1, way)).astype(np.int8)
        # From a turn on, only what comes after it counts. While it goes on the same way the far end moves along.
        low = np.where(rose | fell, x, np.where(way == -1, np.minimum(low, x), low))
        high = np.where(rose | fell, x, np.where(way == 1, np.maximum(high, x), high))
        lowgate = np.where(rose | fell, gate[i], lowgate)
    return up, down


def merged(both, count: int, fps: int = 30) -> list[tuple[float, float]]:
    """Turns of a quarter of the picture within three frames, one way and then the other. Seven within a second are more than three flashes."""
    import numpy as np

    up, down = (np.convolve(x, np.ones(3), "same") >= 0.25 for x in both)
    events, way = [], 0
    for i in range(count):
        now = 1 if up[i] else -1 if down[i] else 0
        if up[i] and down[i]:
            now = -way or 1
        if now and now != way:
            events.append(i)
            way = now
    out: list[list[float]] = []
    for a, b in zip(events, events[6:]):
        if b - a <= fps:
            if out and a / fps <= out[-1][1]:
                out[-1][1] = b / fps
            else:
                out.append([a / fps, b / fps])
    return [(round(a, 2), round(b, 2)) for a, b in out]


STEPS = {"film": make, "voice": voice, "revise": revise, "look": look_over, "flash": check} | sounds.STEPS
