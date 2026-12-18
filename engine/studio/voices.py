"""Your own cloned voices for Qwen3-TTS, kept as profiles in explainer-studio/voices/<name>/.

  python -m studio voice-add my-voice "C:/path/my-voice.m4a"     clean it, transcribe it, save it, say a test line
  python -m studio faceless "topic" --voice qwen3 --ref my-voice  use it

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
    """--ref may be a profile name (my-voice) or a folder; fills in the transcript from ref.txt."""
    if ref and not Path(ref).is_file():
        d = VOICES / ref if (VOICES / ref).is_dir() else Path(ref)
        if (d / "ref.wav").exists():
            return str(d / "ref.wav"), ref_text or (d / "ref.txt").read_text(encoding="utf-8").strip()
    return ref, ref_text


def say(name: str, line: str) -> Path:
    from . import tts

    ref, text = resolve(name, None)
    out = VOICES / name / "test.wav"
    tts.narrate(tts.load("qwen3", ref=ref, ref_text=text), [line], out)
    print(f"  Test line: {out}")
    return out
