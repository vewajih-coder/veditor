"""A pretend microphone for scripts/test-app.mjs: the first three English phrases of the voice recorder, 4 seconds apart.
Run from the engine folder. Prints where each phrase ends, in seconds."""
import json
import sys
from pathlib import Path

import numpy as np
import soundfile as sf

sys.path.insert(0, ".")
from studio import sample  # noqa: E402

phrases = json.loads(Path("../shared/voice-phrases.json").read_text(encoding="utf-8"))["languages"][0]["phrases"][:3]
voice = sample.kokoro("bm_george")
parts, ends, t = [np.zeros(int(0.6 * voice.sr), np.float32)], [], 0.6
for p in phrases:
    x = voice.say(p["text"])
    t += len(x) / voice.sr
    ends.append(round(t, 2))
    parts += [x, np.zeros(4 * voice.sr, np.float32)]
    t += 4
sf.write(sys.argv[1], np.concatenate(parts), voice.sr, subtype="PCM_16")
print(json.dumps(ends))
