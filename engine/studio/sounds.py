"""Music and sound effects under the moving video.

A project says what happens with the effects ("sfx"): "track" keeps them on a track of their own, "baked" gives every graphic its own
sounds so they come along with it into Premiere, and "off" leaves them out.

In film.json:
  music     {file, name, seconds, bpm, beats, volume, duck, from}: one piece of music. It is repeated on a beat when the video
            is longer. `volume` is in decibels, `duck` is how much lower it goes while somebody speaks.
  effects   [{id, file, name, seconds, peak, at, volume, duck?, scene?, words?, sound?, seed?, why?}]: short sounds. `duck` is how much
            lower it is while somebody speaks, `words` what was asked of earshot, `sound` the design it used. `peak` is the loudest moment of the sound, so it can
            land exactly on a cut.
His own files are only read. The project gets a copy in audio/music and audio/sounds. The sounds VEditor makes itself are
calculated here, so nothing is downloaded and nobody has to be named for them.

How loud everything is at every moment is worked out the same way here and in engine/src/story/sound.ts.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import re
import subprocess
import time
from pathlib import Path

from .head import ffmpeg
from .progress import notice, step

RATE, FPS = 48000, 30
KINDS = {".mp3", ".wav", ".m4a", ".aac", ".flac", ".ogg"}
MADE = {"whoosh": "Whoosh", "hit": "Soft hit", "click": "Click", "pop": "Pop", "riser": "Riser"}
NAMES = {"whoosh": r"wh?oo?sh|swish|swoosh|transition", "hit": r"\bhit|impact|boom|thud", "click": r"click|mouse", "pop": r"\bpop", "riser": r"\briser?\b|uplifter|build.?up"}
LOUD = {"whoosh": -14, "hit": -12, "click": -12, "pop": -14, "riser": -16}
BEFORE, AFTER, JOINED = 0.15, 0.6, 0.6  # seconds to go down before a word and up after it, and the gap that is not worth coming up for
ENDING = 1.5  # the music fades at the end of the video
LEAVES = 0.15  # seconds in which a baked sound ends with its graphic
CLEAR = 10.0  # see beats()
DUCK = 6  # decibels an effect goes down under the voice
MODES = ("track", "baked", "off")
APART = 4.0  # seconds between suggested effects, so they stay special


# ---- how loud, at every moment. The same in engine/src/story/sound.ts

def speech(words: list[dict]) -> list[list[float]]:
    out: list[list[float]] = []
    for w in sorted(words, key=lambda w: w["start"]):
        if out and w["start"] - out[-1][1] <= JOINED:
            out[-1][1] = max(out[-1][1], w["end"])
        else:
            out.append([w["start"], w["end"]])
    return out


def loops(music: dict, duration: float) -> list[dict]:
    """Where the music starts again when the video is longer: after whole beats, with the two crossing for up to a second."""
    start = round(float(music.get("from") or 0) * FPS) / FPS
    long = max(0.5, music["seconds"] - start)
    beat = 60 / music["bpm"] if music.get("bpm") else 0
    period = long if long < 4 else math.floor((long - 1) / beat) * beat if beat else long - 1
    cross = min(1.0, long - period)
    out, n = [], 0
    while n * period < duration - 0.05:
        out.append({"at": round(n * period * FPS) / FPS, "long": period + cross, "cross": cross, "first": n == 0, "last": (n + 1) * period >= duration - 0.05})
        n += 1
    return out


def level(music: dict, spoken: list[list[float]], t, duration: float):
    """The music's loudness from 0 to 1 at the times t. It goes up and down along a constant-power curve."""
    import numpy as np

    t = np.asarray(t, np.float64)
    down = np.zeros(t.shape)
    for a, b in spoken:
        near = (t > a - BEFORE) & (t < b + AFTER)
        x = t[near]
        down[near] = np.maximum(down[near], np.clip(np.where(x < a, 1 - (a - x) / BEFORE, 1 - (x - b) / AFTER), 0, 1))
    low = math.acos(10 ** (-max(0.0, float(music.get("duck", 12))) / 20))
    out = np.cos(np.clip((t - (duration - ENDING)) / ENDING, 0, 1) * math.pi / 2) if math.isfinite(duration) else 1.0
    return 10 ** (float(music.get("volume", -10)) / 20) * np.cos(down * low) * out


