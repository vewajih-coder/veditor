"""Word-level transcription with faster-whisper (local, free, runs on an NVIDIA GPU)."""
from __future__ import annotations

import json
from pathlib import Path

LAST_DEVICE: str | None = None  # "cuda" or "cpu", set by transcribe()


def proper_names(*texts: str) -> str:
    """Names Whisper should expect, from the project's name, the file's name and the brief: every word of four letters
    or more that is not a plain word everyone writes in lower case. Joined with commas, as `names` takes them."""
    import re

    seen: dict[str, str] = {}
    for t in texts:
        for w in re.findall(r"[^\W\d_][\w'-]{3,}", str(t or "")):
            seen.setdefault(w.lower(), w[0].upper() + w[1:])
    return ", ".join(seen.values())


def fix_names(words: list[dict], names: str) -> list[dict]:
    """A name Whisper heard almost right ("Hormozy" for "Hormozi") is spelled as given. Only words it wrote as a name
    (capital first letter) are changed, never a word that is the name with an ending (Lesson / Lessons)."""
    import difflib
    import re

    given = [n.strip() for n in re.split(r"[,;\n]", names or "") if len(n.strip()) >= 4 and " " not in n.strip()]
    if not given:
        return words
    for w in words:
        m = re.match(r"^(\W*)([^\W\d_][\w'-]*?)(\W*)$", w.get("word", ""))
        if not m or not m.group(2)[0].isupper():
            continue
        heard, tail = m.group(2), m.group(3)
        if re.search(r"['’]s$", heard):  # Hormozy's: the name, then 's
            heard, tail = heard[:-2], heard[-2:] + tail
        for n in given:
            a, b = heard.lower(), n.lower()
            if a == b or a.startswith(b) or b.startswith(a) or a[0] != b[0] or abs(len(a) - len(b)) > 1:
                continue
            if difflib.SequenceMatcher(None, a, b).ratio() >= 0.8:
                w["word"] = m.group(1) + n + tail
                break
    return words


