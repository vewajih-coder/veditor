<p align="center">
  <img src="docs/brand/top-panel.svg" width="100%" alt="VEditor, from an idea to a finished video" />
</p>

<!-- auto:badges -->
<p align="center">
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Windows_11-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=ri:FaWindows&amp;logoColor=fff" /><img alt="Windows 11" src="https://shieldcn.dev/badge/Windows_11-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=ri:FaWindows&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Tauri_2-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=tauri&amp;logoColor=fff" /><img alt="Tauri 2" src="https://shieldcn.dev/badge/Tauri_2-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=tauri&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Rust-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=rust&amp;logoColor=fff" /><img alt="Rust" src="https://shieldcn.dev/badge/Rust-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=rust&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/React_19-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=react&amp;logoColor=fff" /><img alt="React" src="https://shieldcn.dev/badge/React_19-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=react&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/TypeScript-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=typescript&amp;logoColor=fff" /><img alt="TypeScript" src="https://shieldcn.dev/badge/TypeScript-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=typescript&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Remotion-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=lucide:Clapperboard&amp;logoColor=fff" /><img alt="Remotion" src="https://shieldcn.dev/badge/Remotion-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=lucide:Clapperboard&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Python-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=python&amp;logoColor=fff" /><img alt="Python" src="https://shieldcn.dev/badge/Python-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=python&amp;logoColor=fff" /></picture>
  <picture><source media="(prefers-color-scheme: dark)" srcset="https://shieldcn.dev/badge/Claude_Code-ff7a00.svg?variant=branded&amp;size=xs&amp;logo=claude&amp;logoColor=fff" /><img alt="Claude Code" src="https://shieldcn.dev/badge/Claude_Code-ff7a00.svg?variant=branded&amp;size=xs&amp;mode=light&amp;logo=claude&amp;logoColor=fff" /></picture>
</p>
<!-- /auto:badges -->

VEditor is a personal Windows app that turns a topic, a script or camera footage into an edited, animated video. It runs on your own
PC: the voice, the graphics and the rendering are all local. Research and writing go through your own Claude Code login.

<!-- auto:status -->
> **Version 0.1.0, updated 2026-12-19.** Phase 3 of 6, Topic to storyboard, is in progress.
> Anything marked with a phase below is planned, not built.
<!-- /auto:status -->

![The Projects page](docs/screenshots/projects.png)

## What it does

<!-- auto:features -->
| | Today | Planned |
|---|---|---|
| **The flow** | New video, projects, a queue that runs one heavy task at a time | Research, script, storyboard, preview, notes at a timestamp, approval (phases 3 and 4) |
| **Looks** | Ready-made looks, each with a description. Ask each time, or set one for new videos | Click to see it move, your own hex colours and fonts, changes by asking Claude (phase 3) |
| **Voices** | 6 voices to listen to and choose from | Clone your own voice in the app, with a page to manage every clone (phase 3) |
| **Talking head** | Silences out, retakes and mistakes marked by Claude, cuts by line or by hand, seamless audio. Gives a video, subtitles and a Premiere file | Graphics on top (phases 3 and 4) |
| **Tracks** |  | Titles, lists, story graphics, images and subtitles as separate tracks, with 9:16 layouts centred in the safe zones (phases 4 and 5) |
| **Export** | 16:9 video from the sample project | 16:9 and 9:16, every version kept, an installer (phase 6) |
| **Clean-up** | Test files, caches and leftovers go to the Recycle Bin, never finished videos or footage |  |
<!-- /auto:features -->

## Cut a talking head recording

Choose **My footage**, add the recording and open **Talking head**. VEditor works on a checked copy, so your own file is never changed.

1. The pauses are already out. The sliders set what counts as silence, how long a pause may be, and the room left around speech.
2. **Make the transcript**, then cut or put back any line. **Find mistakes with Claude** marks restarts and remarks; it sends only the text.
3. Drag over the waveform to cut or keep any other part. Undo works on all of it.
4. **Cut the video** makes the MP4, subtitles and a Premiere timeline. The picture is cut hard; the sound gets a Constant Power crossfade,
   3 frames long unless you change it.

## What you need

- Windows 11 and an NVIDIA graphics card (made and tested with 8 GB)
- Node.js, Rust with the Microsoft C++ build tools, Python and ffmpeg
- Claude Code, signed in

**System check** in the app shows what is missing.

## Run it from source

This repository does not hold everything. The Python environment, licensed fonts and private looks stay on the PC they belong to, so a
fresh copy builds and opens, but needs that Python environment (chosen in Settings) before it can make a video.

```powershell
npm install
npm --prefix engine install
npm run app:build
```

Then open `src-tauri\target\release\veditor.exe` and choose the folder your projects go in.

## Folders

| Folder | What it is |
|---|---|
| `src/` | The screens (React) |
| `src-tauri/src/` | The shell (Rust): `settings.rs`, `projects.rs`, `jobs.rs` (the queue), `checks.rs`, `main.rs` (window, tray, commands) |
| `engine/` | The app's own copy of the general graphics and the Python pipeline. `explainer-studio` next door is not used or changed, except that its Python environment (`pipeline\.venv`) is run from where it is |
| `shared/modes.json` | Kinds of video, their stages and tracks. Add a mode here |
| `engine/src/look.ts` | The format of a look you make yourself (colours, fonts, inspiration). Its editor comes in phase 3 |
| `engine/local/` | **Not in git**: private looks, the generated `ae-*` looks, writing rules for one look. `npm install` makes empty ones in a fresh copy |
| `engine/public/fonts/` | **Not in git**: licensed font files |
| `engine/samples/` | The 10-second test and the 30-second sample project |

Settings, logs and the window's browser data are in `.veditor` in the Windows user folder. Everything else the app makes is in the projects folder
you choose on the first start (Settings, Folders): one folder per video, and `_VEditor` for the test video, voices, looks and
temporary render files.

## Work on it

```powershell
npm run app          # live reload while editing
npm run app:build    # makes the exe
npm test             # quick tests
npm run test:app     # builds a test copy and drives its real window end to end, in a temp folder (about 6 minutes)
```

A pipeline task talks to the app by printing lines that start with `@@` and hold JSON: `progress`, `stage`, `result`
(`engine/studio/progress.py`). Everything else it prints goes to that task's log.

The marked parts of this README (badges, version, features, roadmap) are refreshed by every commit from `docs/status.json`,
`package.json` and `Cargo.toml`. Change them there. The rest is written by hand.

## Roadmap

<!-- auto:roadmap -->
1. **App and foundations** (done): window, projects, queue, system check, looks, voices, clean-up
2. **Talking head** (done): cuts, retakes, seamless audio and a Premiere file for camera footage
3. **Topic to storyboard** (in progress): research, script, storyboard, look editor, voice cloning
4. **Tracks and preview** (planned): separate tracks, 9:16 layouts, live preview, notes and undo
5. **Images** (planned): animated image tracks
6. **Export** (planned): final files, installer and shortcut
<!-- /auto:roadmap -->

The full plan is in [docs/APP_PLAN.md](docs/APP_PLAN.md).
