"""OmniVoice on the graphics card. Runs with its own packages (see optional.py), never in the main process.
One JSON request per line on stdin: {"text", "language", "ref", "ref_text", "instruct", "speed", "steps", "position_temperature", "class_temperature", "seed", "out"}. One JSON answer per
line on stdout. Without "ref" the model picks a voice of its own; "instruct" (such as "male, elderly, low pitch") designs it."""
import json
import os
import sys

answers = os.fdopen(os.dup(1), "w", encoding="utf-8")
os.dup2(2, 1)  # what the packages print must not end up between the answers
MODEL, VERSION = "k2-fsa/OmniVoice", "3fc979d1cd72492cd679c5ac2611e0d7ac047ba1"


def main():
    import soundfile as sf
    import torch
    from huggingface_hub import hf_hub_download
    from omnivoice import OmniVoice

    model, voices = None, {}
    for line in sys.stdin:
        try:
            r = json.loads(line)
            if model is None:
                if not torch.cuda.is_available():
                    raise RuntimeError("it needs an NVIDIA graphics card, and it must be switched on in Settings, Rendering")
                # Asked for by one file: the repository has a few that are never downloaded, and a whole snapshot would count as broken.
                folder = os.path.dirname(hf_hub_download(MODEL, "config.json", revision=VERSION, local_files_only=True))
                model = OmniVoice.from_pretrained(folder, device_map="cuda:0", dtype=torch.float16)
            key = (r.get("ref"), r.get("ref_text"))
            if key[0] and key not in voices:
                # The words are always given. Without them the package would fetch a speech model by itself.
                voices[key] = model.create_voice_clone_prompt(ref_audio=key[0], ref_text=key[1] or "")
            torch.manual_seed(int(r.get("seed") or 0))
            wav = model.generate(text=r["text"], language=r.get("language") or None, voice_clone_prompt=voices.get(key), speed=r.get("speed") or 1.0, **({"instruct": r["instruct"]} if r.get("instruct") and not key[0] else {}), num_step=int(r.get("steps") or 32), **{k: r[k] for k in ("position_temperature", "class_temperature") if k in r})[0]
            sf.write(r["out"], wav, model.sampling_rate, subtype="FLOAT")
            answer = {"ok": True, "gb": round(torch.cuda.max_memory_reserved() / 1e9, 2)}
        except Exception as e:
            answer = {"error": f"{type(e).__name__}: {e}"}
        answers.write(json.dumps(answer) + "\n")
        answers.flush()


main()
