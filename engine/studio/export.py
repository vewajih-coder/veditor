"""The finished files of an approved version, in a folder of their own that is never written over:
  the whole video in every shape, separate tracks with or without a background, a Premiere timeline with every track on its
  own layer, the subtitles as SRT and VTT, a transcript, and the credits. renders/exports.json lists them all.

Everything is made in the temporary folder first and moved when it is complete and checked.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile
from fractions import Fraction
from pathlib import Path
from urllib.parse import quote
from xml.sax.saxutils import escape

from . import film as films
from . import models, render, sounds, stills, story, titles, words
from .head import RATE, read, write
from .progress import notice, result, step

LABELS = {"t1": "Animations", "t2": "Lists", "t3": "Titles", "t4b": "Images", "names": "Name titles", "captions": "Subtitles"}
ORDER = ["t4b", "t1", "t2", "t3", "names", "captions"]  # from the bottom of the timeline up
CLEAR = {"prores": ".mov", "webm": ".webm"}


def plain(name: str) -> str:
    return re.sub(r'[<>:"/\\|?*\x00-\x1f]', " ", name).strip(" .")[:80] or "video"


def version(project: Path, cut: str, n) -> dict:
    """The version he sees now, or an earlier one he approved."""
    now = films.needed(project, cut)
    got = now if n in (None, now["version"]) else read(project / "tracks" / "versions" / cut / f"{int(n)}.json")
    if not got:
        raise SystemExit("That version is not there any more.")
    return got


def tracks(film: dict) -> list[str]:
    """The tracks with something on them."""
    used = {s["track"] for s in film["scenes"] + film.get("layers", [])} | ({"names"} if film["names"] else set()) | ({"captions"} if film["words"] else set())
    return [t for t in ORDER if t in used]


def unapproved(p: dict, film: dict) -> list[str]:
    need = [t for t in tracks(film) if t != "captions" or p.get("captions")] + (["t5"] if film.get("voice") else []) + (["sounds"] if film.get("music") or sounds.heard(p, film) else [])
    return [t for t in need if not film.get("approved", {}).get(t)]


def spans(film: dict, track: str) -> list[tuple[str, int, int]]:
    """Every piece of one track with its first frame and the one after its last."""
    end = frames_of(film)
    if track == "captions":
        return [("Subtitles", 0, end)]
    pieces = film["names"] if track == "names" else sorted((s for s in film["scenes"] + film.get("layers", []) if s["track"] == track), key=lambda s: s["start"])
    out = []
    for x in pieces:
        a, b = (min(end, round(x[k] * stills.FPS)) for k in ("start", "end"))
        if b > a:
            out.append((plain(x.get("name") or x.get("idea") or x.get("text") or LABELS[track])[:40], a, b))
    return out


def frames_of(film: dict) -> int:
    import math

    return math.ceil(film["duration"] * stills.FPS - 1e-6)


def make(project: Path, cut: str, ask: dict) -> None:
    p, film = story.load(project), version(project, cut, ask.get("version"))
    # Titles retimed in the Titles tab are cut where they are drawn.
    film = {**film, "scenes": titles.timed(film["scenes"], p.get("titles"))}
    if missing := unapproved(p, film):
        raise SystemExit(f"Approve every track of version {film['version']} first. Not approved: {', '.join({**LABELS, 'sounds': 'Music and sounds'}.get(t, 'Voice') for t in missing)}.")
    can = story.cuts(p)[cut]["formats"]
    shapes = [f for f in can if f in (ask.get("formats") or can)]
    whole, pack = ask.get("video", True), bool(ask.get("premiere"))
    baked = p.get("sfx") == "baked"  # every graphic brings its own sounds along
    alone = [t for t in tracks(film) if t in (ask.get("tracks") or [])]
    how = ask.get("background") if ask.get("background") in (*CLEAR, "style") else "prores"
    if not shapes or not (whole or pack or alone or ask.get("words")):
        raise SystemExit("Choose what to export first.")
    name, frames = plain(p["name"]), frames_of(film)
    room(len(shapes) * frames / stills.FPS * (2 * bool(whole) + (14 * len(alone) if how == "prores" else 2 * len(alone)) + (20 if pack else 0)))

    home = Path(os.environ["STUDIO_OUTPUT"]) / name if os.environ.get("STUDIO_OUTPUT") else project / "renders"
    home.mkdir(parents=True, exist_ok=True)
    title = f"{name}, version {film['version']}{', 9x16' if cut == 'vertical' else ''}"
    final = next(d for n in range(1, 10000) if not (d := home / (title if n == 1 else f"{title} ({n})")).exists())
    with tempfile.TemporaryDirectory(prefix="studio-export-") as tmp:
        tmp = Path(tmp)
        out, public = tmp / "out", tmp / "public"
        out.mkdir()
        public.mkdir()
        jobs, files, lines = [], [], []
        step(0.01, "Getting the files ready")
        for shape in shapes:
            w, h = stills.SIZES[shape]
            tag = shape.replace(":", "x")
            props = render.stage_media({**films.props_of(project, cut, film, shape, final=True)}, public)
            # A track of its own can have the subtitles even when the video has none.
            props["subtitles"] = props["subtitles"] or "default"

            def add(rel: str, change: dict, *, alpha: str | None = None, span: tuple[int, int] | None = None, rate: str | None = None, here=props, by=tag, sound=False) -> Path:
                file = tmp / f"{len(jobs)}-{by}.json"
                file.write_text(json.dumps({**here, **change}), encoding="utf-8")
                a, b = span or (0, frames)
                jobs.append({"composition": "Story", "props": str(file), "out": str(out / rel), "alpha": alpha, "range": [a, b - 1], "videoBitrate": rate, "sound": sound})
                return out / rel

            if whole:
                shown = [t for t in ORDER if t != "captions" or (p.get("captions") and ask.get("captions", True))]
                # Shorts must stay at or under 10 Mbps. 16:9 is made by quality, not by size.
                add(f"{name} {tag}.mp4", {"only": shown}, rate="8M" if shape == "9:16" else None)
                files.append({"file": f"{name} {tag}.mp4", "what": "video", "shape": shape})
            for t in alone:
                ext = ".mp4" if how == "style" else CLEAR[how]
                rel = f"{name} {tag}, {LABELS[t]}{ext}"
                mine = [e for e in props["effects"] if baked and (sounds.scene_of(film, e) or {}).get("track") == t]
                add(rel, {"only": [t], **films.SILENT, "effects": mine, **({} if how == "style" else {"clear": True})}, alpha=None if how == "style" else how, sound=bool(mine))
                files.append({"file": rel, "what": t, "shape": shape})
            if pack:
                base = f"Premiere/{tag}/Background.mp4"
                add(base, {"only": ["base"], **films.SILENT})
                layers = [("Your recording" if film.get("footage") else "Background", [(base, 0, frames, False, False)])]
                for t in tracks(film):
                    if t == "captions" and not p.get("captions"):
                        continue
                    clips = []
                    for i, (what, a, b) in enumerate(spans(film, t)):
                        rel = f"Premiere/{tag}/{LABELS[t]}/{i + 1:02} {what.strip(' .')}.mov"
                        mine = [e for e in props["effects"] if baked and (s := sounds.scene_of(film, e)) and s["track"] == t and a <= round(s["start"] * stills.FPS) < b]
                        add(rel, {"only": [t], **films.SILENT, "effects": mine, "clear": True}, alpha="prores", span=(a, b), sound=bool(mine))
                        clips.append((rel, a, b - a, True, bool(mine)))
                    layers.append((LABELS[t], clips))
                lines.append((f"{name} {tag}.xml", f"{title}, {tag}", (w, h), layers))
        if jobs:
            draw(jobs, public, tmp)
        step(0.9, "Checking every file")
        for j in jobs:
            verify(Path(j["out"]), j["range"][1] - j["range"][0] + 1, j["alpha"])
        if pack:
            sound = spoken(project, film, out / "Premiere" / "Sound.wav", frames)
            heard = ([("Sound" if film.get("footage") else "Voice", "Premiere/Sound.wav")] if sound else []) + [(n, f"Premiere/{f}") for n, f in sounds.written(project, film, out / "Premiere", frames, [] if baked else sounds.heard(p, film))]
            for rel, label, size, layers in lines:
                (out / rel).write_text(timeline(label, size, frames, layers, heard, final), encoding="utf-8")
                files.append({"file": rel, "what": "premiere", "shape": rel[-9:-4].strip().replace("x", ":")})
        flashes = []
        for i, f in enumerate(f for f in files if f["what"] == "video"):
            step(0.92 + 0.02 * i, "Measuring it for flashes again")
            flashes += [{"shape": f["shape"], "start": a, "end": b} for a, b in films.flashes(out / f["file"])]
        if film["words"] and not p.get("noText"):  # no text on screen: no subtitle files either
            for f in words.written(out, name, film["words"], p.get("punctuation", True) is not False):
                files.append({"file": f, "what": "words", "shape": ""})
        owed = credits(project, p, cut, film)
        if films.unpaid(film):
            notice("The Urdu voice is from OmniVoice. " + models.about("omnivoice")["short"] + ". Credits.txt has the line to publish with it.")
        if owed:
            (out / "Credits.txt").write_text(owed, encoding="utf-8")
            files.append({"file": "Credits.txt", "what": "credits", "shape": ""})
        step(0.98, "Putting it in its folder")
        for f in files:
            f["bytes"] = (out / f["file"]).stat().st_size
        shutil.move(str(out), str(final))
    first = next((f for f in files if f["what"] == "video"), None)
    if first:
        subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-y", "-ss", str(min(2.5, film["duration"] * 0.4)), "-i", str(final / first["file"]), "-frames:v", "1", "-vf", "scale=-2:540", str(project / "thumb.jpg")], check=False)
    listed = read(project / "renders" / "exports.json") or []
    (project / "renders").mkdir(exist_ok=True)
    write(project / "renders" / "exports.json", [*listed, {"at": story.now(), "cut": cut, "version": film["version"], "why": film["why"], "folder": str(final), "files": files, "flashes": flashes, "credits": "must be named" in owed}])
    if flashes:
        notice("The finished video flashes more than three times a second somewhere. See the export page for where, and calm it down before you publish it.")
    result(final)


def room(megabytes: float) -> None:
    where = os.environ.get("STUDIO_OUTPUT") or tempfile.gettempdir()
    free = min(shutil.disk_usage(d).free for d in {where, tempfile.gettempdir()} if Path(d).exists()) / 1e6
    if free < megabytes + 2000:
        raise SystemExit(f"This export can need about {megabytes / 1000 + 2:.0f} GB and {free / 1000:.0f} GB is free. Make room, or export less at once.")


def draw(jobs: list[dict], public: Path, tmp: Path) -> None:
    listed = tmp / "videos.json"
    listed.write_text(json.dumps(jobs), encoding="utf-8")
    job = {"videos": str(listed), "public": str(public), "span": [0.02, 0.9]}
    if subprocess.run([os.environ.get("STUDIO_NODE") or "node", str(render.APP / "render.mjs"), json.dumps(job)], cwd=render.APP, check=False).returncode:
        raise SystemExit("The export could not be drawn. The lines above say why.")


def verify(file: Path, frames: int, alpha: str | None) -> None:
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries", "stream=nb_read_packets,pix_fmt:stream_tags", "-of", "json", str(file)], capture_output=True, text=True, encoding="utf-8")
    s = (json.loads(r.stdout or "{}").get("streams") or [{}])[0]
    if abs(int(s.get("nb_read_packets", 0)) - frames) > 1:
        raise SystemExit(f"{file.name} is not complete: {s.get('nb_read_packets', 0)} of {frames} frames. Nothing was exported. Try again.")
    clear = s.get("pix_fmt", "").startswith("yuva") or {k.lower(): v for k, v in s.get("tags", {}).items()}.get("alpha_mode") == "1"
    if alpha and not clear:
        raise SystemExit(f"{file.name} came out without its transparent background. Nothing was exported.")


def spoken(project: Path, film: dict, out: Path, frames: int) -> int | None:
    """The voice, or the sound of his recording, as a WAV of exactly the length of the video."""
    src = project / film["sound"] if film.get("sound") else project / film["footage"]["file"] if film.get("footage") else None
    if not src:
        return None
    r = subprocess.run(["ffmpeg", "-y", "-v", "error", "-nostdin", "-i", str(src), "-vn", "-ac", "2", "-ar", str(RATE), "-af", f"apad=whole_len={frames * RATE // stills.FPS}", "-c:a", "pcm_s16le", "-t", f"{frames / stills.FPS:.6f}", str(out)], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"The sound could not be written: {r.stderr.strip()[-300:]}")
    return frames


def timeline(name: str, size: tuple[int, int], frames: int, layers, heard: list[tuple[str, str]], folder: Path) -> str:
    """A Final Cut Pro 7 XML, the timeline format Premiere imports: one video track per track of the video, every graphic a clip at its place."""
    fps = Fraction(stills.FPS)
    rate = f"<rate><timebase>{fps}</timebase><ntsc>FALSE</ntsc></rate>"
    px = f"<width>{size[0]}</width><height>{size[1]}</height><pixelaspectratio>square</pixelaspectratio>"
    n = 0

    def file(rel: str, long: int, media: str) -> str:
        url = "file://localhost/" + quote(str(folder / rel).replace("\\", "/"), safe="/")
        return f'<file id="file-{n}"><name>{escape(Path(rel).name)}</name><pathurl>{escape(url)}</pathurl>{rate}<duration>{long}</duration><media>{media}</media></file>'

    wave = f"<audio><samplecharacteristics><depth>16</depth><samplerate>{RATE}</samplerate></samplecharacteristics><channelcount>2</channelcount></audio>"
    video, with_sound = [], []
    for track, (label, clips) in enumerate(layers, 1):
        items = []
        for rel, start, long, alpha, sounds_too in clips:
            n += 1
            media = f"<video><samplecharacteristics>{rate}{px}</samplecharacteristics></video>"
            links = ""
            if sounds_too:
                media += wave
                with_sound.append((n, rel, start, long))
                both = [("video", f"clip-{n}", track, len(items) + 1), ("audio", f"clip-{n}-1", 1, len(with_sound)), ("audio", f"clip-{n}-2", 2, len(with_sound))]
                links = "".join(f"<link><linkclipref>{ref}</linkclipref><mediatype>{kind}</mediatype><trackindex>{on}</trackindex><clipindex>{at}</clipindex></link>" for kind, ref, on, at in both)
            items.append(f'<clipitem id="clip-{n}"><name>{escape(Path(rel).stem)}</name><enabled>TRUE</enabled><duration>{long}</duration>{rate}<start>{start}</start><end>{start + long}</end><in>0</in><out>{long}</out>'
                         f"{'<alphatype>straight</alphatype>' if alpha else ''}{file(rel, long, media)}<sourcetrack><mediatype>video</mediatype></sourcetrack>{links}</clipitem>")
        video.append(f'<track MZ.TrackName="{escape(label, {chr(34): "&quot;"})}">{"".join(items)}<enabled>TRUE</enabled><locked>FALSE</locked></track>')
    audio = []
    # The sounds inside the graphics: two tracks, left and right, each piece linked to its graphic.
    for side in (1, 2) if with_sound else ():
        pieces = []
        for at, (m, rel, start, long) in enumerate(with_sound, 1):
            refs = "".join(f"<link><linkclipref>clip-{m}-{c}</linkclipref><mediatype>audio</mediatype><trackindex>{c}</trackindex><clipindex>{at}</clipindex></link>" for c in (1, 2))
            pieces.append(f'<clipitem id="clip-{m}-{side}"><name>{escape(Path(rel).stem)}</name><enabled>TRUE</enabled><duration>{long}</duration>{rate}<start>{start}</start><end>{start + long}</end><in>0</in><out>{long}</out>'
                          f'<file id="file-{m}"/><sourcetrack><mediatype>audio</mediatype><trackindex>{side}</trackindex></sourcetrack><link><linkclipref>clip-{m}</linkclipref><mediatype>video</mediatype></link>{refs}</clipitem>')
        audio.append(f'<track MZ.TrackName="Sounds of the graphics">{"".join(pieces)}<enabled>TRUE</enabled><locked>FALSE</locked><outputchannelindex>{side}</outputchannelindex></track>')
    first = len(audio)
    for k, (label, rel) in enumerate(heard):  # two linked tracks each: left and right
        n += 1
        sides = (first + 2 * k + 1, first + 2 * k + 2)
        links = "".join(f"<link><linkclipref>sound-{c}</linkclipref><mediatype>audio</mediatype><trackindex>{c}</trackindex><clipindex>1</clipindex><groupindex>{k + 1}</groupindex></link>" for c in sides)
        for side, c in enumerate(sides, 1):
            audio.append(f'<track MZ.TrackName="{escape(label)}"><clipitem id="sound-{c}"><name>{escape(label)}</name><enabled>TRUE</enabled><duration>{frames}</duration>{rate}<start>0</start><end>{frames}</end><in>0</in><out>{frames}</out>'
                         f'{file(rel, frames, wave) if side == 1 else f"""<file id="file-{n}"/>"""}<sourcetrack><mediatype>audio</mediatype><trackindex>{side}</trackindex></sourcetrack>{links}</clipitem>'
                         f"<enabled>TRUE</enabled><locked>FALSE</locked><outputchannelindex>{side}</outputchannelindex></track>")
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE xmeml>\n<xmeml version="4">'
            f'<sequence id="sequence-1"><name>{escape(name)}</name><duration>{frames}</duration>{rate}<timecode>{rate}<string>00:00:00:00</string><frame>0</frame><displayformat>NDF</displayformat></timecode>'
            f"<media><video><format><samplecharacteristics>{rate}{px}<fielddominance>none</fielddominance></samplecharacteristics></format>{''.join(video)}</video>"
            f"<audio><numOutputChannels>2</numOutputChannels><format><samplecharacteristics><depth>16</depth><samplerate>{RATE}</samplerate></samplecharacteristics></format>{''.join(audio)}</audio></media></sequence></xmeml>\n")


def credits(project: Path, p: dict, cut: str, film: dict) -> str:
    """Who made the pictures and where the facts come from, ready for the description. Never a path on his PC."""
    media = {m["file"]: m for m in read(project / "assets" / "media.json") or []}
    must, others = [], []
    for s in film["scenes"] + film.get("layers", []):
        for x in render.pictures(s["props"]):
            m = media.get(x.get("src"))
            link, licence = (str((m or {}).get(k) or "").strip() for k in ("link", "licence"))
            if not (link or licence):
                continue
            line = f"- {x.get('search') or x.get('caption') or 'Picture'}" + "".join(f", {v}" for v in (licence, link) if v)
            # CC BY and its relatives ask for a name. CC0 and the free sites do not.
            into = must if re.search(r"\b(CC[ -]?)?BY\b", licence) else others
            if line not in must + others:
                into.append(line)
    used = {f for part in (read(story.path(project, "script", cut)) or {}).get("sections", []) for ln in part["lines"] for f in ln.get("facts", [])}
    facts = []
    for f in (read(project / "research" / "research.json") or {}).get("facts", []):
        line = "- " + ", ".join(str(v) for v in (f.get("publisher") or f.get("source"), f.get("date"), f.get("url")) if v)
        if f["id"] in used and len(line) > 2 and line not in facts:
            facts.append(line)
    if films.unpaid(film):
        must.insert(0, f"- {models.about('omnivoice')['credit']}")
    parts = [("What must be named", must), ("Other pictures, clips and pages", others), ("Sources of the facts", facts)]
    return "\n\n".join(f"{head}\n" + "\n".join(rows) for head, rows in parts if rows) + ("\n" if must or others or facts else "")


def social(project: Path, cut: str, ask: dict) -> None:
    from . import social as posts

    posts.make(project, cut, ask)


STEPS = {"export": make, "social": social}
