"""Voice engines behind one interface. Each engine turns one sentence into a WAV array.
Synthesising per sentence gives exact timings for every line, which the planner uses."""
from __future__ import annotations

import re
import subprocess
import time
from pathlib import Path

import numpy as np
import soundfile as sf

from .. import models, urdu, ways


class Engine:
    sr = 24000

    def say(self, text: str, way: dict | None = None) -> np.ndarray:  # mono float32; way: see ways.py
        raise NotImplementedError


class Chatterbox(Engine):
    """Resemble AI Chatterbox (MIT). Clones from a 5-10 s reference clip. pip install chatterbox-tts"""

    def __init__(self, ref: str | None = None, exaggeration: float = 0.5):
        from chatterbox.tts import ChatterboxTTS

        self.m = ChatterboxTTS.from_pretrained(device="cuda")
        self.sr, self.ref, self.ex = self.m.sr, ref, exaggeration

    def say(self, text, way=None):
        wav = self.m.generate(text, audio_prompt_path=self.ref, exaggeration=self.ex)
        return wav.squeeze(0).cpu().numpy()


class Qwen3(Engine):
    """Qwen3-TTS (Apache 2.0). 3-second cloning; needs the reference clip's transcript. pip install qwen-tts"""

    def __init__(self, ref: str, ref_text: str, model: str | None = None, language: str = "English"):
        import torch
        from qwen_tts import Qwen3TTSModel

        if not torch.cuda.is_available():
            raise SystemExit("A cloned voice needs an NVIDIA graphics card, and it must be switched on in Settings, Rendering.")

        # 1.7B fits an 8 GB laptop GPU in bfloat16; give the 0.6B model's folder or name if memory is tight.
        self.m = Qwen3TTSModel.from_pretrained(model or str(models.folder("qwen3")), device_map="cuda:0", dtype=torch.bfloat16)
        self.ref, self.ref_text, self.lang = ref, ref_text, language

    def say(self, text, way=None):
        # Without the words of the recording only the sound of the voice is copied. That is how a recording in a language the engine
        # does not know, such as Urdu, still gives a voice that speaks English.
        wavs, sr = self.m.generate_voice_clone(text=text, language=self.lang, ref_audio=self.ref, ref_text=self.ref_text or None, x_vector_only_mode=not self.ref_text, **ways.qwen(way))
        self.sr = sr
        return np.asarray(wavs[0], dtype=np.float32)


class Kokoro(Engine):
    """Kokoro-82M (Apache 2.0). Preset voices only, very fast, runs on CPU too. pip install kokoro"""

    def __init__(self, voice: str = "am_michael", lang: str = "a"):
        d = models.folder("kokoro")
        import torch
        from kokoro import KModel, KPipeline

        repo = "hexgrad/Kokoro-82M"  # only a label here: every file comes from the folder
        m = KModel(repo_id=repo, config=str(d / "config.json"), model=str(d / "kokoro-v1_0.pth"))
        self.p = KPipeline(lang_code=lang, repo_id=repo, model=m.to("cuda" if torch.cuda.is_available() else "cpu").eval())
        self.voice = str(d / "voices" / f"{voice}.pt")

    def say(self, text, way=None):
        parts = [np.asarray(audio, dtype=np.float32) for _, _, audio in self.p(text, voice=self.voice, speed=ways.kokoro(way))]
        return np.concatenate(parts) if parts else np.zeros(1, np.float32)


class KokoroCpu(Engine):
    """The same voices on the processor, from the optional engine in its own environment."""

    def __init__(self, voice: str = "am_michael"):
        from .. import optional

        self.w, self.voice = optional.Worker("kokoro-cpu"), voice

    def say(self, text, way=None):
        import tempfile

        with tempfile.TemporaryDirectory() as t:
            out = str(Path(t) / "line.wav")
            self.w.ask(text=text, voice=self.voice, speed=ways.kokoro(way), out=out)
            return sf.read(out, dtype="float32")[0]


class OmniVoice(Engine):
    """Urdu and 600 other languages in a cloned voice, from the optional engine. Its weights are CC BY-NC: never for paid work."""

    def __init__(self, ref: str, ref_text: str, language: str = "Urdu"):
        from .. import optional
        from ..progress import missing

        if not optional.python("omnivoice"):
            missing("omnivoice")
            raise SystemExit("Urdu needs the OmniVoice model, which isn't installed on this PC.")
        self.w, self.ref, self.ref_text, self.lang, self.seed = optional.Worker("omnivoice"), ref, ref_text, language, 0

    def say(self, text, way=None):
        import tempfile

        self.seed += 1  # so a second take of the same line is another one
        with tempfile.TemporaryDirectory() as t:
            out = str(Path(t) / "line.wav")
            self.w.ask(text=urdu.spoken(text) if self.lang == "Urdu" else text, language=self.lang, ref=self.ref, ref_text=urdu.english(self.ref_text or ""), seed=self.seed + int(time.time()) % 100000, out=out, **ways.omni(way))
            x, self.sr = sf.read(out, dtype="float32")
            return x


class Designed(OmniVoice):
    """A voice made from a few words, such as "male, elderly, low pitch", for a character who is not one of his clones.
    The same seed every time, so the character keeps one voice from line to line. Also from OmniVoice: never for paid work."""

    def __init__(self, instruct: str, seed: int = 1):
        super().__init__(ref="", ref_text="", language="Urdu")
        self.instruct, self.fixed = instruct, seed

    def say(self, text, way=None):
        import tempfile

        with tempfile.TemporaryDirectory() as t:
            out = str(Path(t) / "line.wav")
            u = bool(re.search(r"[\u0600-\u06FF]", text))
            self.w.ask(text=urdu.spoken(text) if u else text, language="Urdu" if u else "English", instruct=self.instruct, seed=self.fixed, out=out, **ways.omni(way))
            x, self.sr = sf.read(out, dtype="float32")
            return x


def load(name: str, **kw) -> Engine:
    return {"omnivoice": OmniVoice, "chatterbox": Chatterbox, "qwen3": Qwen3, "kokoro": Kokoro, "kokoro-cpu": KokoroCpu}[name](**kw)


def narrate(engine: Engine, lines: list[str], out_wav: Path, gap: float = 0.28, para_gap: float = 0.6, way: dict | None = None) -> list[dict]:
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
        wav = engine.say(text, way) if way else engine.say(text)
        dur = len(wav) / engine.sr
        timings.append({"text": text, "start": round(t, 3), "end": round(t + dur, 3)})
        chunks.append(wav)
        t += dur
    sf.write(out_wav, np.concatenate(chunks), engine.sr)
    # Loudness-normalise to -16 LUFS (YouTube-friendly) with ffmpeg.
    tmp = out_wav.with_suffix(".norm.wav")
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(out_wav), "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(engine.sr), str(tmp)], check=True)
    tmp.replace(out_wav)
    return timings