def transcribe(media: str, model: str = "large-v3", language: str | None = None, *, names: str = "", on=None, heard: dict | None = None) -> list[dict]:
    """Return [{"word", "start", "end"}] in seconds for the whole file. `names` are words it should expect. `on` gets the
    second it has reached. `heard` is filled with the language, and then every word also says how sure it is ("p")."""
    from . import models, optional

    if heard is None and language in (None, "en") and optional.python("whisper-small") and optional.no_card():
        return fix_names(_small(media), names)
    from faster_whisper import WhisperModel  # imported here so other steps work without it

    global LAST_DEVICE
    if model == "large-v3":
        model = str(models.folder("whisper"))
    _add_cuda_dlls()
    for device, compute in (("cuda", "float16"), ("cpu", "int8")):
        try:
            wm = WhisperModel(model, device=device, compute_type=compute)
            segments, info = wm.transcribe(media, word_timestamps=True, language=language, vad_filter=False, hotwords=names or None)
            if info.language == "hi":  # spoken Urdu sounds like Hindi to it, and would come out in Hindi letters
                segments, info = wm.transcribe(media, word_timestamps=True, language="ur", vad_filter=False, hotwords=names or None)
            words = []
            for seg in segments:  # decoding happens here, so a missing CUDA library fails here too
                for w in seg.words or []:
                    words.append({"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3), **({"p": round(w.probability, 2)} if heard is not None else {})})
                if on:
                    on(seg.end)
            if heard is not None:
                heard["language"] = info.language
            LAST_DEVICE = device
            return fix_names(words, names)
        except Exception as e:  # no GPU or missing CUDA libraries: slower but works
            if device == "cpu":
                raise
            print(f"  Whisper on GPU failed ({type(e).__name__}: {str(e)[:120]}); using CPU")
    return []


def spans(x, sr: int, pause: float = 0.55, least: float = 0.5, under: float = 30.0) -> list[tuple[float, float]]:
    """Where somebody speaks, from pause to pause, in seconds. Speech is what comes within `under` dB of the loud parts, so a
    quiet recording is split as well as a loud one."""
    import numpy as np

    hop = sr // 100
    n = len(x) // hop
    if not n:
        return []
    loud = 10 * np.log10(np.square(x[: n * hop]).reshape(n, hop).mean(1) + 1e-12)
    on = np.flatnonzero(np.convolve(loud, np.ones(3) / 3, "same") > np.percentile(loud, 97) - under)
    out: list[list[int]] = []
    for i in on:
        if out and i - out[-1][1] <= pause * 100:
            out[-1][1] = int(i)
        else:
            out.append([int(i), int(i)])
    end = n / 100
    return [(max(0.0, a / 100 - 0.08), min(end, b / 100 + 0.14)) for a, b in out if (b - a) / 100 >= least]


def phrases(x, sr: int) -> list[dict]:
    """[{"start", "end", "text", "language", "sure"}] for every phrase, each in the language it is spoken in. A whole recording
    has only one language for Whisper, and it then translates the rest of it instead of writing it down."""
    import librosa

    from faster_whisper import WhisperModel

    from . import models

    _add_cuda_dlls()
    y = librosa.resample(x, orig_sr=sr, target_sr=16000)
    cuts = spans(x, sr)
    for device, compute in (("cuda", "float16"), ("cpu", "int8")):
        try:
            wm, out = WhisperModel(str(models.folder("whisper")), device=device, compute_type=compute), []
            for a, b in cuts:
                z = y[int(a * 16000): int(b * 16000)]
                odds = dict(wm.detect_language(z)[2])
                # Urdu and Hindi sound the same to it. He writes Urdu.
                urdu = odds.get("ur", 0) + odds.get("hi", 0)
                lang = "ur" if urdu > max(0.35, odds.get("en", 0)) else "en"
                segs = list(wm.transcribe(z, language=lang, condition_on_previous_text=False)[0])
                if segs:
                    out.append({"start": a, "end": b, "text": " ".join(s.text.strip() for s in segs), "language": lang, "sure": max(odds.get("en", 0), urdu), "p": sum(s.avg_logprob for s in segs) / len(segs)})
            return out
        except Exception:
            if device == "cpu":
                raise
    return []


def _small(media: str) -> list[dict]:
    """The optional small English model, much faster than the large one on a processor."""
    import tempfile

    from . import optional

    global LAST_DEVICE
    with tempfile.TemporaryDirectory() as t:
        out = Path(t) / "words.json"
        optional.Worker("whisper-small").ask(media=media, out=str(out))
        LAST_DEVICE = "cpu"
        return json.loads(out.read_text(encoding="utf-8"))


def _add_cuda_dlls() -> None:
    """On Windows, let CTranslate2 find the cuBLAS/cuDNN DLLs that ship with the CUDA PyTorch wheel."""
    import os
    import sys

    if sys.platform != "win32":
        return
    try:
        import torch

        lib = Path(torch.__file__).parent / "lib"
        if lib.is_dir():
            os.add_dll_directory(str(lib))
            os.environ["PATH"] = str(lib) + os.pathsep + os.environ.get("PATH", "")
    except Exception:
        pass


def sentences(words: list[dict], max_gap: float = 0.7) -> list[dict]:
    """Group words into sentences on punctuation or long pauses."""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        end = w["word"].endswith((".", "?", "!")) or (nxt and nxt["start"] - w["end"] > max_gap)
        if end or not nxt:
            out.append({"text": " ".join(x["word"] for x in cur), "start": cur[0]["start"], "end": cur[-1]["end"], "words": cur})
            cur = []
    return out


def to_srt(words: list[dict], per_line: int = 1) -> str:
    """Word-level SRT (the format Futurepedia feeds his graphics tool)."""
    def ts(t: float) -> str:
        h, r = divmod(t, 3600)
        m, s = divmod(r, 60)
        return f"{int(h):02}:{int(m):02}:{int(s):02},{int((s % 1) * 1000):03}"

    blocks = []
    for i in range(0, len(words), per_line):
        g = words[i : i + per_line]
        blocks.append(f"{len(blocks) + 1}\n{ts(g[0]['start'])} --> {ts(g[-1]['end'])}\n{' '.join(w['word'] for w in g)}\n")
    return "\n".join(blocks)


def save(words: list[dict], path: Path) -> None:
    path.write_text(json.dumps(words, indent=1))
