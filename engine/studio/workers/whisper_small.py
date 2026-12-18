"""Whisper small.en on the processor, in its own Python environment (see optional.py). Same stdin and stdout as kokoro_cpu.py.
Request: {"media", "out"}. The words are written to `out` as [{"word", "start", "end"}]."""
import json
import os
import sys

answers = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)


def main():
    from faster_whisper import WhisperModel

    model = None
    for line in sys.stdin:
        try:
            r = json.loads(line)
            model = model or WhisperModel("small.en", device="cpu", compute_type="int8")
            segments, _ = model.transcribe(r["media"], word_timestamps=True, vad_filter=False)
            words = [{"word": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3)} for s in segments for w in s.words or []]
            with open(r["out"], "w", encoding="utf-8") as f:
                json.dump(words, f)
            answer = {"ok": True}
        except Exception as e:
            answer = {"error": f"{type(e).__name__}: {e}"}
        answers.write(json.dumps(answer) + "\n")
        answers.flush()


main()
