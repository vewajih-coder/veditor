"""Words with times: the Transcribe page, and scripts or transcripts he brings.

A transcript is a folder STUDIO_TRANSCRIPTS/<id> with transcript.json ({name, media, language, how, words: [{word, start,
end, p?}]}) and the same words as .srt, .vtt and .txt. "p" is how sure Whisper was, 0 to 1.
"""
from __future__ import annotations

import difflib
import json
import os
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

from . import optional
from .head import read, write
from .progress import result, step

# 00:01:23,000   1:23   00:01:23.5   and 00:01:23:12 with frames at the end
CLOCK = r"(?:\d{1,2}:)?\d{1,2}:\d{2}(?:[.,]\d{1,3}|[:;]\d{2})?"
RANGE = re.compile(rf"^\s*[\[(]?({CLOCK})[\])]?\s*(?:-->|->|[-–—]|to)\s*[\[(]?({CLOCK})[\])]?[:\s-]*(.*)$")
STAMP = re.compile(rf"^\s*(?:[\[(]({CLOCK})[\])]|({CLOCK}))(?=\s|$|[:-])[:\s–-]*(.*)$")
SPEAKER = re.compile(r"^(speaker|sprecher|unknown)\s*\d*\s*:?$", re.I)


def seconds(clock: str, fps: float) -> float:
    frames = 0.0
    m = re.match(r"^(\d{1,2}:\d{1,2}:\d{2})[:;](\d{2})$", clock)
    if m:
        clock, frames = m[1], int(m[2]) / fps
    parts = [float(x) for x in clock.replace(",", ".").split(":")]
    return round(sum(x * 60 ** i for i, x in enumerate(reversed(parts))) + frames, 3)


def cues_of(text: str, fps: float = 30.0) -> list[dict] | None:
    """The timed pieces of a subtitle file or a text with time codes. None when it has no times, so it is a plain script."""
    rows = text.replace("\r", "").lstrip("\ufeff").split("\n")
    cues: list[dict] = []
    other = 0
    for i, row in enumerate(rows):
        row = row.strip()
        if m := RANGE.match(row):
            cues.append({"start": seconds(m[1], fps), "end": seconds(m[2], fps), "raw": [re.sub(r"^((align|position|line|size|region|vertical):\S+\s*)+$", "", m[3])]})
        elif m := STAMP.match(row):
            cues.append({"start": seconds(m[1] or m[2], fps), "end": None, "raw": [m[3]]})
        elif not row:
            continue
        elif row.isdigit() and i + 1 < len(rows) and RANGE.match(rows[i + 1].strip()):
            continue  # the number of a subtitle
        elif cues:
            if not SPEAKER.match(row):
                cues[-1]["raw"].append(row)
        elif not row.startswith(("WEBVTT", "Kind:", "Language:", "NOTE", "STYLE", "X-TIMESTAMP")):
            other += 1
    # One time in a long text is a mention ("at 10:30"), not a transcript.
    if len(cues) < 2 or other > len(cues):
        return None
    out: list[dict] = []
    for i, c in enumerate(cues):
        raw = " ".join(x for x in c["raw"] if x)
        later = next((x["start"] for x in cues[i + 1:] if x["start"] > c["start"]), None)
        said = re.sub(r"<[^>]+>|\{\\[^}]*\}", "", raw)
        end = c["end"] if c["end"] is not None and c["end"] > c["start"] else later if later is not None and c["end"] is None else c["start"] + max(0.2, len(said.split()) * 0.4)
        text = " ".join(said.split())
        # Automatic captions repeat the line before. Only what is new counts.
        if text and not (out and (text == out[-1]["text"] or out[-1]["text"].endswith(" " + text) and c["start"] < out[-1]["end"] + 0.05)):
            out.append({"start": c["start"], "end": round(end, 3), "text": text, "inside": inline(raw, c["start"], end, fps)})
    return sorted(out, key=lambda c: c["start"]) or None


def inline(raw: str, start: float, end: float, fps: float) -> list[dict] | None:
    """Words with a time of their own inside one WebVTT cue: "One <00:00:01.200>two"."""
    parts = re.split(rf"<({CLOCK})>", raw)
    if len(parts) < 3:
        return None
    times = [start, *(seconds(x, fps) for x in parts[1::2]), end]
    out = []
    for i, p in enumerate(parts[0::2]):
        out += spread(re.sub(r"<[^>]+>", "", p), times[i], max(times[i], times[i + 1]))
    return out or None