def under(effect: dict, spoken: list[list[float]], t):
    """An effect's loudness from 0 to 1 at the times t of the video, lower while somebody speaks along the same curve as the music,
    and gone at the end of its own graphic when it belongs to one (`until`)."""
    import numpy as np

    t = np.asarray(t, np.float64)
    out = level({"volume": effect["volume"], "duck": effect.get("duck") or 0}, spoken, t, math.inf)
    if effect.get("until") is not None:
        out = out * np.sin(np.clip((effect["until"] - t) / LEAVES, 0, 1) * math.pi / 2)
    return out


def crossing(loop: dict, t):
    """Within one round of the music, t from its start: in over the end of the one before, out under the next."""
    import numpy as np

    t, c = np.asarray(t, np.float64), max(1e-6, loop["cross"])
    up = 1.0 if loop["first"] else np.sin(np.clip(t / c, 0, 1) * math.pi / 2)
    down = 1.0 if loop["last"] else np.cos(np.clip((t - (loop["long"] - loop["cross"])) / c, 0, 1) * math.pi / 2)
    return up * down * np.ones(t.shape)


def beats_on(film: dict) -> list[float]:
    """The beats of the music as they fall in the video."""
    m = film.get("music")
    if not m or not m.get("beats"):
        return []
    start, out = round(float(m.get("from") or 0) * FPS) / FPS, []
    for r in loops(m, film["duration"]):
        until = r["long"] if r["last"] else r["long"] - r["cross"]
        out += [round(r["at"] + b - start, 3) for b in m["beats"] if 0 <= b - start < until and r["at"] + b - start < film["duration"]]
    return out


# ---- reading and making sounds

def samples(file: Path, rate: int = RATE, channels: int = 2):
    import numpy as np

    r = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", str(file), "-map", "0:a:0", "-f", "f32le", "-ac", str(channels), "-ar", str(rate), "-"], capture_output=True)
    x = np.frombuffer(r.stdout, np.float32)
    if r.returncode or len(x) < rate // 100:
        raise SystemExit(f"{file.name} has no sound that can be read.")
    return x.reshape(-1, channels) if channels > 1 else x


def made(kind: str):
    """A sound of VEditor's own, in stereo, with its loudest moment at 0.7 of full."""
    import numpy as np
    from scipy.signal import butter, sosfilt

    rng = np.random.default_rng(7)
    long = {"whoosh": 0.5, "hit": 0.6, "click": 0.06, "pop": 0.12, "riser": 1.6}[kind]
    n = int(long * RATE)
    t, u = np.arange(n) / RATE, np.linspace(0, 1, n)

    def air(a, b):
        return sosfilt(butter(2, [a, b], "band", fs=RATE, output="sos"), rng.standard_normal(n))

    if kind == "whoosh":
        x = (air(300, 1400) * (1 - u) + air(1400, 6000) * u) * np.where(u < 0.6, np.sin(u / 0.6 * np.pi / 2) ** 2, np.cos((u - 0.6) / 0.4 * np.pi / 2) ** 2)
    elif kind == "hit":
        x = np.sin(2 * np.pi * np.cumsum(48 + 60 * np.exp(-t * 28)) / RATE) * np.exp(-t * 8) * (1 - np.exp(-t * 900))
    elif kind == "click":
        x = np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 190) + 0.8 * air(2500, 9000) * np.exp(-t * 320)
    elif kind == "pop":
        x = np.sin(2 * np.pi * np.cumsum(320 + 500 * u) / RATE) * np.exp(-t * 40) * np.minimum(1, t * 400)
    else:
        x = (np.sin(2 * np.pi * np.cumsum(180 * 2 ** (u * 2.2)) / RATE) * 0.4 + air(800, 7000) * u) * u**2
    x *= np.minimum(1, (1 - u) * long / 0.02)
    return np.repeat((x / np.abs(x).max() * 0.7).astype(np.float32)[:, None], 2, 1)


