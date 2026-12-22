"""Your own cloned voices for Qwen3-TTS, kept as profiles in explainer-studio/voices/<name>/.

  python -m studio voice-add me "C:/path/my-voice.m4a"     clean it, transcribe it, save it, say a test line
  python -m studio faceless "topic" --voice qwen3 --ref me     use it

A profile is ref.wav (24 kHz mono, loudness-matched) + ref.txt (exactly what is said in it).
"""
from __future__ import annotations

import os
import json
import re
import subprocess
from pathlib import Path

APP = Path(__file__).resolve().parents[1]
VOICES = Path(os.environ.get("STUDIO_VOICES") or APP / "voices")


def add(name: str, recording: str, text: str | None = None, test_line: str | None = None) -> Path:
    d = VOICES / name
    d.mkdir(parents=True, exist_ok=True)
    ref = d / "ref.wav"
    # Any format in (wav, mp3, m4a, phone video...): trim silence at both ends, mono 24 kHz, -18 LUFS.
    trim = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", recording, "-vn", "-ac", "1", "-ar", "24000",
                    "-af", f"{trim},loudnorm=I=-18:TP=-2", str(ref)], check=True)
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(ref)],
                               capture_output=True, text=True).stdout.strip() or 0)
    if dur < 3:
        raise SystemExit(f"Only {dur:.1f} s of speech found. Record 10-20 s.")
    if dur > 30:
        print(f"  {dur:.0f} s is long; keeping the first 20 s (cloning works best on 10-20 s).")
        short = d / "ref.cut.wav"
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(ref), "-t", "20", str(short)], check=True)
        short.replace(ref)
    if not text:
        from . import transcribe

        text = " ".join(w["word"] for w in transcribe.transcribe(str(ref), "large-v3"))
        print(f"  Heard: {text}\n  If any word is wrong, fix voices/{name}/ref.txt (the clone copies it word for word).")
    (d / "ref.txt").write_text(text.strip(), encoding="utf-8")
    (d / "profile.json").write_text(json.dumps({"name": name, "source": str(Path(recording).resolve()), "seconds": round(min(dur, 20), 1)}, indent=1))
    say(name, test_line or "Hi, this is my cloned voice, made on my own laptop. Every line of the script gets exact timings.")
    return d


def resolve(ref: str | None, ref_text: str | None) -> tuple[str | None, str | None]:
    """--ref may be a profile name (me) or a folder; fills in the transcript from ref.txt."""
    if ref and not Path(ref).is_file():
        d = VOICES / ref if (VOICES / ref).is_dir() else Path(ref)
        if (d / "ref.wav").exists():
            return str(d / "ref.wav"), ref_text or (d / "ref.txt").read_text(encoding="utf-8").strip()
    return ref, ref_text


# ---- the app's Clone my voice window

RATE, BEST = 24000, 20.0  # Qwen3-TTS copies a voice best from 10 to 20 s of speech
URDU = 12.0  # seconds of Urdu to copy from. OmniVoice asks for 3 to 10, and gets worse above 20
ENGLISH = 5.0  # seconds of English that are enough to copy from alone
LINE = "Hi, this is my own voice, made on my own computer. Every line of the script will sound like this."


