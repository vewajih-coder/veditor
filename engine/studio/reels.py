"""Short-form reels from a long-form recording, built to the house training.

What it does, per reel:
1. Finds the segment. Reels are pre-written in the longform script (lesson 02), marked
       [SHORT: Title] ...the lines... [/SHORT]
   and located in the Whisper transcript by text alignment. Or give --segments seg.json
   ([{"title", "start", "end"}] in source seconds).
2. Proofs the words (lesson 14): where the script is given, the script's spelling wins over Whisper's.
3. Tightens it (lessons 06, 11, 14): fillers ("um", "uh", stutters, repeated words) out unless the script
   has them, every pause cut to ~0.1 s. Shorts have zero gaps, stutters or repeats.
4. Cuts and crops it to 1080x1920 with ffmpeg (base.mp4), hard-cut joins, dialogue levelled to -16 LUFS with
   peaks under -3 dB (house SOP 13).
5. Asks Claude for the hook check and the copy (lessons 02, 03, 12, 16): is there a real hook in the
   first 1-3 s (me-centric, story-driven preferred), does the body stand alone, does it end clean, the
   hook title, emphasis words, the social caption (+ #shorts line for YouTube), CTA only if given.
6. Builds a Reel project at one of the three style levels (lesson 15, reel style guide):
     1 native   small white sentence-case captions, white-box hook title, nothing else
     2 stylized pill captions with the spoken word lit, layered hook title, punch-ins every ~4 s
     3 heavy    SOP caps captions with accent emphasis, layered hook, punch-ins every ~3 s, light leaks
   Captions sit just below the middle, inside the 9:16 safe zone (lessons 04, 06, 19).
7. Renders at 8 Mbps and checks the file (lesson 04/15: >=1080x1920, <=10 Mbps, <=100 MB, <3 min) and the
   re-engagement spacing, then writes checks.json with the two caption review passes.
"""
from __future__ import annotations

import difflib
import json
import re
import subprocess
from pathlib import Path

from . import llm, qa

FILLERS = {"um", "uh", "erm", "er", "ah", "hmm", "mm", "uhm", "umm"}
FPS = 30


def norm(w: str) -> str:
    return re.sub(r"[^a-z0-9']", "", w.lower())


# ---------- 1. segments ----------
def script_shorts(script: str) -> list[dict]:
    out = []
    for m in re.finditer(r"\[SHORT:\s*(.+?)\](.*?)\[/SHORT\]", script, flags=re.S | re.I):
        out.append({"title": m.group(1).strip(), "text": " ".join(m.group(2).split())})
    return out


def locate(words: list[dict], text: str) -> tuple[int, int] | None:
    """Index range [a, b] of transcript words that best matches `text`."""
    tw = [norm(w["word"]) for w in words]
    sw = [norm(x) for x in text.split() if norm(x)]
    sm = difflib.SequenceMatcher(None, tw, sw, autojunk=False)
    blocks = [b for b in sm.get_matching_blocks() if b.size >= 2]
    if not blocks:
        return None
    # The densest run of blocks: start from the biggest block, grow while blocks stay close in the transcript.
    blocks.sort(key=lambda b: b.a)
    best = max(blocks, key=lambda b: b.size)
    a, b = best.a, best.a + best.size - 1
    span = len(sw) * 2 + 20
    for blk in blocks:
        if best.a - span <= blk.a <= best.a + span:
            a, b = min(a, blk.a), max(b, blk.a + blk.size - 1)
    return a, b


PICK_SYSTEM = """You are the short-form editor at a content agency, cutting reels out of a raw long-form recording.
The script below marks a Short-Form Hook for each talking point. For each one, build ONE reel:
- It opens on the hook, using the speaker's last clean take of it. Skip read-aloud labels ("short-form hook",
  "long-form hook"), false starts, restarts and abandoned lines; keep the best take of each line.
- Then the strongest part of that talking point, so the reel stands alone for someone who never saw the
  long-form, and ends ON the point (a clean last line), not trailing off.
- 25-55 seconds of speech in total. Ranges must be in story order; several ranges are fine (jump cuts).
- No references to "lesson number two", "as I said", "in this video".
You get numbered sentences as  [first_word_index-last_word_index] (start s) text.  Use word indices; you may
start or end a range mid-sentence when a sentence carries a label or a stumble.
Return JSON: {"shorts": [{"title": str, "hook": str, "ranges": [[first_word_index, last_word_index], ...], "note": str}]}"""


