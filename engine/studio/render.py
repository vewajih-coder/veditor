"""Render a project.json with the Remotion app and copy media into the project's build folder."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path

from . import looks

APP = Path(__file__).resolve().parents[1]  # engine/


def pictures(props) -> list[dict]:
    """Every part of a scene that shows a picture, a clip or a web page. The same rule as slots() in src/story/slots.ts."""
    if isinstance(props, list):
        return [s for x in props for s in pictures(x)]
    if not isinstance(props, dict):
        return []
    return [props] * any(isinstance(props.get(k), str) for k in ("search", "url", "src")) + [s for v in props.values() for s in pictures(v)]


def stage_media(project: dict, public: Path) -> dict:
    """Copy local files the project uses into its own public folder and rewrite the paths.
    Each project has its own, so a render never carries another project's media."""
    dest = public / "media"
    dest.mkdir(parents=True, exist_ok=True)
    if (APP / "public" / "fonts").is_dir() and not (public / "fonts").exists():
        shutil.copytree(APP / "public" / "fonts", public / "fonts")

    def fix(p):
        if not p or str(p).startswith(("http", "data:", "art:")):
            return p
        if not Path(p).exists():
            # Already in public/ (e.g. demo/card1.jpg): keep. Anything else the plan asked for but
            # you have not supplied yet becomes "" so it renders as a labelled placeholder
            # instead of stopping the render with a 404.
            return p if (public / str(p).lstrip("/")).exists() else ""
        target = dest / Path(p).name
        if target.is_symlink():  # older runs: Remotion's bundler does not follow symlinks
            target.unlink()
        if not target.exists() or target.stat().st_size != Path(p).stat().st_size:
            # A real copy: Remotion copies public/ into its bundle and skips symlinks, and a copy
            # can never write back into the original footage.
            shutil.copy2(p, target)
        return f"media/{Path(p).name}"

    for k in ("voice", "music", "video", "subject", "urdu"):
        if project.get(k):
            project[k] = fix(project[k])
    for x in [project.get("bed"), *(project.get("effects") or [])]:
        if x:
            x["file"] = fix(x["file"])
    if project.get("footage"):
        # Can be many gigabytes, and is only read: a second name for the same file where the drive allows it.
        src = Path(project["footage"]["src"])
        target = dest / f"footage-{src.name}"
        if not target.exists():
            try:
                os.link(src, target)
            except OSError:
                shutil.copy2(src, target)
        project["footage"]["src"] = f"media/{target.name}"
    if isinstance(project.get("theme"), dict):
        for font in project["theme"].get("fontFiles", []):
            font["file"] = fix(font["file"])
    for font in [project["subtitles"].get("font") or {}] if isinstance(project.get("subtitles"), dict) else []:
        if font.get("file"):
            font["file"] = fix(font["file"])
    for s in project.get("scenes", []) + project.get("layers", []):
        for x in pictures(s["props"]):
            if x.get("src"):
                x["src"] = fix(x["src"])
    for c in project.get("clips", []) + project.get("screens", []) + project.get("segments", []):
        c["src"] = fix(c.get("src"))
    for o in project.get("overlays", []):
        pr = o.get("props", {})
        for key in ("src", "media", "qr"):
            if key in pr:
                pr[key] = fix(pr[key])
        for listkey in ("items",):
            if isinstance(pr.get(listkey), list):
                pr[listkey] = [fix(x) if isinstance(x, str) else ({**x, "media": fix(x.get("media"))} if isinstance(x, dict) and "media" in x else x) for x in pr[listkey]]
    return project


def render(project_path: Path, out_mp4: Path, scale: float = 1.0, concurrency: int | None = None, *,
           span: tuple[float, float] = (0.0, 1.0), thumb: Path | None = None, video_bitrate: str | None = None) -> None:
    """Render through render.mjs, which reports progress inside `span` of the whole task."""
    project_path, out_mp4 = project_path.resolve(), out_mp4.resolve()
    project = json.loads(project_path.read_text(encoding="utf-8"))
    comp = {"talking-head": "TalkingHead", "reel": "Reel"}.get(project.get("mode"), "Explainer")
    if comp == "Reel":
        video_bitrate = video_bitrate or "8M"  # shorts must stay at or under 10 Mbps (lesson 04)
    if project.get("theme"):
        project["theme"] = looks.saved(project["theme"])
    public = project_path.parent / "public"
    staged = project_path.with_name(project_path.stem + ".staged.json")
    staged.write_text(json.dumps(stage_media(project, public)), encoding="utf-8")
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
    job = {"composition": comp, "props": str(staged), "public": str(public), "out": str(out_mp4), "scale": scale,
           "concurrency": concurrency, "videoBitrate": video_bitrate, "span": list(span), "thumb": str(thumb.resolve()) if thumb else None}
    ok = subprocess.run([os.environ.get("STUDIO_NODE") or "node", str(APP / "render.mjs"), json.dumps(job)], cwd=APP, check=False).returncode == 0
    if not ok:
        raise SystemExit("The render failed. The lines above say why.")
