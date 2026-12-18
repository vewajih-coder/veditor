"""Turn a raw recording into a tight cut: drop long pauses and bad takes.

1. Pauses: any silence between words longer than `max_pause` is shortened to `keep_pause`.
2. Bad takes: Claude reads the numbered sentences and marks restarts, flubs and repeated
   lines; the last good take of each line is kept (what an editor does by hand).
Output: segments [{in, out}] on the source, plus the transcript re-timed to the cut.
"""
from __future__ import annotations

import json

from . import llm
from .transcribe import sentences

TAKES_SYSTEM = """You are a video editor cleaning up a raw talking-head recording.
You get numbered sentences from the transcript. Mark sentences to REMOVE:
- false starts and restarts ("So the- so the model..."), where the speaker tries a line again: keep the LAST complete take
- flubbed lines the speaker abandons, and off-script remarks like "let me try that again", "cut that"
- exact or near-exact repeats of an earlier sentence
- script directions read aloud ("long-form hook", "short-form hook", "B-roll here", section names)
- the short-form-only version of a hook: a line read right after "short-form hook" that only exists for the reel
  (the long-form keeps its own long-form hook). Approved edits cut these; the reels step uses them
Do not remove content just to shorten it. Return JSON: {"remove": [sentence numbers], "notes": "one line"}."""


def bad_takes(sents: list[dict]) -> set[int]:
    listing = "\n".join(f"{i}: {s['text']}" for i, s in enumerate(sents))
    res = llm.ask_json(TAKES_SYSTEM, listing, effort="medium")
    return set(int(i) for i in res.get("remove", []))


def cut(words: list[dict], src: str, *, max_pause: float = 0.45, keep_pause: float = 0.18, pad: float = 0.06, use_llm: bool = True):
    words = [{**w, "i": i} for i, w in enumerate(words)]
    sents = sentences(words)
    drop = bad_takes(sents) if use_llm and sents else set()
    # Whisper sometimes repeats a sentence with every word squeezed into ~0 s (no VAD): that copy is a
    # phantom, never real speech. Drop it, and keep the real sentence it duplicates even if the take check
    # marked that one as the repeat.
    for i, s in enumerate(sents):
        if len(s["words"]) >= 3 and s["end"] - s["start"] < 0.04 * len(s["words"]):
            drop.add(i)
            if i and sents[i - 1]["text"].lower().strip(" .") .endswith(s["text"].lower().strip(" .")[-20:]):
                drop.discard(i - 1)
    kept_words = [w for i, s in enumerate(sents) if i not in drop for w in s["words"]]
    if not kept_words:
        raise ValueError("Nothing left after cutting; check the transcript.")

    # Build segments: break wherever words are not adjacent or the pause is too long.
    segs: list[dict] = []
    start = kept_words[0]["start"] - pad
    prev = kept_words[0]
    for w in kept_words[1:]:
        gap = w["start"] - prev["end"]
        adjacent = w["i"] == prev["i"] + 1
        if not adjacent or gap > max_pause:
            tail = min(keep_pause / 2, max(gap, 0)) if adjacent else pad
            segs.append({"src": src, "in": round(max(0, start), 3), "out": round(prev["end"] + tail, 3)})
            start = w["start"] - (min(keep_pause / 2, gap) if adjacent else pad)
        prev = w
    segs.append({"src": src, "in": round(max(0, start), 3), "out": round(prev["end"] + 0.25, 3)})

    # Re-time kept words onto the new timeline.
    retimed, offset_map, t = [], [], 0.0
    for s in segs:
        offset_map.append((s["in"], s["out"], t))
        t += s["out"] - s["in"]
    for w in kept_words:
        for a, b, o in offset_map:
            if a <= w["start"] < b:
                retimed.append({"word": w["word"], "start": round(o + w["start"] - a, 3), "end": round(o + min(w["end"], b) - a, 3)})
                break
    return segs, retimed, sorted(drop)


if __name__ == "__main__":  # quick manual check without the LLM
    import sys

    ws = json.load(open(sys.argv[1]))
    s, r, _ = cut(ws, "raw.mp4", use_llm=False)
    print(json.dumps(s[:5], indent=1), f"\n{len(s)} segments, {r[-1]['end']:.1f}s kept")
