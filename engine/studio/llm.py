"""Thin wrapper around Claude used by every planning step.

Two ways to reach Claude, picked automatically (override with STUDIO_LLM=cli or STUDIO_LLM=api):
- cli (default): the Claude Code you are signed in to (`claude` on PATH, your claude.ai login, OAuth).
  No API key needed; usage counts against your Claude plan.
- api: the Anthropic API, used when ANTHROPIC_API_KEY is set. Billed to that Console account.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import tempfile

MODEL = os.environ.get("STUDIO_MODEL") or "opus"  # Claude Code's own name for its newest Opus
_client = None


def backend() -> str:
    forced = os.environ.get("STUDIO_LLM", "").lower()
    if forced in ("cli", "api"):
        return forced
    if os.environ.get("ANTHROPIC_API_KEY") or os.environ.get("ANTHROPIC_AUTH_TOKEN"):
        return "api"
    return "cli"


def client():
    global _client
    if _client is None:
        import anthropic

        # Credentials: ANTHROPIC_API_KEY, or `ant auth login`.
        _client = anthropic.Anthropic()
    return _client


def ask(system: str, user: str, *, effort: str = "high", max_tokens: int = 32000, tools: list | None = None) -> str:
    """Send one request and return the final text."""
    if backend() == "cli":
        return _ask_cli(system, user, effort=effort, max_tokens=max_tokens, web=bool(tools))
    return _ask_api(system, user, effort=effort, max_tokens=max_tokens, tools=tools)


def _ask_cli(system: str, user: str, *, effort: str, max_tokens: int, web: bool) -> str:
    try:
        return _run_cli(system, user, MODEL, effort=effort, max_tokens=max_tokens, web=web)
    except RuntimeError as e:
        if "does not support this model" not in str(e):
            raise
        # An older Claude Code can't use the newest model id: fall back to its own latest Opus.
        print("  (this Claude Code version is older than the model; using its 'opus' alias. Run `claude update`.)")
        return _run_cli(system, user, "opus", effort=effort, max_tokens=max_tokens, web=web)


def _run_cli(system: str, user: str, model: str, *, effort: str, max_tokens: int, web: bool) -> str:
    """Run one headless Claude Code turn with your own login. No tools except web search when asked,
    no MCP servers, no hooks or plugins, in an empty folder so no project files are read."""
    exe = os.environ.get("STUDIO_CLAUDE") or shutil.which("claude")
    if not exe:
        raise RuntimeError("Claude Code (`claude`) is not on PATH. Install it and sign in, or set ANTHROPIC_API_KEY.")
    with tempfile.TemporaryDirectory(prefix="studio-llm-") as tmp:
        sp = os.path.join(tmp, "system.txt")
        with open(sp, "w", encoding="utf-8") as f:
            f.write(system)
        cmd = [exe, "-p", "--output-format", "json", "--model", model, "--effort", effort,
               "--system-prompt-file", sp, "--no-session-persistence", "--setting-sources", "",
               "--strict-mcp-config", "--disable-slash-commands",
               "--tools", "WebSearch,WebFetch" if web else ""]
        if web:
            cmd += ["--allowedTools", "WebSearch,WebFetch"]
        env = {**os.environ, "CLAUDE_CODE_MAX_OUTPUT_TOKENS": str(max_tokens)}
        for k in ("ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN"):
            env.pop(k, None)  # make sure it uses the signed-in plan
        r = subprocess.run(cmd, input=user, capture_output=True, text=True, encoding="utf-8",
                           cwd=tmp, env=env, timeout=3600)
    try:
        out = json.loads(r.stdout)
    except ValueError:
        raise RuntimeError(f"Claude Code failed (exit {r.returncode}): {(r.stderr or r.stdout).strip()[:500]}")
    if out.get("is_error") or r.returncode != 0:
        raise RuntimeError(f"Claude Code error: {str(out.get('result') or out)[:500]}")
    return out.get("result", "")


def _ask_api(system: str, user: str, *, effort: str, max_tokens: int, tools: list | None) -> str:
    """Streamed, so long outputs don't time out. Server tools such as web search can pause a turn;
    we resume until it ends."""
    if not os.environ.get("STUDIO_MODEL"):
        raise RuntimeError("Set STUDIO_MODEL to a full model id to use the API.")
    messages: list = [{"role": "user", "content": user}]
    kwargs: dict = dict(
        model=MODEL,
        max_tokens=max_tokens,
        system=system,
        thinking={"type": "adaptive"},
        output_config={"effort": effort},
    )
    if tools:
        kwargs["tools"] = tools
    for _ in range(8):
        with client().messages.stream(messages=messages, **kwargs) as stream:
            msg = stream.get_final_message()
        if msg.stop_reason == "pause_turn":
            messages.append({"role": "assistant", "content": msg.content})
            continue
        if msg.stop_reason == "refusal":
            raise RuntimeError("Claude declined this request. Rephrase the topic or prompt and try again.")
        return "".join(b.text for b in msg.content if b.type == "text")
    raise RuntimeError("Request kept pausing; try again.")


def ask_json(system: str, user: str, **kw) -> dict | list:
    """Ask for a JSON answer. Accepts a bare JSON body or one inside a ```json fence."""
    text = ask(system, user + "\n\nAnswer with JSON only.", **kw)
    m = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    body = m.group(1) if m else text[text.find("{") if "{" in text else 0:]
    return json.loads(body)


WEB_SEARCH = {"type": "web_search_20260318", "name": "web_search", "max_uses": 12}