def spread(text: str, start: float, end: float) -> list[dict]:
    from .stills import spread as share

    return share(text, start, end) if text.split() else []


def listed(data) -> list[dict] | None:
    """Words from a JSON file: ours, WhisperX's, or ElevenLabs' shape."""
    if isinstance(data, dict):
        data = data.get("words") or [w for s in data.get("segments") or [] for w in s.get("words") or []]
    if isinstance(data, list) and data and isinstance(data[0], dict) and "words" in data[0]:
        data = [w for s in data for w in s["words"]]
    out = []
    for w in data if isinstance(data, list) else []:
        text = str(w.get("word") or w.get("text") or "").strip() if isinstance(w, dict) and w.get("type", "word") == "word" else ""
        if text and isinstance(w.get("start"), (int, float)) and isinstance(w.get("end"), (int, float)):
            out.append({"word": text, "start": round(w["start"], 3), "end": round(max(w["end"], w["start"]), 3)})
    return sorted(out, key=lambda w: w["start"]) or None


def understood(text: str, ext: str = "", fps: float = 30.0) -> dict:
    """What he brought: {"kind": "script"|"blocks"|"words", "cues": [...], "words": [...]}."""
    if ext == ".json" or text.lstrip()[:1] in "[{" and text.rstrip()[-1:] in "]}":
        try:
            if words := listed(json.loads(text)):
                return {"kind": "words", "words": words, "cues": []}
        except ValueError:
            pass
        if ext == ".json":
            raise SystemExit("There are no words with times in this JSON file.")
    cues = cues_of(text, fps)
    if not cues:
        return {"kind": "script"}
    single = all(len(c["text"].split()) == 1 or c["inside"] for c in cues) or sum(len(c["text"].split()) for c in cues) / len(cues) < 1.3
    words = [w for c in cues for w in (c["inside"] or spread(c["text"], c["start"], c["end"]))]
    return {"kind": "words" if single else "blocks", "cues": cues, "words": words, "frames": bool(re.search(r"\d{2}:\d{2}:\d{2}[:;]\d{2}\b", text))}


def lines_of(words: list[dict]) -> list[dict]:
    """Words as spoken lines: up to the end of a sentence, a pause, or 28 words."""
    out, line = [], []
    for i, w in enumerate(words):
        line.append(w)
        pause = words[i + 1]["start"] - w["end"] if i + 1 < len(words) else 9
        if re.search(r"[.!?۔؟][\"'”’)]?$", w["word"]) or pause > 0.7 or len(line) >= 28:
            out.append({"text": " ".join(x["word"] for x in line), "start": line[0]["start"], "end": line[-1]["end"], "words": line})
            line = []
    return out


# ---- exact times

def whisperx_python() -> Path | None:
    """The Python of the WhisperX on this PC: the one System check installed, else the one behind its command."""
    if own := optional.python("whisperx"):
        return own
    cmd = shutil.which("whisperx-transcribe.cmd") or Path.home() / ".local" / "bin" / "whisperx-transcribe.cmd"
    if not Path(cmd).is_file():
        return None
    m = re.search(r'"([^"]+python\.exe)"', Path(cmd).read_text(encoding="utf-8", errors="replace"), re.I)
    return Path(m[1]) if m and Path(m[1]).is_file() else None


def align(wav: Path, segments: list[dict], language: str) -> list[list[dict] | None]:
    """Exact times from WhisperX for the words of each segment. None for the ones it could not place, or all of them when
    it is not installed or does not know the language without a download."""
    none: list[list[dict] | None] = [None] * len(segments)
    py = whisperx_python()
    if not py or not segments:
        return none
    with tempfile.TemporaryDirectory(prefix="studio-align-") as tmp:
        ask, answer = Path(tmp) / "ask.json", Path(tmp) / "answer.json"
        ask.write_text(json.dumps({"media": str(wav), "language": language, "segments": [{k: s[k] for k in ("text", "start", "end")} for s in segments]}), encoding="utf-8")
        env = {k: v for k, v in os.environ.items() if not k.upper().startswith("PYTHON")}
        if own := optional.python("whisperx") and optional.home("whisperx"):
            env["TORCH_HOME"] = str(own / "torch")
        r = subprocess.run([str(py), str(Path(__file__).parent / "workers" / "align.py"), str(ask), str(answer)], capture_output=True, text=True, encoding="utf-8", errors="replace", env={**env, "PYTHONUTF8": "1", "PYTHONDONTWRITEBYTECODE": "1"})
        if not answer.is_file():
            print("WhisperX did not align:", r.stderr.strip()[-600:])
            return none
        got = json.loads(answer.read_text(encoding="utf-8"))
    return [placed(s, g) for s, g in zip(segments, got)]