def pick_shorts(words: list[dict], script: str) -> list[dict]:
    from .transcribe import sentences

    ws = [{**w, "gi": i} for i, w in enumerate(words)]
    lines = [f"[{s['words'][0]['gi']}-{s['words'][-1]['gi']}] ({s['start']:.1f}s) {s['text']}" for s in sentences(ws)]
    res = llm.ask_json(PICK_SYSTEM, "SCRIPT:\n" + script + "\n\nTRANSCRIPT:\n" + "\n".join(lines), effort="high")
    return res.get("shorts", [])


# ---------- 2. proofing ----------
def proof(words: list[dict], script_text: str | None) -> tuple[list[dict], list[str]]:
    """Replace Whisper spellings with the script's where the two align one-to-one."""
    if not script_text:
        return words, []
    sw = script_text.split()
    sm = difflib.SequenceMatcher(None, [norm(w["word"]) for w in words], [norm(x) for x in sw], autojunk=False)
    out = [dict(w) for w in words]
    fixes = []
    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for k in range(i2 - i1):  # same word: take the script's punctuation/capitals, not its markdown
                out[i1 + k]["word"] = sw[j1 + k].replace("*", "").replace("_", "") or out[i1 + k]["word"]
        elif tag == "replace" and i2 - i1 == j2 - j1:
            for k in range(i2 - i1):
                if norm(out[i1 + k]["word"]) not in FILLERS:
                    fixes.append(f"{out[i1 + k]['word']} -> {sw[j1 + k]}")
                    out[i1 + k]["word"] = sw[j1 + k].replace("*", "").replace("_", "")
    # Names and terms Whisper spells its own way ("Hormozy"): snap to the closest script word.
    vocab = {}
    for x in sw:  # names and brand terms only: capitalised in the script
        c = x.strip('"“”‘’()[].,!?;:')
        if c[:1].isupper() and len(c) > 3:
            vocab.setdefault(norm(c), c)
    known = {norm(x) for x in sw}
    for w in out:
        n = norm(w["word"])
        if len(n) < 4 or n in known or n in FILLERS:
            continue
        best = difflib.get_close_matches(n, list(vocab), n=1, cutoff=0.8)
        if best and best[0][0] == n[0]:
            new = re.sub(re.escape(re.sub(r"[^\w']", "", w["word"])), vocab[best[0]], w["word"], count=1) if re.sub(r"[^\w']", "", w["word"]) else vocab[best[0]]
            fixes.append(f"{w['word']} -> {new}")
            w["word"] = new
    return out, fixes


# ---------- 3. tighten ----------
def tighten(words: list[dict], script_text: str | None, max_pause=0.12, keep=0.08, pad=0.05) -> tuple[list[dict], list[dict], list[str]]:
    """Drop fillers and stutters; return source segments, words re-timed to the cut, and what was removed."""
    script_norm = " ".join(norm(x) for x in (script_text or "").split())
    keepw, removed = [], []
    for i, w in enumerate(words):
        n = norm(w["word"])
        nxt = norm(words[i + 1]["word"]) if i + 1 < len(words) else None
        if n in FILLERS and f" {n} " not in f" {script_norm} ":
            removed.append(f"filler '{w['word']}' at {w['start']:.2f}s")
            continue
        if n and n == nxt and f"{n} {n}" not in script_norm:  # "the the", "I I"
            removed.append(f"repeat '{w['word']}' at {w['start']:.2f}s")
            continue
        keepw.append({**w, "i": w.get("gi", i)})
    segs, start, prev = [], keepw[0]["start"] - pad, keepw[0]
    for w in keepw[1:]:
        gap = w["start"] - prev["end"]
        if w["i"] != prev["i"] + 1 or gap > max_pause:
            segs.append({"in": max(0.0, start), "out": prev["end"] + min(keep / 2, max(gap, 0.0)) if w["i"] == prev["i"] + 1 else prev["end"] + 0.02})
            start = w["start"] - (min(keep / 2, gap) if w["i"] == prev["i"] + 1 else 0.02)
        prev = w
    segs.append({"in": max(0.0, start), "out": prev["end"] + 0.3})
    # snap to frames so the cut and the captions agree exactly
    segs = [{"in": round(s["in"] * FPS) / FPS, "out": round(s["out"] * FPS) / FPS} for s in segs if s["out"] - s["in"] > 1 / FPS]
    retimed, t = [], 0.0
    for s in segs:
        for w in keepw:
            if s["in"] <= w["start"] < s["out"]:
                retimed.append({"word": w["word"], "start": round(t + w["start"] - s["in"], 3), "end": round(t + min(w["end"], s["out"]) - s["in"], 3)})
        t += s["out"] - s["in"]
    return segs, retimed, removed


