"""Sound effects made with earshot and checked with sfxwright. Runs with its own packages (see optional.py).
One JSON request per line on stdin: {"words", "seconds"?, "sound"?, "seed", "loud", "out", "listen"?}. One JSON answer per line on stdout:
{"id", "seconds", "peak", "flags", "unsure", "heard"?}. Every sound is calculated here: no recording and no internet.
With the optional models CLAP and AST there, "listen" makes three takes, keeps the one that fits its words best, and says what it is heard as."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

SFX = Path(sys.prefix).parent / "sfxwright" / "sfx.py"


def checked(file: str) -> list[str]:
    """What sfxwright finds wrong with it: clicks, clipping, a cut end, silence."""
    r = subprocess.run([sys.executable, str(SFX), "check", file, "--json"], capture_output=True, text=True, encoding="utf-8")
    got = json.loads(r.stdout)
    rows = got if isinstance(got, list) else got.get("files") or got.get("results") or [got]
    return [str(f.get("flag") or f.get("code") or f) if isinstance(f, dict) else str(f) for row in rows for f in row.get("flags", [])]


# Nobody wants these in an explainer unless he asked for them.
NEVER = {"Speech": "speech|voice|talk", "Screaming": "scream", "Gunshot, gunfire": "gun|shot", "Machine gun": "gun", "Explosion": "explo|boom|blast|impact|hit", "Siren": "siren|alarm", "Smoke detector, smoke alarm": "alarm|beep"}


def listened(words: str, files: list[str]) -> tuple[int, list[str], list[str]]:
    """The take that fits the words best, what it is heard as, and what is wrong with that."""
    best, heard, flags = 0, [], []
    if len(files) > 1 and os.environ.get("EARSHOT_CLAP"):
        from earshot.models import clap

        c = clap.get()
        text = c.embed_text([words])[0]
        best = max(range(len(files)), key=lambda i: float(c.embed_file(files[i]) @ text))
    if os.environ.get("EARSHOT_AST"):
        from earshot.models import ast

        top = ast.get().top_file(files[best], k=3)
        heard = [f"{label} {round(p * 100)}%" for label, p in top]
        flags = [f"heard as {label}" for label, p in top if p > 0.5 and label in NEVER and not re.search(NEVER[label], words, re.I)]
    return best, heard, flags


def main():
    answers = os.fdopen(os.dup(1), "w", encoding="utf-8")
    os.dup2(2, 1)  # what the packages print must not end up between the answers
    import soundfile as sf
    from earshot.make import make

    for line in sys.stdin:
        try:
            r = json.loads(line)
            ears = r.get("listen") and (os.environ.get("EARSHOT_CLAP") or os.environ.get("EARSHOT_AST"))
            takes = 3 if ears and os.environ.get("EARSHOT_CLAP") else 1
            with tempfile.TemporaryDirectory() as t:
                files, made = [str(Path(t) / f"{i}.wav") for i in range(takes)], []
                for i, f in enumerate(files):
                    made.append(make(r.get("words"), f, sound=r.get("sound") or None, seed=int(r.get("seed") or 0) + 100 * i, lufs=r.get("loud"), loop=False, **({"dur": float(r["seconds"])} if r.get("seconds") else {})))
                best, heard, odd = listened(str(r.get("words") or ""), files) if ears else (0, [], [])
                shutil.copyfile(files[best], r["out"])
            got = made[best]
            take = got["takes"][0]
            flags = [str(w.get("code", w) if isinstance(w, dict) else w) for w in (take.get("checks") or {}).get("warnings", [])] + checked(r["out"]) + odd
            answer = {"id": got["sound"], "seconds": round(sf.info(r["out"]).duration, 3), "peak": take.get("peak_s", 0), "flags": flags, "unsure": got.get("unknown") or [], "heard": heard}
        except Exception as e:
            answer = {"error": f"{type(e).__name__}: {e}"}
        answers.write(json.dumps(answer) + "\n")
        answers.flush()


if __name__ == "__main__":
    main()