def placed(segment: dict, got: list[dict]) -> list[dict] | None:
    mine = segment["text"].split()
    if len(got) != len(mine):
        return None
    out = [{"word": w, "start": g.get("start"), "end": g.get("end")} for w, g in zip(mine, got)]
    # A word it has no sound for, such as "2024", sits between its neighbours.
    for i, w in enumerate(out):
        if w["start"] is None:
            before = out[i - 1]["end"] if i else segment["start"]
            j = next((k for k in range(i, len(out)) if out[k]["start"] is not None), None)
            after = out[j]["start"] if j is not None else max(segment["end"], before)
            n = (j if j is not None else len(out)) - i
            w["start"], w["end"] = before, before + max(0.0, after - before) / n
        w["start"], w["end"] = round(w["start"], 3), round(max(w["end"], w["start"]), 3)
    return out if all(a["start"] <= b["start"] + 0.001 for a, b in zip(out, out[1:])) else None


def speech(media: Path, tmp: Path, span: tuple[float, float]) -> tuple[Path, float]:
    from .head import ffmpeg

    r = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(media)], capture_output=True, text=True)
    try:
        long = float(r.stdout.strip())
    except ValueError:
        raise SystemExit(f"{media.name} could not be opened as a video or sound file.") from None
    wav = tmp / "speech.wav"
    ffmpeg(["-i", str(media), "-map", "0:a:0", "-ac", "1", "-ar", "16000", str(wav)], long, span, "Reading the sound")
    return wav, long


def hear(wav: Path, long: float, language: str, names: str, span: tuple[float, float]) -> tuple[list[dict], str, bool]:
    """Whisper writes it down, WhisperX puts the words in place. Returns the words, the language, and whether the second part worked."""
    from . import models, transcribe

    heard: dict = {}
    a, b = span
    middle = a + (b - a) * 0.8
    step(a, "Loading Whisper")
    words = [w for w in transcribe.transcribe(str(wav), language=language or None, names=names, heard=heard, on=lambda t: step(a + (middle - a) * min(1, t / long), "Writing down every word")) if w["word"]]
    models.free_gpu()
    if not words:
        raise SystemExit("No speech was found in this file.")
    said = [s for s in lines_of(words) if spoken(s)]
    if not said:
        raise SystemExit("No speech was found in this file.")
    step(middle, "Placing every word exactly")
    exact = align(wav, [{"text": s["text"], "start": max(0, s["start"] - 0.2), "end": min(long, s["end"] + 0.2)} for s in said], heard["language"])
    out = []
    for s, x in zip(said, exact):
        out += [{**w, **({"start": x[i]["start"], "end": x[i]["end"]} if x else {})} for i, w in enumerate(s["words"])]
    return out, heard["language"], any(exact)


def spoken(line: dict) -> bool:
    """In a silence Whisper can repeat a line, with its words squeezed together. Nobody says nine words in a second."""
    return len(line["words"]) < 4 or line["end"] - line["start"] > 0.11 * len(line["words"])


def refine(cues: list[dict], media: Path, language: str, span=(0.05, 0.95)) -> list[dict]:
    """His own words, block by block, with a time for each word taken from the recording."""
    with tempfile.TemporaryDirectory(prefix="studio-words-") as tmp:
        wav, long = speech(media, Path(tmp), (span[0], span[0] + 0.1))
        if cues[0]["start"] > long:
            raise SystemExit("The time codes lie outside this recording. Is it the right file?")
        step(span[0] + 0.15, "Placing every word exactly")
        exact = align(wav, cues, language or guess(cues))
        if sum(1 for x in exact if x) < len(cues) * 0.6:
            heard, _, _ = hear(wav, long, language, "", (span[0] + 0.2, span[1]))
            exact = [x or matched(c, heard) for c, x in zip(cues, exact)]
    return [w for c, x in zip(cues, exact) for w in (x or spread(c["text"], c["start"], c["end"]))]


def guess(cues: list[dict]) -> str:
    return "ur" if re.search(r"[\u0600-\u06FF]", " ".join(c["text"] for c in cues[:20])) else "en"