def speech(recording: str, out: Path) -> "np.ndarray":
    """Any recording as mono 24 kHz, silence trimmed from both ends, at an even loudness."""
    import numpy as np
    import soundfile as sf

    # A quiet recording is made loud first. Otherwise its words are taken for silence and cut off.
    heard = subprocess.run(["ffmpeg", "-hide_banner", "-i", recording, "-vn", "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True, encoding="utf-8", errors="replace").stderr
    peak = float((re.findall(r"max_volume: (-?[\d.]+) dB", heard) or ["0"])[0])
    trim = f"volume={min(40.0, max(0.0, -3 - peak)):.1f}dB,silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
    done = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", recording, "-vn", "-ac", "1", "-ar", str(RATE), "-af", f"{trim},loudnorm=I=-18:TP=-2",
                           "-ar", str(RATE), str(out)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    if done.returncode:
        raise SystemExit(f"{Path(recording).name} has no sound that can be read.")
    x, _ = sf.read(out, dtype="float32")
    if len(x) < 0.5 * RATE or float(np.abs(x).max()) < 0.01:
        raise SystemExit("No speech was heard in a recording. Check the microphone and record it again.")
    return x


def best_phrases(heard: list[dict]) -> tuple[list[dict], bool]:
    """Which phrases of a recording to copy from, in the order they were said, and whether their words are known well enough to be
    used too. English that was clearly heard comes first; without enough of it, the sound of everything is used and no words."""
    clear = [p for p in heard if p["language"] == "en" and p["sure"] >= 0.5 and p["p"] > -0.6 and len(p["text"].split()) > 1]
    known = sum(p["end"] - p["start"] for p in clear) >= ENGLISH
    pick, seconds = [], 0.0
    for p in sorted(clear if known else heard, key=lambda p: -p["p"]):
        if seconds + p["end"] - p["start"] <= BEST or not pick:
            pick.append(p)
            seconds += p["end"] - p["start"]
    return sorted(pick, key=lambda p: p["start"]), known


def urdu_reference(d: Path, said: list[tuple["np.ndarray", str]]) -> None:
    """Keeps up to URDU seconds of what he said in Urdu, with its words, for the engine that speaks Urdu."""
    import numpy as np
    import soundfile as sf

    used, seconds = [], 0.0
    for x, text in said:
        if text and (not used or seconds + len(x) / RATE <= URDU):
            used.append((x, text))
            seconds += len(x) / RATE
    if seconds < 3:
        return
    quiet = np.zeros(int(0.35 * RATE), np.float32)
    sf.write(d / "ref-ur.wav", np.concatenate([y for x, _ in used for y in (x, quiet)]), RATE)
    (d / "ref-ur.txt").write_text(" ".join(t for _, t in used), encoding="utf-8")


def clone(request: Path) -> None:
    """One voice from the phrases he read, or from a recording he already had. Written beside its final place first, so a
    stopped task never leaves half a voice in the list."""
    import shutil
    import time

    import numpy as np
    import soundfile as sf

    from . import models, tts
    from .progress import result, step

    req = json.loads(request.read_text(encoding="utf-8"))
    final = VOICES / req["id"]
    if final.exists():
        raise SystemExit("There is already a voice with that name.")
    d = VOICES / f".making-{req['id']}"
    shutil.rmtree(d, ignore_errors=True)
    (d / "recordings").mkdir(parents=True)
    try:
        step(0.03, "Cleaning the recording")
        parts = []
        for i, p in enumerate(req["parts"]):
            x = speech(p["file"], d / "recordings" / f"{i + 1}.wav")
            parts.append((x, (p.get("text") or "").strip(), p.get("language") or "English"))
        # The engine copies a voice best from English, because there it also knows the words. With enough of it, only that is used.
        # From Urdu it takes the sound of the voice alone. Every recording stays with the voice, for an engine that speaks Urdu later.
        english = [x for x in parts if x[2] == "English"]
        known = sum(len(x[0]) for x in english) / RATE >= ENGLISH or len(english) == len(parts)
        urdu = [x[:2] for x in parts if x[2] == "Urdu"]
        parts = [x[:2] for x in (english if known else parts)]
        heard = []
        if known and len(parts) == 1 and not parts[0][1]:
            from . import transcribe

            step(0.1, "Writing down what you say")
            x = parts[0][0]
            heard = transcribe.phrases(x, RATE)
            models.free_gpu()
            if not heard:
                raise SystemExit("No speech was heard in this recording.")
            urdu = [(x[int(p["start"] * RATE): int(p["end"] * RATE)], p["text"]) for p in sorted(heard, key=lambda p: -p["p"]) if p["language"] == "ur" and p["p"] > -0.6]
            parts, known = best_phrases(heard)
            parts = [(x[int(p["start"] * RATE): int(p["end"] * RATE)], p["text"]) for p in parts]
        # Phrases in the order he read them, until there is enough. Every recording is kept for better engines later.
        used, seconds = [], 0.0
        for x, text in parts:
            if used and seconds + len(x) / RATE > BEST:
                continue
            x = x[: int(BEST * RATE)]
            used.append((x, text))
            seconds += len(x) / RATE
        if seconds < 3:
            raise SystemExit(f"Only {seconds:.1f} seconds of speech were found. Record at least 10 seconds.")
        quiet = np.zeros(int(0.35 * RATE), np.float32)
        sf.write(d / "ref.wav", np.concatenate([y for x, _ in used for y in (x, quiet)]), RATE)
        text = " ".join(t for _, t in used) if known else ""
        (d / "ref.txt").write_text(text, encoding="utf-8")
        urdu_reference(d, urdu)
        step(0.35, "Loading the voice engine")
        engine = tts.load("qwen3", ref=str(d / "ref.wav"), ref_text=text)
        step(0.8, "Saying a first line in your voice")
        tts.narrate(engine, [LINE], d / "test.wav")
        (d / "profile.json").write_text(json.dumps({"id": req["id"], "name": req["name"], "language": "English", "read": sorted({"Urdu" if h["language"] == "ur" else "English" for h in heard} or {p.get("language") or "English" for p in req["parts"]}), "engine": "qwen3",
                                                    "seconds": round(seconds, 1), "made": int(time.time() * 1000)}, ensure_ascii=False, indent=1), encoding="utf-8")
        d.rename(final)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    result(final / "test.wav")


class Resampled:
    """An engine whose sound is brought to the rate the other voices of a video use, so lines of different voices join."""

    sr = RATE

    def __init__(self, engine):
        self.engine = engine

    def say(self, text: str, way: dict | None = None):
        from math import gcd

        from scipy.signal import resample_poly

        x = self.engine.say(text, way) if way else self.engine.say(text)
        g = gcd(RATE, self.engine.sr)
        return x if self.engine.sr == RATE else resample_poly(x, RATE // g, self.engine.sr // g).astype("float32")


class Own:
    """One cloned voice in both its languages: Qwen3-TTS reads English, and OmniVoice reads the lines in Urdu script. Only one of
    them is on the graphics card at a time, because both do not fit."""

    sr = RATE

    def __init__(self, voice: str):
        self.voice, self.on, self.engine, self.usual = voice, None, None, ("", "")

    def say(self, text: str, way: dict | None = None):
        from . import models, stills, tts

        want = "omnivoice" if stills.URDU.search(text) else "qwen3"
        if want != self.on:
            self.engine = self.on = None
            models.free_gpu()
            self.usual = reference(self.voice, want == "omnivoice")
            self.engine = tts.load(want, ref=self.usual[0], ref_text=self.usual[1])
            self.on = want
        self.engine.ref, self.engine.ref_text = way and way_reference(self.voice, way["id"], want == "omnivoice") or self.usual
        x = self.engine.say(text, way) if way else self.engine.say(text)
        if self.engine.sr != RATE:
            raise SystemExit("The voice engine answered in another quality than expected.")
        return x


def way_reference(voice: str, way: str, urdu: bool) -> tuple[str, str] | None:
    """The recording he made of this way of speaking, if there is one in this language."""
    f = VOICES / voice / "ways" / f"{way}{'-ur' if urdu else ''}.wav"
    return (str(f), f.with_suffix(".txt").read_text(encoding="utf-8").strip()) if f.is_file() and f.with_suffix(".txt").is_file() else None


def record_way(request: Path) -> None:
    """Keeps a recording of one way of speaking with a cloned voice: {voice, way, file, text, language}."""
    import numpy as np
    import soundfile as sf

    from . import models, transcribe
    from .progress import result, step

    req = json.loads(request.read_text(encoding="utf-8"))
    d = VOICES / req["voice"]
    if not (d / "ref.wav").is_file() or not re.fullmatch(r"[a-z][a-z0-9-]{0,59}", req["way"]):
        raise SystemExit("The voice was not found.")
    urdu = req.get("language") == "Urdu"
    (d / "ways").mkdir(exist_ok=True)
    out = d / "ways" / f"{req['way']}{'-ur' if urdu else ''}.wav"
    part = out.with_name(f".{out.name}")
    try:
        step(0.1, "Cleaning the recording")
        x, text, most = speech(req["file"], part), (req.get("text") or "").strip(), URDU if urdu else BEST
        if not text or len(x) > (most + 1) * RATE:
            step(0.4, "Writing down what you say")
            heard = [p for p in transcribe.phrases(x, RATE) if p["language"] == ("ur" if urdu else "en")]
            models.free_gpu()
            used, seconds = [], 0.0
            for p in heard:
                if not used or seconds + p["end"] - p["start"] <= most:
                    used.append(p)
                    seconds += p["end"] - p["start"]
            if not used:
                raise SystemExit(f"No {'Urdu' if urdu else 'English'} was heard in this recording.")
            quiet = np.zeros(int(0.35 * RATE), np.float32)
            x, text = np.concatenate([y for p in used for y in (x[int(p["start"] * RATE): int(p["end"] * RATE)], quiet)]), " ".join(p["text"] for p in used)
        if len(x) < 3 * RATE:
            raise SystemExit("That was too short. Read all of it, at least 3 seconds.")
        sf.write(part, x, RATE, format="WAV")
        out.with_suffix(".txt").write_text(text, encoding="utf-8")
        part.replace(out)
    finally:
        part.unlink(missing_ok=True)
    result(out)


def hear_way(voice: str, way: str, out: Path, urdu: bool = False) -> None:
    """One line in a voice and a way of speaking, as it sounds in a video."""
    import numpy as np
    import soundfile as sf

    from . import film, ways
    from .progress import result, step

    w = ways.clean(json.loads(way))
    step(0.05, "Loading the voice engine")
    engine = engine_for(voice)
    step(0.5, "Saying it")
    x = []
    for line in HEAR["Urdu" if urdu else "English"]:
        y = film.tight(np.asarray(engine.say(line, w) if w else engine.say(line), dtype=np.float32), engine.sr)
        x += [film.bent(y, engine.sr, 1 if not w or ways.paced(voice, line) else w["speed"], w["pitch"] if w else 0), np.zeros(int((w or {"gap": 0.35})["gap"] * engine.sr), np.float32)]
    out.parent.mkdir(parents=True, exist_ok=True)
    part = out.with_name(f".{out.name}")
    sf.write(part, np.concatenate(x[:-1]), engine.sr, format="WAV")
    part.replace(out)
    result(out)


HEAR = {"English": ["This is how I sound in this way of speaking.", "Every line of your video can be read like this."], "Urdu": ["اس انداز میں میری آواز ایسی لگتی ہے۔", "آپ کی video کی ہر لائن اسی طرح پڑھی جا سکتی ہے۔"]}


def reference(voice: str, urdu: bool) -> tuple[str, str]:
    """What to copy from: what he said in Urdu for Urdu when there is enough of it, else the usual recording."""
    d = VOICES / voice
    if urdu and not (d / "ref-ur.wav").is_file() and (d / "ref.wav").is_file():
        import soundfile as sf

        # A long recording needs more memory than an 8 GB card has (9.5 GB for 20 seconds), and makes it speak slower.
        if sf.info(d / "ref.wav").duration > URDU + 1:
            from . import models, transcribe

            x, _ = sf.read(d / "ref.wav", dtype="float32")
            heard = transcribe.phrases(x, RATE)
            models.free_gpu()
            urdu_reference(d, [(x[int(p["start"] * RATE): int(p["end"] * RATE)], p["text"]) for p in sorted(heard, key=lambda p: -p["p"])])
    if urdu and (d / "ref-ur.wav").is_file() and (d / "ref-ur.txt").is_file():
        return str(d / "ref-ur.wav"), (d / "ref-ur.txt").read_text(encoding="utf-8").strip()
    return resolve(voice, None)


def engine_for(voice: str):
    """The engine behind a voice id in a project: one of his clones, or a built-in Kokoro voice."""
    from . import optional, sample, tts

    if voice.startswith("cpu-"):
        return tts.load("kokoro-cpu", voice=voice[4:])
    if voice.startswith("design:"):
        words, _, seed = voice[7:].partition("#")
        return Resampled(tts.Designed(words.strip(), int(seed or 1)))
    if (VOICES / voice / "ref.wav").is_file():
        return Own(voice)
    if voice.startswith("my-"):
        raise SystemExit("The voice this project uses was deleted. Choose another one in the Brief.")
    if optional.python("kokoro-cpu") and optional.no_card():
        return tts.load("kokoro-cpu", voice=voice)
    return sample.kokoro(voice)


FILES = {"profile.json": 100_000, "ref.txt": 100_000, "ref.wav": 200_000_000, "ref-ur.txt": 100_000, "ref-ur.wav": 200_000_000, "test.wav": 200_000_000}


WAY = re.compile(r"ways/[a-z][a-z0-9-]{0,62}\.(wav|txt)")


def export(name: str, to: Path) -> None:
    """A voice as one file: a zip with its sound, its words and its name."""
    import zipfile

    from .progress import result

    d = VOICES / name
    if not (d / "ref.wav").is_file():
        raise SystemExit("The voice was not found.")
    part = to.with_name(to.name + ".partial")
    with zipfile.ZipFile(part, "w", zipfile.ZIP_DEFLATED) as z:
        for f in FILES:
            if (d / f).is_file():
                z.write(d / f, f)
        for f in (d / "ways").glob("*.*"):
            if WAY.fullmatch(f"ways/{f.name}"):
                z.write(f, f"ways/{f.name}")
    part.replace(to)
    result(to)


def bring(file: Path) -> None:
    """Adds a voice from such a file. Only the known names are read from it, never another path."""
    import shutil
    import time
    import zipfile

    from .progress import result

    wrong = "This is not a voice saved by VEditor."
    try:
        with zipfile.ZipFile(file) as z:
            have = {i.filename: i for i in z.infolist()}
            known = FILES | {f: FILES["ref.wav" if f.endswith(".wav") else "ref.txt"] for f in have if WAY.fullmatch(f)}
            if "ref.wav" not in have or "profile.json" not in have or len(known) > 200 or any(f in have and have[f].file_size > most for f, most in known.items()):
                raise SystemExit(wrong)
            got = {f: z.read(f) for f in known if f in have}
        profile = json.loads(got["profile.json"].decode("utf-8"))
        name = str(profile["name"]).strip()[:60]
    except (OSError, ValueError, KeyError, TypeError, RuntimeError, zipfile.BadZipFile):
        raise SystemExit(wrong) from None
    if not name or got["ref.wav"][:4] != b"RIFF":
        raise SystemExit(wrong)
    base = "my-" + ("-".join(re.findall(r"[a-z0-9]+", name.lower()))[:40].strip("-") or "voice")
    id_ = next(x for x in [base, *(f"{base}-{i}" for i in range(2, 1000))] if not (VOICES / x).exists())
    d = VOICES / f".making-{id_}"
    shutil.rmtree(d, ignore_errors=True)
    d.mkdir(parents=True)
    try:
        (d / "ways").mkdir()
        for f, data in got.items():
            (d / f).write_bytes(data)
        (d / "profile.json").write_text(json.dumps({**profile, "id": id_, "name": name, "made": int(time.time() * 1000)}, ensure_ascii=False, indent=1), encoding="utf-8")
        d.rename(VOICES / id_)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    result(VOICES / id_ / "ref.wav")


def say(name: str, line: str) -> Path:
    from . import tts
    from .progress import result, step

    out = VOICES / name / "test.wav"
    step(0.05, "Loading the voice engine")
    engine = Own(name)
    step(0.5, "Saying it")
    part = out.with_name("test.partial.wav")  # a stopped task leaves the sample he had
    tts.narrate(engine, [line], part)
    part.replace(out)
    print(f"  Test line: {out}")
    result(out)
    return out