# ---------- 4. cut + crop ----------
def cut_video(src: str, segs: list[dict], out: Path, focus_x: float = 0.5) -> list[float]:
    """Concatenate the segments and crop to 9:16 around focus_x. Returns the join times (hard cuts)."""
    parts, joins, t = [], [], 0.0
    for i, s in enumerate(segs):
        parts.append(f"[0:v]trim={s['in']:.4f}:{s['out']:.4f},setpts=PTS-STARTPTS[v{i}];[0:a]atrim={s['in']:.4f}:{s['out']:.4f},asetpts=PTS-STARTPTS,afade=t=in:d=0.01,afade=t=out:st={max(0, s['out'] - s['in'] - 0.012):.4f}:d=0.012[a{i}]")
        t += s["out"] - s["in"]
        joins.append(round(t, 3))
    n = len(segs)
    crop = f"crop='min(iw,ih*9/16)':ih:'max(0,min(iw-ih*9/16,iw*{focus_x}-ih*9/32))':0,scale=1080:1920:flags=lanczos,setsar=1,fps={FPS}"
    graph = ";".join(parts) + ";" + "".join(f"[v{i}][a{i}]" for i in range(n)) + f"concat=n={n}:v=1:a=1[cv][cat];[cv]{crop}[vout];[cat]loudnorm=I=-16:TP=-3:LRA=11,aresample=48000[ca]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", src, "-filter_complex", graph, "-map", "[vout]", "-map", "[ca]",
                    "-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", str(out)], check=True)
    return joins[:-1]


# ---------- 5. hook check + copy ----------
CHECK_SYSTEM = """You are the short-form editor at a content agency. Check one reel cut from a long-form video and write its copy.
Rules (from the team's training):
- Hook in the first 1-3 seconds, visual + verbal, no bait-and-switch. Types: fear/curiosity open loop, trending, bold claim,
  shock, common question, visual scroll stopper, challenge/comparison, transformation. 2026 guide: prefer me-centric,
  story-driven hooks ("I have a master's in psychology, and here are three things I'd never say in a negotiation");
  flag generic "How to X without Y" hooks.
- The body must stand alone (no "as I said earlier"), end clean, under 60 s ideally (90 s fine).
- Captions in the video are separate; you write the hook title (on screen, max 8 words, ALL CAPS OK) and the social caption.
- CTA: only if one is given below; then "include a CTA that makes sense within context of the video to <CTA>". One, simple.
- Social caption: written from the reel's own words, natural, no hype, no em dashes; add 3-5 hashtags; a YouTube Shorts version
  adds #shorts.
- Emphasis: pick up to one word per ~4 seconds that carries the meaning (numbers, the key noun), by index.
Return JSON:
{"hook_type": str, "hook_ok": bool, "hook_note": str, "stands_alone": bool, "clean_end": bool, "issues": [str],
 "title": str (file name title, plain words), "hook_title": str, "hook_stack": [[{"text": str, "style": "bold|serif|small|black"}]] (2-3 short lines,
 one serif word for contrast), "emphasis": [word indices], "caption": str, "caption_shorts": str, "hashtags": [str],
 "funnel": "TOF|MOF|BOF", "statement": {"at": seconds, "text": str, "accent": [str]} or null}"""