def matched(cue: dict, heard: list[dict]) -> list[dict] | None:
    """Times for the words of one block from the nearest words Whisper heard."""
    near = [w for w in heard if w["end"] > cue["start"] - 1 and w["start"] < cue["end"] + 1]
    bare = lambda x: re.sub(r"[^\w]", "", x).lower()  # noqa: E731
    mine = cue["text"].split()
    same = [(a + k, near[b + k]) for a, b, n in difflib.SequenceMatcher(None, [bare(x) for x in mine], [bare(w["word"]) for w in near], autojunk=False).get_matching_blocks() for k in range(n)]
    if len(same) < len(mine) / 2:
        return None
    got = [{"start": None, "end": None} for _ in mine]
    for i, w in same:
        got[i] = w
    return placed(cue, got)


# ---- the Transcribe page

def clock(t: float, comma: str) -> str:
    ms = round(t * 1000)
    return f"{ms // 3600000:02}:{ms // 60000 % 60:02}:{ms // 1000 % 60:02}{comma}{ms % 1000:03}"


def files(folder: Path) -> None:
    """The same words as .srt, .vtt and .txt, beside transcript.json. Written again after he corrects a word."""
    t = read(folder / "transcript.json")
    written(folder, re.sub(r'[<>:"/\\|?*]', "", t["name"]).strip(" .")[:80] or "transcript", t["words"])


def even(line: list[dict], most: int = 7) -> list[list[dict]]:
    """A sentence in pieces of about the same length, so no word stands alone at the end."""
    n = -(-len(line) // most)
    return [line[len(line) * i // n:len(line) * (i + 1) // n] for i in range(n)]


PUNCT = re.compile(r"[.,!?;:\"“”‘’«»…()\[\]{}۔،؟]|(?<![\w])['’-]+|['’-]+(?![\w])|^[—–-]+$")


def unpunctuated(word: str) -> str:
    """The word without its punctuation, as the subtitles show it when punctuation is off. Apostrophes and hyphens inside a word stay."""
    return PUNCT.sub("", word)


def written(folder: Path, name: str, said: list[dict], punctuation: bool = True) -> list[str]:
    if not punctuation:
        said = [w2 for w2 in ({**w, "word": unpunctuated(w["word"])} for w in said) if w2["word"]]
    blocks = [b for ln in lines_of(said) for b in even(ln["words"])]
    for suffix, groups in (("", blocks), (".words", [[w] for w in said])):
        cue = lambda g, comma: f"{clock(g[0]['start'], comma)} --> {clock(g[-1]['end'], comma)}\n{' '.join(w['word'] for w in g)}\n"  # noqa: E731
        (folder / f"{name}{suffix}.srt").write_text("\n".join(f"{i + 1}\n{cue(g, ',')}" for i, g in enumerate(groups)), encoding="utf-8")
        (folder / f"{name}{suffix}.vtt").write_text("WEBVTT\n\n" + "\n".join(cue(g, ".") for g in groups), encoding="utf-8")
    (folder / f"{name}.txt").write_text("\n".join(f"[{clock(ln['start'], '.')}] {ln['text']}" for ln in lines_of(said)) + "\n", encoding="utf-8")
    return [f"{name}{x}" for x in (".srt", ".vtt", ".words.srt", ".words.vtt", ".txt")]


def transcribe_page(request: Path) -> None:
    """{"folder", "name", "media", "language": "" | "en" | "ur", "names"}"""
    ask = json.loads(request.read_text(encoding="utf-8"))
    folder, media = Path(ask["folder"]), Path(ask["media"])
    if not media.is_file():
        raise SystemExit("That file is not there any more.")
    with tempfile.TemporaryDirectory(prefix="studio-words-") as tmp:
        wav, long = speech(media, Path(tmp), (0.0, 0.1))
        from . import transcribe

        # Names in his file's name or the transcript's name are expected and spelled as written, besides the ones he typed.
        names = ", ".join(x for x in (ask.get("names") or "", transcribe.proper_names(ask.get("name") or "", media.stem)) if x)
        words, language, exact = hear(wav, long, ask.get("language") or "", names, (0.1, 0.98))
        words = transcribe.fix_names(words, names)
    folder.mkdir(parents=True, exist_ok=True)
    write(folder / "transcript.json", {"name": ask["name"], "media": str(media), "language": language, "exact": exact, "names": ask.get("names") or "", "long": round(long, 2), "made": int(time.time() * 1000), "words": words})
    files(folder)
    result(folder / "transcript.json")
