"""How a background task talks to the app: one line starting with @@ followed by JSON."""
from __future__ import annotations

import json


def step(progress: float, stage: str) -> None:
    print("@@" + json.dumps({"progress": round(progress, 4), "stage": stage}), flush=True)


def missing(model: str) -> None:
    """The task stopped because this model is not on the PC. The app then offers to install it."""
    print("@@" + json.dumps({"missing": model}), flush=True)


def notice(text: str) -> None:
    """Something he should know although the task goes on, such as the other AI taking over."""
    print("@@" + json.dumps({"notice": text}), flush=True)


def result(path) -> None:
    print("@@" + json.dumps({"result": str(path)}), flush=True)