def peak(x) -> float:
    """The loudest hundredth of a second, in seconds from the start."""
    import numpy as np

    hop = RATE // 100
    y = np.abs(x).max(1)
    if len(y) < hop:
        return 0.0
    return round(float(np.argmax((y[: len(y) // hop * hop].reshape(-1, hop) ** 2).mean(1))) / 100, 2)


def beats(x, rate: int) -> tuple[float, list[float]] | None:
    """The tempo and the time of every beat, for music with one steady tempo. None when there is no clear beat."""
    import numpy as np
    from scipy.ndimage import uniform_filter1d
    from scipy.signal import stft

    hop = rate // 100
    if len(x) < rate * 4:
        return None
    pitch, at, z = stft(x, rate, nperseg=1024, noverlap=1024 - hop)
    up = np.maximum(0, np.diff(np.log1p(1000 * np.abs(z)), axis=1))
    rise, deep = up.sum(0), up[pitch < 160].sum(0)
    rise = np.maximum(0, rise - uniform_filter1d(rise, 50))
    fps = rate / hop

    def fit(bpm: float, rise) -> tuple[float, float]:
        p = 60 / bpm * fps
        starts = np.arange(0, p)
        grid = np.round(starts[:, None] + np.arange(0, int((len(rise) - p) / p)) * p).astype(int)
        score = rise[grid].mean(1)
        return float(score.max()), float(starts[score.argmax()])

    # A rough tempo from a part of it, then closer and closer over the whole length: a small error adds up.
    part = rise[: int(40 * fps)]
    best = max(np.arange(70, 180, 0.25), key=lambda b: fit(b, part)[0] * (1.0 if 85 <= b <= 165 else 0.92))
    for width, by in ((0.3, 0.05), (0.06, 0.01), (0.012, 0.002)):
        best = max(np.arange(best - width, best + width + by / 2, by), key=lambda b: fit(b, rise)[0])
    score, first = fit(best, rise)
    # How far the beats stand out from what chance would give. Steady music is far above this, noise and speech are below.
    if (score - rise.mean()) / (rise.std() / math.sqrt(len(rise) / fps * best / 60)) < CLEAR:
        return None
    # Hi-hats are often loudest between the beats. The drum and the bass say which half it is.
    p = 60 / best * fps

    def low(start: float) -> float:
        grid = np.round(start + np.arange(0, int((len(deep) - p) / p)) * p).astype(int)
        return float(sum(deep[np.clip(grid + k, 0, len(deep) - 1)].mean() for k in (-1, 0, 1)))

    if low((first + p / 2) % p) > 1.15 * low(first):
        first = (first + p / 2) % p
    gap = 60 / best
    first = (float(at[1]) + first / fps) % gap
    if gap - first < 0.03:  # a beat right at the start, heard a moment early
        first = 0.0
    return round(float(best), 2), [round(first + i * gap, 3) for i in range(int((len(x) / rate - first) / gap) + 1)]


# ---- what he asks for

def take_music(project: Path, file: Path) -> dict:
    if not file.is_file():
        raise SystemExit(f"{file.name} is not there any more.")
    st = file.stat()
    out = project / "audio" / "music" / f"{hashlib.sha256(f'{file.name} {st.st_size} {int(st.st_mtime)}'.encode()).hexdigest()[:12]}.flac"
    if not out.is_file():
        out.parent.mkdir(parents=True, exist_ok=True)
        step(0.1, "Copying the music into the project")
        part = out.with_suffix(".partial.flac")
        ffmpeg(["-i", str(file), "-map", "0:a:0", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", str(RATE), "-ac", "2", str(part)], len(samples(file, 8000, 1)) / 8000, (0.1, 0.6), "Copying the music into the project")
        os.replace(part, out)
    step(0.7, "Finding the beat")
    x = samples(out, 22050, 1)
    found = beats(x, 22050)
    if not found:
        notice("No steady beat was found in this music, so cuts can not be put on it. Everything else works.")
    return {"file": f"audio/music/{out.name}", "name": file.stem[:80], "seconds": round(len(x) / 22050, 3), "bpm": found[0] if found else None, "beats": found[1] if found else [], "volume": -10, "duck": 12, "from": 0}


def take_effect(project: Path, what: str | Path) -> dict:
    """One of VEditor's own sounds by its kind, or a copy of his."""
    import soundfile as sf

    folder = project / "audio" / "sounds"
    folder.mkdir(parents=True, exist_ok=True)
    if what in MADE:
        out, x, name, loud = folder / f"{what}.wav", made(str(what)), MADE[str(what)], LOUD[str(what)]
    else:
        src = Path(what)
        x = samples(src)[: 20 * RATE]
        x = x / max(1e-4, float(abs(x).max())) * 0.7
        out = folder / f"{re.sub(r'[^A-Za-z0-9 _-]', '', src.stem).strip()[:50] or 'sound'}-{hashlib.sha256(x.tobytes()).hexdigest()[:6]}.wav"
        name, loud = src.stem[:60], next((LOUD[k] for k, r in NAMES.items() if re.search(r, src.stem, re.I)), -12)
    if not out.is_file():
        part = out.with_suffix(".partial.wav")
        sf.write(part, x, RATE, subtype="PCM_16", format="WAV")
        os.replace(part, out)
    return {"file": f"audio/sounds/{out.name}", "name": name, "seconds": round(len(x) / RATE, 3), "peak": peak(x), "volume": loud}


def wanted(film: dict) -> list[tuple[str, float]]:
    """Where a sound helps, and which: the start of a part, a big number that lands, a web page that opens, and the last title.
    Never close together."""
    new = [x["start"] for x in film["lines"] if x.get("new")]
    last = max((s["start"] for s in film["scenes"]), default=0)
    found = []
    for i, s in enumerate(film["scenes"]):
        land = s["start"] + float((s.get("props") or {}).get("at") or 0)
        if i and s["start"] == last and s["type"] == "title":
            found.append((0, "riser", s["start"]))
        elif i and (s["type"] == "title" or any(abs(s["start"] - n) < 0.5 for n in new)):
            found.append((1, "whoosh", s["start"]))
        elif s["type"] in ("number", "change"):
            found.append((2, "hit", land + 0.1))
        elif s["type"] == "page":
            found.append((2, "click", land + 0.1))
    out: list[tuple[str, float]] = []
    for _, kind, at in sorted(found):
        if all(abs(at - b) >= APART for _, b in out):
            out.append((kind, round(at, 2)))
    return sorted(out, key=lambda x: x[1])


PLAN = """You are the sound designer of an explainer video that is already animated and read by a voice. Choose the few moments where a sound effect makes the picture clearer or more satisfying. Sound effects only: never music, never a melody, never a voice.

- Use them sparingly: at most {most} in this video, never two within {apart} seconds. Most scenes need none. Silence is a good answer.
- A sound belongs to something seen: a card that lands, a page that turns, a line being drawn, a number that stops, a big change of scene. Say what makes the sound and what it is made of, in 3 to 9 plain words: "a soft short paper swish", "a low soft thump on wood", "a pencil drawing one line on paper". Fit the material to the style.
- "at": seconds after its scene starts when the loudest moment has to be heard, on the moment something lands. The times inside props say when things appear.
- "seconds": 0.1 to 1.5, as short as the movement.
- "strength": "quiet" for small things, "normal" for most, "strong" for one or two moments in the whole video.
- Repeat a sound for the same kind of movement, so the video sounds like one piece.
- "why": one short sentence telling him what the sound does there.

THE STYLE: {look}
Return JSON only: {{"sounds": [{{"scene": str, "at": number, "words": str, "seconds": number, "strength": str, "why": str}}]}}"""
STRENGTH = {"quiet": -10, "normal": -6, "strong": -2}
LEVEL = -20  # LUFS of the loudest moment before its own volume


def make_effect(project: Path, words: str, seconds: float | None = None, seed: int = 0, worker=None) -> dict:
    """One sound from words, with earshot, checked by sfxwright. A take with a fault is made again."""
    from . import optional
    from .progress import missing

    if not worker and not optional.python("sound-effects"):
        missing("sound-effects")
        raise SystemExit("The sound effects tool isn't installed on this PC.")
    worker = worker or optional.Worker("sound-effects")
    folder = project / "audio" / "sounds"
    folder.mkdir(parents=True, exist_ok=True)
    words = " ".join(words.split())[:160]
    for n in range(seed, seed + 4):
        name = hashlib.sha256(f"{words} {seconds} {n}".encode()).hexdigest()[:10]
        out = folder / f"{re.sub(r'[^a-z0-9]+', '-', words.lower()).strip('-')[:40] or 'sound'}-{name}.wav"
        got = worker.ask(words=words, seconds=seconds, seed=n, loud=LEVEL, out=str(out), listen=True)
        if not got["flags"]:
            return {"file": f"audio/sounds/{out.name}", "name": words[:60], "seconds": got["seconds"], "peak": round(got["peak"], 3), "volume": STRENGTH["normal"], "duck": DUCK, "words": words, "sound": got["id"], "seed": n, **({"heard": got["heard"]} if got.get("heard") else {})}
        out.unlink(missing_ok=True)
    raise SystemExit(f"No clean sound could be made for: {words}. Say it in other words.")


def plan(project: Path, film: dict, ask=None, worker=None) -> int:
    """The moments that deserve a sound, chosen by the AI from the scenes, each made and checked. Returns how many there are."""
    from . import llm, optional, story

    p = story.load(project)
    most = max(2, round(film["duration"] / 8))
    told = "\n".join(f"SCENE {s['id']}, {s['end'] - s['start']:.1f} seconds, {s['type']}\nprops: {json.dumps(s['props'], ensure_ascii=False)[:1200]}\nwhat is seen: {s.get('idea', '')}\nspoken: {s.get('text', '')}" for s in film["scenes"])
    step(0.1, f"{llm.name()} is choosing the moments")
    res = (ask or llm.ask_json)(PLAN.format(most=most, apart=2.5, look=story.look_words(p)), told, on=story.working(0.1, 0.5))
    scenes = {s["id"]: s for s in film["scenes"]}
    his = [e for e in film["effects"] if not e.get("suggested")]
    found, worker, made_ = [], worker or optional.Worker("sound-effects"), {}
    for x in story.listed(res.get("sounds"), "scene"):
        s, words = scenes.get(str(x["scene"])), str(x.get("words") or "").strip()
        if not s or not words:
            continue
        number = lambda k, usual: float(x[k]) if isinstance(x.get(k), (int, float)) else usual  # noqa: E731
        found.append((round(min(s["end"] - 0.1, s["start"] + max(0.0, number("at", 0))), 2), s, words, min(2.0, max(0.1, number("seconds", 0.5))), x))
    film["effects"] = his
    for i, (at, s, words, long, x) in enumerate(sorted(found, key=lambda f: f[0])):
        if any(abs(e["at"] - at) < 2.5 for e in film["effects"]) or len(film["effects"]) - len(his) >= most:
            continue
        step(0.5 + 0.45 * i / len(found), f"Making sound {i + 1} of {len(found)}")
        try:
            e = made_.get((words, long)) or make_effect(project, words, long, worker=worker)
        except SystemExit as problem:
            print(problem)  # one sound less, the rest still counts
            continue
        made_[(words, long)] = e
        film["effects"].append({"id": fresh(film), **e, "at": at, "scene": s["id"], "volume": STRENGTH.get(str(x.get("strength")), STRENGTH["normal"]), "why": str(x.get("why") or "")[:200], "suggested": True})
    return sum(1 for e in film["effects"] if e.get("suggested"))


def scene_of(film: dict, e: dict) -> dict | None:
    """The graphic a sound belongs to."""
    return next((s for s in film["scenes"] if s["id"] == e.get("scene") and s["start"] - 0.1 <= e["at"] <= s["end"]), None) or next((s for s in film["scenes"] if s["start"] <= e["at"] < s["end"]), None)


def heard(p: dict, film: dict) -> list[dict]:
    """The effects as they are played. Baked ones stay inside their graphic, so nothing is lost when only that clip is used."""
    mode, out = p.get("sfx") or "track", []
    if mode == "off":
        return out
    for e in film.get("effects") or []:
        s = scene_of(film, e) if mode == "baked" else None
        out.append({**e, "at": round(max(e["at"], s["start"] + min(e["peak"], 0.4)), 3), "until": s["end"], "scene": s["id"]} if s else e)
    return out


def listed(project: Path, cut: str, p: dict, film: dict) -> dict:
    """The effects as sfxwright writes them down (sounds.json, schema 1): what each one is, where it came from and its licence."""
    from . import story
    from .head import write

    rows, day = [], time.strftime("%Y-%m-%d")
    for e in film.get("effects") or []:
        f = project / e["file"]
        mine = not e.get("sound") and Path(e["file"]).stem not in MADE
        source = {"type": "library" if mine else "procedural", "model": f"earshot 1.0.0, {e['sound']}" if e.get("sound") else "" if mine else "VEditor", "licence": "unknown" if mine else "procedural",
                  "prompt": e.get("words", ""), "seed": e.get("seed", 0), "settings": {}, "date": day, "ai_generated": False}
        rows.append({"id": f"{e['id']}", "event": e.get("why") or e["name"], "kind": "one-shot", "brief": e.get("words") or e["name"], "variations": 1, "length_s": e["seconds"], "format": "wav", "at_s": e["at"], "sync_point_s": e["peak"],
                     "route": "library" if mine else "synth", "status": "picked",
                     "takes": [{"file": f.name, "sha256": hashlib.sha256(f.read_bytes()).hexdigest() if f.is_file() else "", "picked": True, "heard": None, "processing": [], "source": source}]})
    got = {"schema": 1, "project": p.get("name") or "video", "use": "video", "commercial": True, "frame_rate": FPS, "style": story.load(project).get("look") or "", "sounds": rows}
    if rows:
        write(project / "audio" / "sounds" / f"sounds-{cut}.json", got)
    return got


def own(folder: str) -> dict[str, Path]:
    """His sounds by what they are, from the names of the files. The smallest one of each kind."""
    if not folder or not Path(folder).is_dir():
        return {}
    files = [f for f in Path(folder).rglob("*") if f.suffix.lower() in KINDS and f.is_file()][:2000]
    out = {}
    for kind, r in NAMES.items():
        hits = sorted((f for f in files if re.search(r, f.stem, re.I)), key=lambda f: f.stat().st_size)
        if hits:
            out[kind] = hits[0]
    return out


def fresh(film: dict) -> str:
    used = {e["id"] for e in film["effects"]}
    return next(f"e{i}" for i in range(1, 10000) if f"e{i}" not in used)


def change(project: Path, film: dict, ask: dict) -> str:
    """Does what he asked to the film, and says what it was."""
    from . import film as films, optional

    why = "The sound was changed"
    film["effects"] = film.get("effects") or []
    if "music" in ask:
        film["music"] = take_music(project, Path(ask["music"])) if ask["music"] else None
        why = f"Music: {film['music']['name']}" if film["music"] else "Without music"
    if add := ask.get("add"):
        e = make_effect(project, add["words"]) if add.get("words") else {**take_effect(project, add["what"]), "duck": DUCK}
        film["effects"].append({"id": fresh(film), **e, "at": round(min(film["duration"], max(0.0, float(add["at"]))), 2)})
        why = f"Sound added: {e['name']}"
    if again := next((e for e in film["effects"] if e["id"] == ask.get("again") and e.get("words")), None):
        again.update({k: v for k, v in make_effect(project, again["words"], again["seconds"], int(again.get("seed") or 0) + 1).items() if k not in ("volume", "duck")})
        why = f"Another take: {again['name']}"
    if ask.get("suggest") and optional.python("sound-effects") and not ask.get("simple"):
        n = plan(project, film)
        why = f"{n} sound effect{'s' if n != 1 else ''} made for the scenes"
        if not n:
            notice("No place needs a sound effect in this video. You can still add your own.")
    elif ask.get("suggest"):
        mine, got = own(str(ask.get("folder") or "")), {}
        film["effects"] = [e for e in film["effects"] if not e.get("suggested")]
        for kind, at in wanted(film):
            if any(abs(e["at"] - at) < 1 for e in film["effects"]):
                continue
            if kind not in got:
                step(0.3, "Getting the sounds")
                got[kind] = take_effect(project, mine.get(kind, kind))
            film["effects"].append({"id": fresh(film), **got[kind], "at": at, "duck": DUCK, "suggested": True})
        n = sum(1 for e in film["effects"] if e.get("suggested"))
        why = f"{n} sound effect{'s' if n != 1 else ''} suggested"
        if not n:
            notice("No place needs a sound effect in this video. You can still add your own.")
    if ask.get("snap"):
        on, n = beats_on(film), 0
        if not on:
            raise SystemExit("There is no music with a steady beat to put the cuts on.")
        for i, s in enumerate(film["scenes"]):
            was = s["start"]
            near = min(on, key=lambda b: abs(b - was))
            if i and 0.02 < abs(near - was) <= 0.35:
                shift_to(film["scenes"], i, near)
                n += s["start"] != was
                for e in film["effects"]:
                    if abs(e["at"] - was) < 0.05:
                        e["at"] = round(s["start"], 2)
        film["duration"] = films.end_of(film)
        why = f"{n} cut{'s' if n != 1 else ''} put on the beat"
        if not n:
            notice("The cuts were on the beat already, or too far from one to move without losing the words.")
    return why


def shift_to(scenes: list[dict], i: int, start: float) -> None:
    """A cut on another moment. What appears inside the scene stays with its words."""
    s, before = scenes[i], scenes[i - 1]
    touching = abs(before["end"] - s["start"]) < 0.05
    start = min(s["end"] - 1, max(before["start"] + 1 if touching else before["end"], start))
    by = start - s["start"]
    if abs(by) < 0.001:
        return

    def later(x):
        if isinstance(x, list):
            return [later(y) for y in x]
        if not isinstance(x, dict):
            return x
        return {k: round(max(0.0, v - by), 3) if k == "at" and isinstance(v, (int, float)) else later(v) for k, v in x.items()}

    s["props"] = later(s["props"])
    if touching:
        before["end"] = round(start, 3)
    s["start"] = round(start, 3)


# ---- tracks of their own, for Premiere

def written(project: Path, film: dict, folder: Path, frames: int, effects: list[dict] | None = None) -> list[tuple[str, str]]:
    """Music.wav and Sound effects.wav, as loud at every moment as in the video and exactly as long."""
    import numpy as np
    import soundfile as sf

    n, out = frames * RATE // FPS, []

    def put(bus, x, at: float) -> None:
        i = int(round(at * RATE))
        k = min(len(x), n - i)
        if k > 0:
            bus[i:i + k] += x[:k]

    m = film.get("music")
    if m:
        bus, x, start = np.zeros((n, 2), np.float32), samples(project / m["file"]), round(float(m.get("from") or 0) * FPS) / FPS
        for r in loops(m, film["duration"]):
            y = x[int(start * RATE):int((start + r["long"]) * RATE)]
            put(bus, y * crossing(r, np.arange(len(y)) / RATE).astype(np.float32)[:, None], r["at"])
        spoken = speech(film["words"])
        for a in range(0, n, RATE * 10):  # in parts, so a long video does not need gigabytes
            t = np.arange(a, min(n, a + RATE * 10)) / RATE
            bus[a:a + len(t)] *= level(m, spoken, t, film["duration"]).astype(np.float32)[:, None]
        sf.write(folder / "Music.wav", np.clip(bus, -1, 1), RATE, subtype="PCM_16")
        out.append(("Music", "Music.wav"))
    effects = film.get("effects") if effects is None else effects
    if effects:
        bus, spoken = np.zeros((n, 2), np.float32), speech(film["words"])
        for e in effects:
            begin = e["at"] - e["peak"]
            x = samples(project / e["file"])[int(max(0.0, -begin) * RATE):]
            put(bus, x * under(e, spoken, max(0.0, begin) + np.arange(len(x)) / RATE).astype(np.float32)[:, None], max(0.0, begin))
        sf.write(folder / "Sound effects.wav", np.clip(bus, -1, 1), RATE, subtype="PCM_16")
        out.append(("Sound effects", "Sound effects.wav"))
    return out


def sounds(project: Path, cut: str, ask: dict) -> None:
    from . import film as films, story

    film = films.needed(project, cut)
    why = change(project, film, ask)
    film["approved"] = {k: x for k, x in film["approved"].items() if k != "sounds"}
    films.put(project, cut, film, why)
    listed(project, cut, story.load(project), film)


STEPS = {"sounds": sounds}
