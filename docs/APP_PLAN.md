# VEditor: the plan

This file is the working copy of the approved plan.

Named VEditor by the owner on 2026-12-18 (the build folder is still called `explainer-studio-app`).
A personal desktop app for this laptop only. The code is in his own private GitHub repository (asked for 2026-12-18), with a commit
and a push after each phase. No public release, no signing. Built phase by
phase, with a report after each. The existing `explainer-studio` folder and the Premiere Auto Editor are
never changed or deleted: the app works on its own copy of the engine in `engine/`.

## Stack

- Tauri 2 (Rust) shell: window, tray, file pickers, settings, project folders, job queue, background processes.
- React + TypeScript (Vite) screens.
- Engine, run as background processes: Python (faster-whisper large-v3, WhisperX, Kokoro, Qwen3-TTS, FFmpeg)
  and Remotion 4 (the general graphic types, 6 built-in looks, 12 `ae-*` looks).
- Claude through the signed-in Claude Code (`claude -p`, unmodified CLI, headless, in the project folder). No API key.
- No hardcoded paths. Settings and logs live in the user profile (`~/.veditor`), everything else in the projects folder he chooses.

## Look of the app

Layout after the Windows app "Americas Launcher", which he likes (2026-12-18). The structure only: the code, artwork and
names are our own.

