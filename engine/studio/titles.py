"""The times of the Titles track as the Titles tab set them. The same rule as applyTitles() in src/story/titleset.ts,
so the pieces of an export start and end where the titles are drawn. Everything else of a title is drawn by the engine."""

LEAST = 1.0  # shortest time a title stays, in seconds


def _num(v) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def timed(scenes: list[dict], titles: dict | None) -> list[dict]:
    """The scenes, with each title at its own times and never over the title before it. The list given is not changed."""
    each = (titles or {}).get("each") or {}
    out = [dict(s) for s in scenes]
    mine = []
    for s in out:
        if s.get("type") != "title":
            continue
        e = each.get(s.get("id") or "") or {}
        start = _num(e.get("start"))
        start = start if start is not None and start >= 0 else s["start"]
        end = _num(e.get("end"))
        s["start"], s["end"] = start, end if end is not None and end > start else max(s["end"], start + LEAST)
        mine.append(s)
    last = float("-inf")
    for s in sorted(mine, key=lambda x: x["start"]):
        start = max(s["start"], last)
        end = max(s["end"], start + LEAST)
        if (start, end) != (s["start"], s["end"]):
            s["start"], s["end"] = round(start, 3), round(end, 3)
        last = s["end"]
    return out
