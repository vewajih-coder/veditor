"""Looks he saved in the app: STUDIO_LOOKS/<id>/look.json, with font files in STUDIO_LOOKS/fonts."""
from __future__ import annotations

import json
import os
import re
from pathlib import Path


def saved(theme):
    """The finished theme of a saved look, or of a built-in look he changed. Anything else comes back as it is."""
    root = os.environ.get("STUDIO_LOOKS")
    if not root or not isinstance(theme, str) or not re.fullmatch(r"[a-z0-9-]+", theme):
        return theme
    f = Path(root) / theme / "look.json"
    if not f.is_file():
        if theme.startswith("my-"):
            raise SystemExit("The look this project uses was deleted. Choose another one in the Brief.")
        return theme
    t = json.loads(f.read_text(encoding="utf-8"))["theme"]
    for font in t.get("fontFiles", []):
        path = Path(root) / "fonts" / Path(font["file"]).name
        if not path.is_file():
            raise SystemExit(f"The font file {path.name} of this look is missing. Open the look and choose the font again.")
        font["file"] = str(path)
    return t


def motion_rules() -> str:
    """House rules for movement, flashing and facts, added to every prompt that plans graphics."""
    return (Path(__file__).resolve().parents[1] / "rules" / "motion.md").read_text(encoding="utf-8")
