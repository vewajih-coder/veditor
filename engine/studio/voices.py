"""Your own cloned voices for Qwen3-TTS, kept as profiles in explainer-studio/voices/<name>/.

  python -m studio voice-add me "C:/path/my-voice.m4a"     clean it, transcribe it, save it, say a test line
  python -m studio faceless "topic" --voice qwen3 --ref me     use it

A profile is ref.wav (24 kHz mono, loudness-matched) + ref.txt (exactly what is said in it).
"""
from __future__ import annotations

import os
import json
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
LINE = "Hi, this is my own voice, made on my own computer. Every line of the script will sound like this."


def speech(recording: str, out: Path) -> "np.ndarray":
    """Any recording as mono 24 kHz, silence trimmed from both ends, at an even loudness."""
    import numpy as np
    import soundfile as sf

    trim = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"
    done = subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", recording, "-vn", "-ac", "1", "-ar", str(RATE), "-af", f"{trim},loudnorm=I=-18:TP=-2",
                           "-ar", str(RATE), str(out)], capture_output=True, text=True, encoding="utf-8", errors="replace")
    if done.returncode:
        raise SystemExit(f"{Path(recording).name} has no sound that can be read.")
    x, _ = sf.read(out, dtype="float32")
    if len(x) < 0.5 * RATE or float(np.abs(x).max()) < 0.01:
        raise SystemExit("No speech was heard in a recording. Check the microphone and record it again.")
    return x


def best_part(words: list[dict]) -> int:
    """How many words of a long recording to keep: up to the longest pause that ends 8 to 20 seconds of speech."""
    ends = [i for i, w in enumerate(words) if 8 <= w["end"] <= BEST]
    if not ends or words[-1]["end"] <= BEST:
        return len([w for w in words if w["end"] <= BEST]) or len(words)
    gap = lambda i: words[i + 1]["start"] - words[i]["end"] if i + 1 < len(words) else 9.0  # noqa: E731
    return max(ends, key=lambda i: (round(gap(i), 1), words[i]["end"])) + 1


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
            parts.append((x, (p.get("text") or "").strip()))
        if len(parts) == 1 and not parts[0][1]:
            from . import transcribe

            step(0.1, "Writing down what you say")
            words = [w for w in transcribe.transcribe(str(d / "recordings" / "1.wav"), "large-v3") if w["word"]]
            if not words:
                raise SystemExit("No speech was heard in this recording.")
            words = words[: best_part(words)]
            x = parts[0][0][: int((words[-1]["end"] + 0.15) * RATE)]
            parts = [(x, " ".join(w["word"] for w in words))]
            models.free_gpu()
        # Phrases in the order he read them, until there is enough. Every recording is kept for better engines later.
        used, seconds = [], 0.0
        for x, text in parts:
            if used and seconds + len(x) / RATE > BEST:
                continue
            used.append((x, text))
            seconds += len(x) / RATE
        if seconds < 3:
            raise SystemExit(f"Only {seconds:.1f} seconds of speech were found. Record at least 10 seconds.")
        quiet = np.zeros(int(0.35 * RATE), np.float32)
        sf.write(d / "ref.wav", np.concatenate([y for x, _ in used for y in (x, quiet)]), RATE)
        text = " ".join(t for _, t in used)
        (d / "ref.txt").write_text(text, encoding="utf-8")
        step(0.35, "Loading the voice engine")
        engine = tts.load("qwen3", ref=str(d / "ref.wav"), ref_text=text)
        step(0.8, "Saying a first line in your voice")
        tts.narrate(engine, [LINE], d / "test.wav")
        (d / "profile.json").write_text(json.dumps({"id": req["id"], "name": req["name"], "language": "English", "engine": "qwen3",
                                                    "seconds": round(seconds, 1), "made": int(time.time() * 1000)}, ensure_ascii=False, indent=1), encoding="utf-8")
        d.rename(final)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    result(final / "test.wav")


def engine_for(voice: str):
    """The engine behind a voice id in a project: one of his clones, or a built-in Kokoro voice."""
    from . import optional, sample, tts

    if voice.startswith("cpu-"):
        return tts.load("kokoro-cpu", voice=voice[4:])
    if (VOICES / voice / "ref.wav").is_file():
        ref, text = resolve(voice, None)
        return tts.load("qwen3", ref=ref, ref_text=text)
    if voice.startswith("my-"):
        raise SystemExit("The voice this project uses was deleted. Choose another one in the Brief.")
    if optional.python("kokoro-cpu") and optional.no_card():
        return tts.load("kokoro-cpu", voice=voice)
    return sample.kokoro(voice)


def say(name: str, line: str) -> Path:
    from . import tts

    ref, text = resolve(name, None)
    out = VOICES / name / "test.wav"
    tts.narrate(tts.load("qwen3", ref=ref, ref_text=text), [line], out)
    print(f"  Test line: {out}")
    return out
