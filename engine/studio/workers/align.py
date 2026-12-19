"""Puts exact times on words that are already known. Runs in the Python of the WhisperX that is installed on this PC.

  python align.py <request.json> <answer.json>     request: {"media": wav, "language": "en", "segments": [{"text", "start", "end"}]}
"""
import json
import os
import sys

os.environ["HF_HUB_OFFLINE"] = "1"  # never downloads a model on the way


def main() -> None:
    ask = json.load(open(sys.argv[1], encoding="utf-8"))
    import torch
    import whisperx

    device = "cuda" if torch.cuda.is_available() else "cpu"
    model, meta = whisperx.load_align_model(language_code=ask["language"], device=device)
    audio = whisperx.load_audio(ask["media"])
    out = []
    for s in ask["segments"]:
        # One at a time: WhisperX splits a text into sentences of its own, and here each one has to stay whole.
        got = whisperx.align([s], model, meta, audio, device, return_char_alignments=False)
        out.append([{k: w.get(k) for k in ("word", "start", "end")} for x in got["segments"] for w in x["words"]])
    json.dump(out, open(sys.argv[2], "w", encoding="utf-8"))


main()
