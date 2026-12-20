"""Sound effects made with earshot and checked with sfxwright. Runs with its own packages (see optional.py).
One JSON request per line on stdin: {"words", "seconds"?, "sound"?, "seed", "loud", "out"}. One JSON answer per line on stdout:
{"id", "seconds", "peak", "flags", "unsure"}. Everything is calculated here: no model, no recording and no internet."""
import json
import os
import subprocess
import sys
from pathlib import Path

answers = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)  # what the packages print must not end up between the answers
SFX = Path(sys.prefix).parent / "sfxwright" / "sfx.py"


def checked(file: str) -> list[str]:
    """What sfxwright finds wrong with it: clicks, clipping, a cut end, silence."""
    r = subprocess.run([sys.executable, str(SFX), "check", file, "--json"], capture_output=True, text=True, encoding="utf-8")
    got = json.loads(r.stdout)
    rows = got if isinstance(got, list) else got.get("files") or got.get("results") or [got]
    return [str(f.get("flag") or f.get("code") or f) if isinstance(f, dict) else str(f) for row in rows for f in row.get("flags", [])]


def main():
    import soundfile as sf
    from earshot.make import make

    for line in sys.stdin:
        try:
            r = json.loads(line)
            got = make(r.get("words"), r["out"], sound=r.get("sound") or None, seed=int(r.get("seed") or 0), lufs=r.get("loud"), loop=False, **({"dur": float(r["seconds"])} if r.get("seconds") else {}))
            take = got["takes"][0]
            flags = [str(w.get("code", w) if isinstance(w, dict) else w) for w in (take.get("checks") or {}).get("warnings", [])] + checked(r["out"])
            answer = {"id": got["sound"], "seconds": round(sf.info(r["out"]).duration, 3), "peak": take.get("peak_s", 0), "flags": flags, "unsure": got.get("unknown") or []}
        except Exception as e:
            answer = {"error": f"{type(e).__name__}: {e}"}
        answers.write(json.dumps(answer) + "\n")
        answers.flush()


main()