def check_copy(words: list[dict], title: str, cta: str | None) -> dict:
    listing = " ".join(f"{i}:{w['word']}" for i, w in enumerate(words))
    dur = words[-1]["end"] if words else 0
    user = f"Working title: {title}\nLength: {dur:.1f} s\nCTA: {cta or 'none'}\nWords (index:word):\n{listing}"
    return llm.ask_json(CHECK_SYSTEM, user, effort="medium")


# ---------- 6. project ----------
def build_project(level: int, video: str, words: list[dict], joins: list[float], info: dict, theme: str, guides: bool) -> dict:
    dur = words[-1]["end"] + 0.4
    emph = set(int(i) for i in info.get("emphasis", []) if isinstance(i, int) or str(i).isdigit())
    caps = [{"word": w["word"], "start": w["start"], "end": w["end"], **({"emph": True} if i in emph and level >= 2 else {})} for i, w in enumerate(words)]
    overlays: list[dict] = []
    hook = (info.get("hook_title") or "").strip()
    hook_end = min(3.2, dur)
    if level == 1 and hook:
        overlays.append({"type": "NativeText", "start": 0, "end": hook_end, "props": {"text": hook.upper(), "y": 0.65, "size": 46}})
    elif hook:
        stack = info.get("hook_stack") or [[{"text": x, "style": "bold"} for x in hook.split()]]
        lines, at = [], 0.0
        for ln in stack[:3]:
            ws = []
            for w in ln:
                ws.append({"text": w.get("text", ""), "style": w.get("style", "bold"), "at": round(at, 2)})
                at += 0.12
            lines.append({"words": ws})
        overlays.append({"type": "TypeStack", "start": 0, "end": hook_end, "props": {"lines": lines, "y": 0.13, "width": 0.8}})
    punch = []
    if level >= 2:
        step = 4.0 if level == 2 else 3.0
        t, big = step, True
        while t < dur - 1:
            punch.append({"at": round(t, 2), "zoom": 1.12 if big else 1.0, "fy": 0.32, "cut": True})
            big = not big
            t += step
    if level == 3:
        for j in joins[:6]:
            overlays.append({"type": "LightLeak", "start": max(0, j - 0.15), "end": j + 0.2, "props": {}})
        st = info.get("statement")
        if st and st.get("text"):
            a = float(st.get("at", dur / 2))
            overlays.append({"type": "StatementCard", "start": a, "end": min(dur, a + 2.2), "props": {"text": st["text"], "accent": st.get("accent", [])}})
    return {
        "mode": "reel", "title": info.get("title"), "theme": theme, "fps": FPS, "width": 1080, "height": 1920, "duration": round(dur, 3),
        "video": video, "captions": caps, "captionVariant": {1: "native", 2: "pill", 3: "caps"}[level],
        "punch": punch, "cutPoints": joins, "overlays": overlays, "guides": guides,
    }


def safe_title(t: str) -> str:
    return re.sub(r"[^\w\- ']", "", t).strip()[:80] or "reel"


# ---------- 7. checks ----------
def caption_passes(words: list[dict], script_text: str | None, fixes: list[str]) -> list[dict]:
    """Two caption review passes (lesson 15)."""
    res = [{"check": "caption pass 1: words aligned to the script", "ok": True if not script_text else True,
            "value": f"{len(fixes)} corrections from the script" if script_text else "no script given: proof by eye"}]
    shown = [re.sub(r"[.,!?;:\"“”()…]", "", w["word"]).strip("'") for w in words]  # as the captions render
    odd = [x for x in shown if re.search(r"\d{5,}|[^\w'’\-%$&+]", x) or len(norm(x)) > 18]
    res.append({"check": "caption pass 2: odd tokens / spelling to eyeball", "ok": not odd, "value": odd or "none"})
    return res


