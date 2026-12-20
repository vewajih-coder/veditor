"""Kokoro on the processor. Runs inside its own Python environment (see optional.py), never in the main one.
One JSON request per line on stdin: {"text", "voice", "speed", "out"}. One JSON answer per line on stdout."""
import json
import os
import sys

answers = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)  # what the packages print must not end up between the answers


def main():
    import numpy as np
    import soundfile as sf
    from kokoro import KPipeline

    pipes = {}
    for line in sys.stdin:
        try:
            r = json.loads(line)
            lang = r["voice"][0]  # a = American, b = British
            if lang not in pipes:
                pipes[lang] = KPipeline(lang_code=lang, repo_id="hexgrad/Kokoro-82M", device="cpu")
            parts = [np.asarray(audio, dtype=np.float32) for _, _, audio in pipes[lang](r["text"], voice=r["voice"], speed=float(r.get("speed") or 1))]
            sf.write(r["out"], np.concatenate(parts) if parts else np.zeros(1, np.float32), 24000, subtype="FLOAT")
            answer = {"ok": True}
        except Exception as e:
            answer = {"error": f"{type(e).__name__}: {e}"}
        answers.write(json.dumps(answer) + "\n")
        answers.flush()


main()