- A dark title bar with the app name and the page: "VEditor - Home".
- A 250 px sidebar: name and version on top; Create (Home, New video, Projects with the open project's stages under it),
  Library (Looks, Voices, Media), More (System check, Settings); an accent bar and a soft fill on the active item; the
  running task and small icons at the bottom. The menu button shrinks it to icons.
- Home: a large picture card with one main button, a column of small cards (renders, this PC, what's next), chips below.
- Master and detail (projects, looks, voices, media, and later tracks): cards with a picture and a badge on the left; on
  the right a status pill, title, format toggle, action row, info rows, and a task output panel at the bottom. From phase 4
  that panel also has the Send box for notes to Claude.
- Settings: its own list of sections, and rounded groups of rows with the control on the right.

Colours and type: background `#050505`, raised areas `#12100e`, cards `#171513`, text `#f7f3ed` (secondary about 65%, borders
about 28%), accent `#ff7a00`, Poppins 400 to 800, titles 700/800 with about -0.08em tracking, pill buttons.

## Flow (progress rail)

Brief -> Research (gate 1) -> Script -> Storyboard (gate 2) -> Animate and preview (gate 3) -> Export.
Nothing heavy runs, and nothing renders, until the stage before it is approved.

## Screens

0. **System check.** GPU and VRAM, disk, FFmpeg, Node, Python environment, Remotion, Whisper, Kokoro,
   Qwen3-TTS, Claude Code signed in. OK / Fix rows. A "Make a 10-second test video" button.
1. **Home.** Project cards, New video, Settings.
2. **New video**, four steps.
   - Source: Topic / My script / My footage, assets with notes, direction box.
   - Format and length: 16:9 (1920x1080), 9:16 (1080x1920) or both, in both modes; free minutes, 12+ included.
   - Look: a grid with a live animated sample per look; your own colours, fonts and inspiration; Save as new look
     (see "Your own look").
   - Voice and tracks: Kokoro, or Qwen3-TTS cloned from a sample, or own audio; captions; tick the tracks.
3. **Research** (Topic mode). Claude searches the web and returns key facts and numbers (source link, publisher,
   date), claims versus measurements, 3 hooks and an optional running metaphor, an outline sized to the length,
   and gaps. He ticks facts, adds sources, asks to dig deeper, approves. Saved in `research/` and `sources/`.
   My script mode: optional fact-check. Footage mode: skipped.
4. **Script.** Written only from approved facts; every factual line has a hoverable source marker. Edit, rewrite a
   section, lock. Footage mode shows the Whisper transcript.
5. **Storyboard.** Scene cards: still frame in the look (`renderStill`), spoken line, time, track. Approve or note
   per card, Approve all.
6. **Tracks** as tabs, only the ticked ones, each with a Notes panel and history.
   - T1 animations: no titles, no facecam, diagram labels kept, full frame.
   - T2 lists: 16:9 in the left 60% (right 40% empty for the cutout). **9:16: centred inside the vertical safe zone.**
   - T3 titles: animate in, finish smoothly, no full stops, a line break instead.
   - T4a image research: 3 options per need (image, site or video), resolution and source shown, full-quality
     download into `assets/images`, named by scene.
   - T4b image animations: full frame, nothing static.
   - T5 voiceover. Talking head (footage mode).
7. **Animate and preview.** Remotion Studio embedded. Notes pinned to the playhead; Send notes -> Claude edits only
   that scene's files; preview reloads; a git snapshot per change for Undo; approve per track.
8. **Export.** Full video, any single track, SRT, Premiere pack (all tracks + an FCP7 XML, each track on its own
   layer). Per track: look background or transparent ProRes 4444. 16:9, 9:16 or both. Render queue, tray notification.

### Research sources (asked for 2026-12-18, built in phase 3)

In the Source step, for Topic and for My script: add links (web pages, YouTube and other videos), files (PDF, documents,
text, transcripts), pictures and folders, each with an optional note. Claude reads these first when it researches and
writes, then adds its own web research. Saved in the project as `sources` (`engine/src/project-file.ts`).

### Your own look (asked for 2026-12-18, built in phase 3)

In the Look step and in the Save as new look editor:

- **Colours.** Fields to paste hex codes for Primary, Secondary and Tertiary, plus Background and Text. Each shows a
  live swatch, accepts `#FF7A00`, `ff7a00` or `#f70`, and says so when a code is not valid. Pasting several codes at
  once fills the fields in order. A warning when the text is hard to read on the background. Used only where needed.
- **Fonts.** Choose how many: 1 (one for everything), 2 (heading and body) or 3 (heading, subheading and body). The
  picker opens the fonts folder (`C:\Windows\Fonts`, or a fonts folder of his own set in Settings) to choose font files;
  Google fonts by name also work.
- **Subtitles.** Their own font; colours for the text, the word being spoken, and the outline or box; a style (word by
  word pop, karaoke highlight, line by line, boxed); a position (bottom, lower third, middle, top or a custom height).
  The position is always kept inside the safe zone of the format.
- **Inspiration.** Photos, videos, links and a folder location, each with an optional note on what he likes about it.
  Claude reads them when it plans the storyboard and the animations.

All of it is saved with the look in `<projects folder>/_VEditor/looks/<id>/look.json`, so any project can reuse it. The format,
the hex parsing, the font slots, the subtitle safe zone and how a look becomes a theme are in `engine/src/look.ts`
(done in phase 1).

### Preview, notes and versions (asked for 2026-12-18, built in phases 4 and 6)

The order is fixed: storyboard approved, then the whole animation plays in a Remotion preview inside the app, then export.
Nothing is rendered before that. Pausing the preview starts a note with the time and the scene already filled in; he
writes the change and sends it; Claude changes only that scene and the preview reloads. After approving he can export the
first version as it is, or send more notes and go round again. Every version is kept, and any approved one can be exported.

### Rules for every graphic

- Nothing static.
- The background follows the chosen look. Navy only for the look that asks for it.
- Every graphic type gets its own 9:16 layout, never a crop of the 16:9 one, and **everything in it, lists
  included, is centred inside the vertical safe zone**: clear of the top bar, the bottom caption area and the
  right-side buttons of Shorts, Reels and TikTok (the owner, 2026-12-11).

### Talking head

Silence detection (threshold dB, shortest pause ms, padding ms) with a waveform preview; optional bad-take removal by
Claude; hard video cuts; each audio piece extended by half the fade and joined with an equal-power (quarter-sine)
crossfade, the curve Premiere calls Constant Power. Default 3 frames at 30 fps, adjustable 1 to 30. Out: an MP4 and a
Premiere XML with Constant Power on the audio edits only. (The old pipeline's 6-8 ms fades are not this.)

## Folders (asked for 2026-12-18, built in phase 1)

Settings has a Folders section, each with a folder picker:

- **Projects folder.** Required, chosen on the first start. The app works only inside it. Changing it later asks whether
  to move the existing projects or leave them. A move never overwrites: a taken name gets a number, a project that is
  in use stays where it was and still opens, and across drives the copy is checked before the old one goes to the Recycle Bin.
- **Exports folder.** Default: each project's own `renders` folder (phase 6).
- **Fonts folder** (default: the Windows fonts) and **Inspiration and media**: where the pickers open (phase 3). Only read.
- **Models folder.** Default: the Hugging Face folder other tools on this PC share.

`<projects folder>/_VEditor` holds what belongs to no single video: the test video, voice samples, his cloned voices, his
looks, and temporary render files. Outside the projects folder the app writes only settings, logs and the window's
browser data. (The engine folder keeps Remotion's own build cache in `node_modules`.)

## Project folder

```
My Video/
  project.json          settings: mode, formats, look, voice, ticked tracks, stage
  research/             the approved brief
  sources/              what he added and what the research found
  script/               the script
  storyboard/           one entry and one still per scene, with approval state
  tracks/t1.json ...    the scenes of each track
  notes/t1.md ...       notes and what changed
  assets/images/        T4a downloads, named by scene
  audio/voice.wav       narration or cleaned audio
  renders/              finished files
  versions/             every version, so any approved one can be exported
```

## Desktop features

Installer (local build), Start menu shortcut, settings, remembers the window, tray while rendering, local logs with Copy
diagnostics, shortcuts (space play, N note, Ctrl+Z undo), never deletes files without a confirm.

## Modes

Modes are data, in `shared/modes.json`. A future "Shorts Explainer" mode is added there. It is not built now.

## Phases (stop and report after each)

1. Shell, look, Home, Settings, System check, project folders, job queue (one GPU job at a time), engine wired.
2. Talking-head tab, end to end.
3. Wizard (research sources; your own colours, fonts, subtitles and inspiration; length), Research, Script, Storyboard.
4. Tracks rebuilt on the general graphic types (today's T1-T4 code is tied to one client job's cue files and
   hand-drawn scenes; that wiring is not reused) + 9:16 layouts + the preview / notes / undo loop.
5. Images T4a and T4b.
6. Export, installer, shortcut.

A 30-second sample project (`engine/samples/sample-30s.json`) is the test for every phase.

## Still open

- Audio crossfade length he uses in Premiere today (default 3 frames).
- Image sources to prefer or avoid, and whether video sources are downloaded or only linked.
