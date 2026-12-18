"""Voice engines behind one interface. Each engine turns one sentence into a WAV array.
Synthesising per sentence gives exact timings for every line, which the planner uses."""
from __future__ import annotations

import subprocess
from pathlib import Path

import numpy as np
import soundfile as sf


class Engine:
    sr = 24000

    def say(self, text: str) -> np.ndarray:  # mono float32
        raise NotImplementedError


class Chatterbox(Engine):
    """Resemble AI Chatterbox (MIT). Clones from a 5-10 s reference clip. pip install chatterbox-tts"""

    def __init__(self, ref: str | None = None, exaggeration: float = 0.5):
        from chatterbox.tts import ChatterboxTTS

        self.m = ChatterboxTTS.from_pretrained(device="cuda")
        self.sr, self.ref, self.ex = self.m.sr, ref, exaggeration

    def say(self, text):
        wav = self.m.generate(text, audio_prompt_path=self.ref, exaggeration=self.ex)
        return wav.squeeze(0).cpu().numpy()


class Qwen3(Engine):
    """Qwen3-TTS (Apache 2.0). 3-second cloning; needs the reference clip's transcript. pip install qwen-tts"""

    def __init__(self, ref: str, ref_text: str, model: str = "Qwen/Qwen3-TTS-12Hz-1.7B-Base", language: str = "English"):
        import torch
        from qwen_tts import Qwen3TTSModel

        # 1.7B fits an 8 GB laptop GPU in bfloat16; use the 0.6B model if memory is tight.
        self.m = Qwen3TTSModel.from_pretrained(model, device_map="cuda:0", dtype=torch.bfloat16)
        self.ref, self.ref_text, self.lang = ref, ref_text, language

    def say(self, text):
        wavs, sr = self.m.generate_voice_clone(text=text, language=self.lang, ref_audio=self.ref, ref_text=self.ref_text)
        self.sr = sr
        return np.asarray(wavs[0], dtype=np.float32)


class Kokoro(Engine):
    """Kokoro-82M (Apache 2.0). Preset voices only, very fast, runs on CPU too. pip install kokoro"""

    def __init__(self, voice: str = "am_michael", lang: str = "a"):
        from kokoro import KPipeline

        self.p, self.voice = KPipeline(lang_code=lang), voice

    def say(self, text):
        parts = [np.asarray(audio, dtype=np.float32) for _, _, audio in self.p(text, voice=self.voice)]
        return np.concatenate(parts) if parts else np.zeros(1, np.float32)


def load(name: str, **kw) -> Engine:
    return {"chatterbox": Chatterbox, "qwen3": Qwen3, "kokoro": Kokoro}[name](**kw)


def narrate(engine: Engine, lines: list[str], out_wav: Path, gap: float = 0.28, para_gap: float = 0.6) -> list[dict]:
    """Speak each line, join with short pauses, return [{text, start, end}] in seconds.
    A line starting with '¶' begins a new section and gets a longer pause."""
    chunks, timings, t = [], [], 0.0
    for line in lines:
        pause = para_gap if line.startswith("¶") else gap
        text = line.lstrip("¶ ").strip()
        if not text:
            continue
        if chunks:
            chunks.append(np.zeros(int(pause * engine.sr), np.float32))
            t += pause
        wav = engine.say(text)
        dur = len(wav) / engine.sr
        timings.append({"text": text, "start": round(t, 3), "end": round(t + dur, 3)})
        chunks.append(wav)
        t += dur
    sf.write(out_wav, np.concatenate(chunks), engine.sr)
    # Loudness-normalise to -16 LUFS (YouTube-friendly) with ffmpeg.
    tmp = out_wav.with_suffix(".norm.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(out_wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", str(tmp)], check=True)
    tmp.replace(out_wav)
    return timings