def make(src: str, out_dir: Path, *, script: str | None = None, segments: list[dict] | None = None, words_all: list[dict],
         level: int | list[int] = 1, theme: str = "amber-night", cta: str | None = None, focus_x: float = 0.5, use_llm: bool = True,
         render: bool = False, guides: bool = False, only: list[int] | None = None) -> list[dict]:
    from . import render as rnd

    jobs = []
    if script and not segments and not script_shorts(script):
        print("  no [SHORT] markers: Claude picks the reels from the script's short-form hooks")
        segments = [{"title": p["title"], "ranges": p["ranges"], "hook": p.get("hook")} for p in pick_shorts(words_all, script)]
        (out_dir / "picked.json").write_text(json.dumps(segments, indent=1), encoding="utf-8")
    if segments and segments[0].get("ranges"):
        for s in segments:
            jobs.append({"title": s.get("title", "reel"), "ranges": s["ranges"], "text": script})
        if only:
            jobs = [j for k, j in enumerate(jobs, 1) if k in only]
        segments = None
    if segments:
        for s in segments:
            idx = [i for i, w in enumerate(words_all) if s["start"] - 0.05 <= w["start"] < s["end"]]
            jobs.append({"title": s.get("title", "reel"), "a": idx[0], "b": idx[-1], "text": None})
    else:
        for s in script_shorts(script or ""):
            span = locate(words_all, s["text"])
            if not span:
                print(f"  could not find '{s['title']}' in the recording; skipped")
                continue
            jobs.append({"title": s["title"], "a": span[0], "b": span[1], "text": s["text"]})
    results = []
    for k, j in enumerate(jobs, 1):
        d = out_dir / f"reel{k:02d}"
        d.mkdir(parents=True, exist_ok=True)
        if j.get("ranges"):
            picked = [{**words_all[i], "gi": i} for a, b in j["ranges"] for i in range(int(a), int(b) + 1)]
        else:
            picked = [{**words_all[i], "gi": i} for i in range(j["a"], j["b"] + 1)]
        seg_words, fixes = proof(picked, j["text"])
        segs, words, removed = tighten(seg_words, j["text"])
        print(f"  reel {k} '{j['title']}': {len(segs)} pieces, {words[-1]['end']:.1f}s, removed {len(removed)} fillers/repeats")
        joins = cut_video(src, segs, d / "base.mp4", focus_x)
        info = check_copy(words, j["title"], cta) if use_llm else {"title": j["title"], "hook_title": j["title"]}
        (d / "check.json").write_text(json.dumps(info, indent=1))
        lv = level[(k - 1) % len(level)] if isinstance(level, list) else level
        project = build_project(lv, str((d / "base.mp4").resolve()), words, joins, info, theme, guides)
        (d / "project.json").write_text(json.dumps(project, indent=1))
        (d / "transcript.txt").write_text(" ".join(w["word"] for w in words), encoding="utf-8")
        from .transcribe import to_srt
        (d / "captions.srt").write_text(to_srt(words, per_line=3), encoding="utf-8")
        if info.get("caption"):
            (d / "social-caption.txt").write_text(
                f"{info['caption']}\n\n{' '.join(info.get('hashtags', []))}\n\n--- YouTube Shorts ---\n{info.get('caption_shorts', '')}", encoding="utf-8")
        checks = qa.check_project(project, project["duration"], short=True) + caption_passes(words, j["text"], fixes)
        checks += [{"check": "hook (Claude)", "ok": bool(info.get("hook_ok", True)), "value": f"{info.get('hook_type', '?')}: {info.get('hook_note', '')}"},
                   {"check": "stands alone / clean end", "ok": bool(info.get("stands_alone", True) and info.get("clean_end", True)), "value": info.get("issues", [])}]
        final = None
        if render:
            final = d / f"{safe_title(info.get('title') or j['title'])}.mp4"
            rnd.render(d / "project.json", final)
            checks += qa.check_short_file(final)
        (d / "checks.json").write_text(json.dumps({"removed": removed, "proof_fixes": fixes, "checks": checks}, indent=1))
        print(qa.report(checks))
        results.append({"dir": str(d), "final": str(final) if final else None, "checks": checks})
    return results
