# Every setting

[Back to the guide](README.md)

Open **Settings** in the sidebar. Every change is saved at once. Where you changed a folder or tool, **Use default** puts it back.

- [General](#general)
- [Folders](#folders)
- [Storage](#storage)
- [Tools](#tools)
- [Voices](#voices)
- [Models](#models) and [Optional engines](#optional-engines)
- [AI provider](#ai-provider)
- [Rendering](#rendering)
- [Updates](#updates)
- Outside Settings: [System check](#system-check), [Styles](#styles), [Keyboard](#keyboard), [The window](#the-window)

## General

What a new video starts with. Each video can still differ: change it in that video's Brief.

| Setting | What it does | Starts as |
|---|---|---|
| Style | How the animations are drawn and move | Ask me each time |
| Colours and fonts | A set that goes on top of the style | As the style has them |
| Subtitles | Their style, font, colours, box or outline, and height | As the style has them |
| Voice | Who reads the script | Ask me each time |
| Sound effects | **On their own track**: in the video, and as one sound file on the Premiere timeline. **In the animations**: every graphic brings its own sounds into Premiere. **Off**: none | On their own track |
| Urdu font | The font file for Urdu text | Jameel Noori Nastaleeq Kasheeda, when it is on your PC |
| Copy diagnostics | Copies tool versions, recent tasks and the last log lines, to paste into a message. Nothing is sent | |
| App data | Shows the folder with the settings and logs | |

## Folders

| Setting | What it is | Starts as | When you change it |
|---|---|---|---|
| Projects folder | Everything VEditor makes | What you chose on the first start | It asks. **Move them** takes your projects along. **Leave them** keeps them where they are, off the Projects page, and **Open a folder** on that page brings one back |
| Exports folder | Where finished videos go, one folder per project | The `renders` folder of each project | New exports go there. Earlier ones stay |
| Fonts folder | Opens first when you choose a font file | The Windows fonts folder | Only read |
| Inspiration and media | Opens first when you add pictures, videos and examples, and is offered in the storyboard | Not chosen | Only read. What you use is copied into the project |
| Music folder | Its files are listed under **Choose music** | Not chosen | Only read |
| Sound effects folder | Suggested sounds come from here when the file name says what they are, such as whoosh, click or hit. Used when the Sound effects engine is not installed, and when you add a sound yourself | Not chosen | Only read |
| Voices folder | Your cloned voices | `_VEditor\my-voices` in the projects folder | Voices in the old folder are not moved. Move their folders yourself to keep them in the list |
| Models folder | The speech and voice models | The Hugging Face folder, `%USERPROFILE%\.cache\huggingface`, which other programs may share | The new folder starts empty, so they download again. To avoid that, close VEditor and move what is in the old folder first |

More about what is in each one: [Folders](folders.md).

## Storage

- **Models on this PC** shows what every downloaded model takes, the largest first, with **Remove**. Whisper and the other normal models may
  be shared with other programs on your PC, which would then have to download them again too. You can install a model again at any time.
- **Clean up** lists test projects, caches, unfinished renders, older versions of cut videos and logs. Tick what may go. It goes to the
  Recycle Bin. Your footage, finished videos, voices and styles are never on this list.

## Tools

VEditor finds these by itself. Change one only if it moved.

| Setting | Starts as |
|---|---|
| Engine folder | The `engine` folder beside the program |
| Python | The environment System check made, in `engine\.venv` |
| Node.js | The one Windows finds |

## Voices

The voice for new videos, with a play button for each, and the way to clone your own. See [Voices and languages](voices.md).

## Models

**Offline mode.** On: voices and transcripts load only from this PC, and no model is ever downloaded on the way. If one is missing, VEditor
says so and shows its Install button. Off: a missing model may be downloaded when a step needs it. It switches itself on once every model
is here. Claude and ChatGPT need the internet either way.

Below it, each model shows whether it runs well on your PC, what it needs, its size, its licence and where it comes from, with **Install** and
**Remove**.

| Model | What it does | Download | Needs | Licence |
|---|---|---|---|---|
| [Whisper large-v3](https://huggingface.co/Systran/faster-whisper-large-v3) | Writes down every word and when it is said. For transcripts, talking heads and subtitles | 3.1 GB | 5 GB of graphics memory, slow without | MIT |
| [WhisperX](https://github.com/m-bain/whisperX) | Moves each word's time closer to the sound. Good to have | 4 GB | 4 GB of graphics memory, slow without | BSD 2-Clause |
| [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) | The built-in voices | 0.4 GB | 2 GB of graphics memory, slow without | Apache 2.0, one helper is GPL 3.0 |
| [Qwen3-TTS 1.7B](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) | Cloned voices in English | 4.6 GB | 6 GB of graphics memory | Apache 2.0 |

## Optional engines

Extras you can add and remove. Each one gets a folder of its own inside the models folder, so it can not break what already works.

| Engine | What it adds | Download | Needs | Licence |
|---|---|---|---|---|
| Kokoro (CPU) | The built-in voices without an NVIDIA card. Used by itself when there is no card | 1.8 GB | Any PC, slower | Apache 2.0, one helper is GPL 3.0 |
| Whisper small (CPU) | English transcripts without an NVIDIA card. It makes more mistakes | 0.9 GB | Any PC, slower | MIT |
| OmniVoice | Urdu in your cloned voice | 3.4 GB | 6 GB of graphics memory | **Non-commercial use only** (CC BY-NC) |
| Sound effects ([earshot](https://github.com/Leonxlnx/earshot), [sfxwright](https://github.com/m4bwav/sfxwright)) | Makes a sound for each moment, from words | 60 MB | Any PC | MIT. The sounds are free for any use |
| [CLAP](https://huggingface.co/laion/larger_clap_general) | Listens to three takes of a sound effect and keeps the one that fits its words best | 780 MB | Any PC, 8 GB of memory | Apache 2.0 |
| [AST](https://huggingface.co/MIT/ast-finetuned-audioset-10-10-0.4593) | Notices when a sound effect is heard as something else, so it is made again | 350 MB | Any PC, 8 GB of memory | BSD 3-Clause |

Kokoro (CPU), Whisper small, CLAP and AST are built but not tested yet.

## AI provider

| Setting | What it does | Starts as |
|---|---|---|
| Claude Code, ChatGPT | **Install** or **Sign in** through their own program, and **Use this one** for all AI work. It counts towards your own subscription | The one that is connected |
| Let the other one take over | When the one you use is at its limit or signed out, the other finishes the task and VEditor says so | On |
| Check again | Looks whether you are signed in now | |
| Claude Code program, Codex program | Where those programs are | Found by itself |

With both connected, the Brief can choose another AI for one video, and each AI step has a menu to choose one for that step.

## Rendering

**Use the graphics card** starts on. Off is much slower, but leaves the card to Premiere. Below it you see whether the card, Remotion and
FFmpeg are ready. One heavy task runs at a time, so the PC stays usable.

## Updates

Shows the version you have. [How to update](install.md#update).

## System check

In the sidebar, not in Settings. One row for every part, with its version, whether it fits this PC and where it is.

- **Install** adds what is missing.
- **Check for updates** asks the makers for newer versions. **Update** then appears where there is one.
- The arrow at the end of a row shows more, with **Show in folder** and **Repair**, which installs the part again.

The groups are This PC (graphics card, disk space, WebView2, fonts), Tools (Node.js, FFmpeg, Remotion, Python tools, Git), AI (one of the two
is enough), and Speech and voices (every model above). Git is only used by Claude Code.

## Styles

The **Styles** page shows the 48 animation styles, and **Colours and fonts** the sets you can put on them. Point at a card and it plays.

- **Use for new videos** makes one the default. **Ask me each time** undoes that.
- **Edit** changes how it moves, its colours (hex codes), 1 to 3 fonts, its subtitles and the examples you like. You can also write what you
  want and let the AI change it.
- Every save is a version you can go back to. **Restore** brings back the original, and **Save as my own** keeps yours beside it.
- **Make your own style** starts from one you choose.

## Keyboard

| Where | Key | Does |
|---|---|---|
| Preview | Space | Play and pause |
| Preview | Left, Right | A second back or on. With Shift, one frame |
| Talking head | Space | Play and pause |
| Talking head | I, O | Start and end of a part |
| Talking head | X, K | Cut or keep that part |
| Talking head | Ctrl+Z | Undo |

## The window

Closing the window does not stop a task: VEditor carries on from the tray, beside the clock. The power button at the bottom of the sidebar
quits. The buttons beside it show the projects folder and the logs. **Tasks** shows what runs, what waits, and the log of each.
