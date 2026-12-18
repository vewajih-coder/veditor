"""A pretend camera recording for the window test: a generated voice with pauses, a restart and a remark, room noise, a moving picture.
Run from engine/ with the app's Python:  python ../scripts/make-footage.py out.mp4"""
import json
import subprocess
import sys
import tempfile
import wave
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path.cwd()))
from studio import sample  # noqa: E402

LINES = [("Welcome back. Today I want to show you how a kettle knows when to stop.", 1.4),
         ("The heating element sits at the, uh, the bottom of.", 1.1),
         ("Wait, let me try that again.", 1.6),
         ("The heating element sits at the bottom of the kettle, right under the water.", 2.2),
         ("When the water boils, the steam rises and switches it off.", 1.5),
         ("And that is why it clicks.", 1.0)]

out = Path(sys.argv[1])
engine = sample.kokoro("am_michael")
parts, rate, where, at = [np.zeros(int(0.8 * engine.sr))], engine.sr, [], 0.8
with tempfile.TemporaryDirectory() as tmp:
    for line, pause in LINES:
        x = np.asarray(engine.say(line), dtype=float)
        loud = np.flatnonzero(abs(x) > 0.01)
        x = x[loud[0] : loud[-1]]
        # Every 10 ms in which the voice itself can be heard. Cutting may remove none of it.
        n = rate // 100
        heard = [20 * np.log10(np.sqrt(np.mean(x[k : k + n] ** 2)) + 1e-9) > -42 for k in range(0, len(x) - n, n)]
        where += [round(at + k / 100, 2) for k, h in enumerate(heard) if h]
        at += len(x) / rate + pause
        parts += [x, np.zeros(int(pause * rate))]
    sound = np.concatenate(parts) + np.random.default_rng(3).normal(0, 0.0015, sum(map(len, parts)))
    wav = Path(tmp) / "all.wav"
    with wave.open(str(wav), "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(rate)
        w.writeframes((np.clip(sound, -1, 1) * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=1920x1080:r=30", "-i", str(wav), "-shortest", "-c:v", "libx264", "-preset", "veryfast",
                    "-pix_fmt", "yuv420p", "-c:a", "aac", str(out)], check=True)
print(json.dumps(where))
