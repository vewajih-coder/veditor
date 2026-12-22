"""Command line for the whole system.

  python -m studio faceless "How noise-cancelling headphones work" --voice kokoro
  python -m studio talking-head D:/footage/raw.mp4 --logo "My Channel"
  python -m studio render runs/<name>/project.json
  python -m studio transcribe D:/footage/raw.mp4
  python -m studio import-presets          (Auto Editor looks -> ae-* themes)

Each run gets a folder under runs/. Steps whose output already exists are skipped, so you can
edit research.json, script.json or project.json by hand and run the command again.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def run_dir(name: str, given: str | None) -> Path:
    if given:
        d = Path(given)
    else:
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")[:40]
        d = ROOT / "runs" / f"{dt.date.today():%Y%m%d}-{slug}"
    d.mkdir(parents=True, exist_ok=True)
    return d


def load_or(path: Path, make):
    if path.exists():
        print(f"  using existing {path.name}")
        return json.loads(path.read_text())
    return make()


def cmd_faceless(a):
    from . import faceless, package, render

    out = run_dir(a.topic, a.run)
    print(f"Run folder: {out}")
    print("1/5 research (web search)…")
    res = load_or(out / "research.json", lambda: faceless.research(a.topic, out))
    print("2/5 script…")
    scr = load_or(out / "script.json", lambda: faceless.script(a.topic, res, out, a.minutes))
    print("3/5 voice…")
    tim_path = out / "timings.json"
    if tim_path.exists():
        timings = json.loads(tim_path.read_text())
    else:
        from . import tts

        from .voices import resolve

        a.ref, a.ref_text = resolve(a.ref, a.ref_text)
        kw = {"kokoro": {"voice": a.kokoro_voice}, "chatterbox": {"ref": a.ref}, "qwen3": {"ref": a.ref, "ref_text": a.ref_text}}[a.voice]
        timings = tts.narrate(tts.load(a.voice, **kw), faceless.script_lines(scr), out / "voice.wav")
        tim_path.write_text(json.dumps(timings, indent=1))
    print("4/5 visual plan…")
    load_or(out / "project.json", lambda: faceless.plan(timings, res, a.theme, out, str(out / "voice.wav")))
    print("5/5 packaging…")
    text = "\n".join(t["text"] for t in timings)
    load_or(out / "package.json", lambda: package.package(text, [], res.get("facts", []), out, ai_voice=True))
    print(f"Plan ready: {out / 'project.json'}. Add footage files for each clip 'label', set their 'src', then render.")
    if a.render:
        render.render(out / "project.json", out / "video.mp4", a.scale)


def cmd_talking_head(a):
    from . import autocut, package, render, talking_head, transcribe

    src = str(Path(a.video).resolve())
    out = run_dir(Path(a.video).stem, a.run)
    print(f"Run folder: {out}")
    print("1/4 transcribe (Whisper, word timings)…")
    words = load_or(out / "words.json", lambda: _save(out / "words.json", transcribe.transcribe(src, a.whisper)))
    (out / "raw.srt").write_text(transcribe.to_srt(words))
    print("2/4 auto-cut (pauses, bad takes)…")
    if (out / "cut.json").exists():
        cut = json.loads((out / "cut.json").read_text())
    else:
        segs, retimed, dropped = autocut.cut(words, src, use_llm=not a.no_take_check)
        cut = {"segments": segs, "words": retimed, "dropped_sentences": dropped}
        _save(out / "cut.json", cut)
    kept = sum(s["out"] - s["in"] for s in cut["segments"])
    print(f"  {len(cut['segments'])} segments, {kept:.1f}s kept of {words[-1]['end']:.1f}s")
    (out / "cut.srt").write_text(transcribe.to_srt(cut["words"]))
    print("3/4 layout + graphics plan…")
    project = load_or(out / "project.json", lambda: talking_head.plan(cut["words"], cut["segments"], a.theme, out, a.logo, a.notes or ""))
    print("4/4 packaging…")
    chapters = json.loads((out / "chapters.json").read_text()) if (out / "chapters.json").exists() else []
    text = " ".join(w["word"] for w in cut["words"])
    load_or(out / "package.json", lambda: package.package(text, chapters, [], out, ai_voice=False))
    needs = json.loads((out / "needs.json").read_text()) if (out / "needs.json").exists() else []
    if needs:
        print(f"  The plan asks for {len(needs)} media files (see needs.json). Missing files render as placeholders.")
    if a.render:
        render.render(out / "project.json", out / "video.mp4", a.scale)
    return project


def cmd_reels(a):
    from . import reels, transcribe

    src = str(Path(a.video).resolve())
    out = run_dir(Path(a.video).stem + "-reels", a.run)
    print(f"Run folder: {out}")
    print("1/3 transcribe (always, lesson 14)…")
    words = json.loads(Path(a.words).read_text()) if a.words else load_or(out / "words.json", lambda: _save(out / "words.json", transcribe.transcribe(src, a.whisper)))
    (out / "raw.srt").write_text(transcribe.to_srt(words), encoding="utf-8")
    script = Path(a.script).read_text(encoding="utf-8") if a.script else None
    segments = json.loads(Path(a.segments).read_text()) if a.segments else None
    if not script and not segments:
        raise SystemExit("Give --script (with [SHORT: Title] ... [/SHORT] markers) or --segments seg.json")
    print(f"2/3 cut, proof, check and plan (style level {a.level})…")
    res = reels.make(src, out, script=script, segments=segments, words_all=words, level=[int(x) for x in a.level.split(',')], theme=a.theme, cta=a.cta,
                     focus_x=a.focus_x, use_llm=not a.no_llm, render=a.render, guides=a.guides,
                     only=[int(x) for x in a.only.split(',')] if a.only else None)
    print(f"3/3 done: {len(res)} reels in {out}")


def cmd_reel_check(a):
    from . import qa

    print(qa.report(qa.check_short_file(Path(a.file))))


def cmd_qa(a):
    from . import qa

    p = json.loads(Path(a.project).read_text())
    from .render import APP  # noqa: F401
    total = p.get("duration") or max([o["end"] for o in p.get("overlays", [])] + [sum(s["out"] - s["in"] for s in p.get("segments", []))] + [1])
    print(qa.report(qa.check_project(p, total, short=p.get("mode") == "reel")))


def cmd_render(a):
    from . import render

    p = Path(a.project)
    render.render(p, Path(a.out) if a.out else p.with_name("video.mp4"), a.scale)


def cmd_transcribe(a):
    from . import transcribe

    words = transcribe.transcribe(a.media, a.whisper)
    base = Path(a.media).with_suffix("")
    _save(base.with_suffix(".words.json"), words)
    base.with_suffix(".srt").write_text(transcribe.to_srt(words))
    print(f"Wrote {base}.words.json and {base}.srt")


def cmd_import_presets(a):
    from . import presets

    out = presets.write()
    names = ", ".join(t["name"] for t in presets.build())
    print(f"Wrote {out}")
    print(f"Themes: {names}")


def cmd_voice_add(a):
    from . import voices

    d = voices.add(a.name, a.recording, a.text, a.line)
    print(f"Voice '{a.name}' saved in {d}. Use it with: --voice qwen3 --ref {a.name}")


def cmd_voice_say(a):
    from . import voices

    voices.say(a.name, a.line)


def cmd_sample(a):
    from . import sample

    sample.make(Path(a.script), Path(a.out), a.theme, a.kokoro_voice, a.scale)


def cmd_voice_sample(a):
    from . import sample

    sample.voice(a.voice, Path(a.out))


def cmd_head(a):
    from . import head
    project = Path(a.project)
    {"add": lambda: head.add(project, Path(a.file)), "prepare": lambda: head.prepare(project), "transcript": lambda: head.transcript(project),
     "takes": lambda: head.takes(project), "render": lambda: head.render(project)}[a.step]()


def cmd_fetch_model(a):
    from . import models

    models.fetch(a.name)


def _save(path: Path, data):
    path.write_text(json.dumps(data, indent=1))
    return data


def main():
    ap = argparse.ArgumentParser(prog="studio", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    f = sub.add_parser("faceless", help="topic -> narrated explainer")
    f.add_argument("topic")
    f.add_argument("--theme", default="amber-night")
    f.add_argument("--minutes", type=float, default=8)
    f.add_argument("--voice", choices=["kokoro", "chatterbox", "qwen3"], default="kokoro")
    f.add_argument("--kokoro-voice", default="am_michael")
    f.add_argument("--ref", help="voice profile name from voices/ (e.g. me), or a reference clip (chatterbox/qwen3)")
    f.add_argument("--ref-text", help="transcript of the reference clip (qwen3)")
    f.set_defaults(fn=cmd_faceless)

    t = sub.add_parser("talking-head", help="raw face-cam recording -> edited video")
    t.add_argument("video")
    t.add_argument("--theme", default="studio-gold")
    t.add_argument("--logo")
    t.add_argument("--notes", help="anything the editor should know (links, products, tone)")
    t.add_argument("--whisper", default="large-v3")
    t.add_argument("--no-take-check", action="store_true", help="only remove pauses, keep every take")
    t.set_defaults(fn=cmd_talking_head)

    for p in (f, t):
        p.add_argument("--run", help="run folder (default runs/<date>-<name>)")
        p.add_argument("--render", action="store_true", help="render video.mp4 at the end")
        p.add_argument("--scale", type=float, default=1.0)

    rl = sub.add_parser("reels", help="long-form recording + script -> 9:16 reels")
    rl.add_argument("video")
    rl.add_argument("--script", help="script with [SHORT: Title] ... [/SHORT] markers around each pre-written reel")
    rl.add_argument("--segments", help='or JSON [{"title", "start", "end"}] in source seconds')
    rl.add_argument("--words", help="reuse a words.json transcript")
    rl.add_argument("--level", default="1", help="1 native, 2 stylized, 3 heavy (reel style guide); '1,2,3' gives reel 1 level 1, reel 2 level 2...")
    rl.add_argument("--only", help="comma list of reel numbers to make, e.g. 1,3")
    rl.add_argument("--theme", default="amber-night")
    rl.add_argument("--cta", help="the client's CTA for the social caption (use on 20-40%% of reels)")
    rl.add_argument("--focus-x", type=float, default=0.5, help="0-1, where the speaker sits across the 16:9 frame")
    rl.add_argument("--no-llm", action="store_true", help="skip Claude's hook check and copy")
    rl.add_argument("--guides", action="store_true", help="draw the safe zone (preview renders only)")
    rl.add_argument("--render", action="store_true")
    rl.add_argument("--run")
    rl.add_argument("--whisper", default="large-v3")
    rl.set_defaults(fn=cmd_reels)
    rc = sub.add_parser("reel-check", help="check a finished short against the export specs")
    rc.add_argument("file")
    rc.set_defaults(fn=cmd_reel_check)
    q = sub.add_parser("qa", help="re-engagement spacing check of a project.json (7-15 s longform, 3-5 s shorts)")
    q.add_argument("project")
    q.set_defaults(fn=cmd_qa)
    r = sub.add_parser("render", help="render a project.json")
    r.add_argument("project")
    r.add_argument("--out")
    r.add_argument("--scale", type=float, default=1.0)
    r.set_defaults(fn=cmd_render)

    tr = sub.add_parser("transcribe", help="word-level transcript + SRT for any recording")
    tr.add_argument("media")
    tr.add_argument("--whisper", default="large-v3")
    tr.set_defaults(fn=cmd_transcribe)

    wo = sub.add_parser("words", help="the app's Transcribe page: write a recording down word by word")
    wo.add_argument("request", help="json, see studio/words.py")
    wo.set_defaults(fn=lambda a: __import__("studio.words", fromlist=["transcribe_page"]).transcribe_page(Path(a.request)))
    wf = sub.add_parser("words-files", help="write the .srt, .vtt and .txt of a transcript again")
    wf.add_argument("folder")
    wf.set_defaults(fn=lambda a: __import__("studio.words", fromlist=["files"]).files(Path(a.folder)))

    ip = sub.add_parser("import-presets", help="turn ../presets/*.json (Auto Editor looks) into ae-* themes")
    ip.set_defaults(fn=cmd_import_presets)

    va = sub.add_parser("voice-add", help="make a cloned-voice profile from your own recording (Qwen3-TTS)")
    va.add_argument("name")
    va.add_argument("recording", help="10-20 s of you talking: wav, mp3, m4a or a video")
    va.add_argument("--text", help="exactly what you say in it (default: Whisper writes it)")
    va.add_argument("--line", help="test sentence to say in the new voice")
    va.set_defaults(fn=cmd_voice_add)

    vc = sub.add_parser("clone", help="make a cloned voice for the app from a request file")
    vc.add_argument("request", help="json: {id, name, parts: [{file, text?}]}")
    vc.set_defaults(fn=lambda a: __import__("studio.voices", fromlist=["clone"]).clone(Path(a.request)))

    ei = sub.add_parser("engine-install", help="download an optional engine into its own folder")
    ei.add_argument("name")
    ei.add_argument("size", type=float, help="gigabytes, for the progress bar")
    ei.set_defaults(fn=lambda a: __import__("studio.optional", fromlist=["install"]).install(a.name, a.size))

    ve = sub.add_parser("voice-export", help="save a voice as one file")
    ve.add_argument("name")
    ve.add_argument("to")
    ve.set_defaults(fn=lambda a: __import__("studio.voices", fromlist=["export"]).export(a.name, Path(a.to)))
    vi = sub.add_parser("voice-import", help="add a voice from such a file")
    vi.add_argument("file")
    vi.set_defaults(fn=lambda a: __import__("studio.voices", fromlist=["bring"]).bring(Path(a.file)))
    hw = sub.add_parser("voice-hear", help="hear a voice in a way of speaking (JSON, or null for as it is)")
    hw.add_argument("voice")
    hw.add_argument("way")
    hw.add_argument("out")
    hw.add_argument("--urdu", action="store_true")
    hw.set_defaults(fn=lambda a: __import__("studio.voices", fromlist=["hear_way"]).hear_way(a.voice, a.way, Path(a.out), a.urdu))
    rw = sub.add_parser("voice-way", help="keep a recording of one way of speaking, from a request file")
    rw.add_argument("request")
    rw.set_defaults(fn=lambda a: __import__("studio.voices", fromlist=["record_way"]).record_way(Path(a.request)))
    vs = sub.add_parser("voice-say", help="say a line in a saved voice")
    vs.add_argument("name")
    vs.add_argument("line")
    vs.set_defaults(fn=cmd_voice_say)

    sm = sub.add_parser("sample", help="make a short test video from a samples/*.json script (voice + graphics, no Claude)")
    sm.add_argument("script")
    sm.add_argument("--out", required=True, help="project folder to write into")
    sm.add_argument("--theme")
    sm.add_argument("--kokoro-voice", default="am_michael")
    sm.add_argument("--scale", type=float, default=1.0)
    sm.set_defaults(fn=cmd_sample)

    vp = sub.add_parser("voice-sample", help="one sentence in a built-in Kokoro voice")
    vp.add_argument("voice")
    vp.add_argument("--out", required=True)
    vp.set_defaults(fn=cmd_voice_sample)

    hd = sub.add_parser("head", help="one step of the app's Talking head page")
    hd.add_argument("step", choices=["add", "prepare", "transcript", "takes", "render"])
    hd.add_argument("project")
    hd.add_argument("file", nargs="?")
    hd.set_defaults(fn=cmd_head)
    st = sub.add_parser("story", help="one step of the app's Research, Script and Storyboard pages")
    st.add_argument("step", choices=["take", "research", "dig", "script", "section", "check", "board", "redo", "pictures", "suggest", "match", "page", "film", "voice", "sounds", "revise", "look", "flash", "export", "social", "change", "analyze", "approve", "make", "newanim"])
    st.add_argument("project")
    st.add_argument("cut", choices=["main", "vertical", "both"], nargs="?", default="main")
    st.set_defaults(fn=lambda a: __import__("studio.story", fromlist=["run"]).run(Path(a.project), a.step, a.cut))
    md = sub.add_parser("made", help="make a new animation for My animations, or delete one")
    md.add_argument("request", help="json file: {about, line, seconds, tall, look, reference, note, id} or {delete: id}")
    md.set_defaults(fn=lambda a: (lambda m, r: m.delete(r["delete"]) if r.get("delete") else m.run(r))(__import__("studio.made", fromlist=["run"]), json.loads(Path(a.request).read_text(encoding="utf-8"))))
    lb = sub.add_parser("library", help="index his media library: small pictures and descriptions, only new or changed files")
    lb.add_argument("data", help="the index folder, in the app's own data folder")
    lb.add_argument("roots", nargs="*")
    lb.set_defaults(fn=lambda a: __import__("studio.library", fromlist=["run"]).run(a.data, a.roots))
    lk = sub.add_parser("look-ask", help="make or change a look from a description")
    lk.add_argument("request", help="json: {look, ask}")
    lk.set_defaults(fn=lambda a: __import__("studio.looks", fromlist=["ask"]).ask(Path(a.request)))
    sh = sub.add_parser("scene-sheet", help="a picture of every graphic in one look")
    sh.add_argument("--out", required=True)
    sh.add_argument("--theme")
    sh.add_argument("--formats", default="16:9,9:16")
    sh.add_argument("--only", help="comma list of scene types")
    sh.set_defaults(fn=lambda a: __import__("studio.stills", fromlist=["sheet"]).sheet(Path(a.out), a.theme, a.formats.split(","), a.only))
    fm = sub.add_parser("fetch-model", help="download a speech or voice model")
    fm.add_argument("name", choices=["whisper", "kokoro", "qwen3"])
    fm.set_defaults(fn=cmd_fetch_model)

    a = ap.parse_args()
    try:
        a.fn(a)
    except Exception as e:
        # A library that wanted to go online anyway. The details stay in the log, the app shows plain words.
        if type(e).__name__ == "Unreadable":
            raise SystemExit(str(e))
        if type(e).__name__ not in ("OfflineModeIsEnabled", "LocalEntryNotFoundError"):
            raise
        import traceback

        traceback.print_exc()
        raise SystemExit("A file of a model is missing on this PC. Switch Offline mode off in Settings, Models, then try again.")


if __name__ == "__main__":
    main()
