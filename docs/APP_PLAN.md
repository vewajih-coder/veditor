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
- The AI through its own signed-in program, unmodified and headless: Claude Code (`claude -p`) or ChatGPT's Codex. No API key. See AI provider.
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
   - Asked for 2026-12-19, done 2026-12-20: every part with its version and place, Install when it is missing, Check for updates (one or all),
     Update and Repair. The rows are `shared/parts.json`; the work is `src-tauri/src/tools.rs` and `tools.ps1`. Sources: winget (Node.js, FFmpeg,
     Git, Python), npm (Remotion), pip and Hugging Face, and the installers of Anthropic and OpenAI. Each runs as a task with progress and a log.
   - Remotion and the Python packages are kept at the tested versions. The Python tools go into `engine/.venv`, never into the environment of
     the older explainer-studio folder; until that one is whole, the older one is used.
   - The graphics driver has no list to ask, so its row opens NVIDIA's page. WebView2 is kept up to date by Windows.
1. **Home.** Project cards, New video, Settings.
2. **New video** asks only for the name, the source (Topic / Script or transcript / My footage), the direction, the format and the length.
   Look and voice are chosen once, in the project's **Brief** (asked for 2026-12-18, done).
   - Length, for a topic: landscape up to 20 minutes. Vertical: the platform first (TikTok, Instagram, Facebook, YouTube Shorts),
     then one of three lengths or his own, up to 20 minutes, with a note when the platform treats that length differently
     (`shared/platforms.json`). A script or footage decides its own length.
   - Brief: looks as cards that play when pointed at, "Add your own look", the voices with a play button each, "Clone your voice",
     the tracks, and subtitles.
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

### Export (built in phase 6)
- **Only approved versions.** The newest one is chosen, and any earlier approved one can be. Every export gets a folder of its own,
  `renders/<name>, version N`, and nothing is written over. With an exports folder in Settings it goes there instead.
- **What comes out:** the whole video (16:9 by quality, 9:16 at 8 Mbps), with or without the subtitles in the picture; any single track as
  ProRes 4444 or WebM with a transparent background, or as an MP4 on the style's background; a Premiere pack; and always SRT, VTT, the same
  word by word, a transcript, and Credits.txt with pictures whose makers must be named first.
- **Premiere pack.** One FCP7 XML per shape. The background or the recording at the bottom, then Images, Animations, Lists, Titles, Name
  titles and Subtitles, each on its own track and every graphic its own clip at its place, with the sound under it. Scene changes that cover
  the whole picture are only in the whole video.
- **Checked before it counts as done:** the number of frames of every file, that transparent files really are, and fast flashing in the
  finished video. A stopped or failed export leaves nothing behind.
- **Installer.** `Install VEditor.cmd` puts shortcuts in the Start menu and on the desktop; `scripts/install.ps1 -Remove` takes them away. The app stays
  beside its engine, so a new build is used at once. A single setup file for another PC is not made: the engine, Python and the models
  are too large to pack, and this is a tool for one laptop.

### Styles, colours and fonts (asked for 2026-12-19, built in phase 3; replaces "looks" below)

His words: the first looks "are just changing the colors". So a **style** is now a way of animating, and colours and fonts are separate.

- A style has seven parts: backdrop, movement, material (cards and bars), title, scene change, character, finish (`engine/src/styles.ts`).
  48 of them, from his SOP folders, claude-animation-skills (15) and the openly licensed Subclip community skills (9). Every one has 16:9 and 9:16.
- The old looks are one style, **Clean motion**, with their colours and fonts as sets. Any set goes with any style.
- **Names** use the brand name; when a brand has more than one they are numbered: Vox 1, Vox 2.
- **Custom styles**: mix the parts by hand, or ask the AI in words, with examples. Versions, Restore, Save as my own.
- **Every style has its own graphics** (asked for 2026-12-19: "each style does its own thing"). A kit in `engine/src/story/kits/` draws how
  that style shows a number, a list, a comparison and so on, has graphics only it has, and its own preview about something that suits it.
  `shared/kits.json` tells the planner what the style shows and what it never does; `docs/styles/` is made from it. Done: Vox 1, Map route,
  Kinetic type, PS2, Chalkboard lesson, Comic book. The other styles still draw the general set in their own material.
- Credits and licences are in each style's notes and in the README. Only openly licensed skills are used.

### AI provider (asked for 2026-12-19, built in phase 3)

Claude Code or ChatGPT (Codex), as two cards on the first start, on Home and in Settings. The official programs do the sign-in, the app never
reads or stores a login, and it uses his own subscription. One for everything, or another one per project and per step. When one can not
answer, the other takes over and the app says so.

### From a script or a transcript (asked for 2026-12-19, built in phase 3)

He pastes or opens a plain script, or a transcript with time codes (word by word, SRT, VTT, or lines with times). The app says which one it
found. Times are kept exactly. A block-timed transcript can be made word-exact by adding the recording.

### Transcribe (asked for 2026-12-19, built in phase 3)

A page of its own, also reachable from New video. Any video or audio file, a language, Whisper on this PC, every word with its time. Editable,
saved as a transcript, SRT or VTT, and **Use for animations** starts a video from it.

### Captions (asked for 2026-12-19)

- **Built in phase 3:** 12 caption styles with a live sample, Urdu in Jameel Noori Nastaleeq Kasheeda.
- **Built in phase 4:** a proofreading page with a list of names per project, where words that look like one of those names are pointed out,
  and a 9:16 check with the buttons of TikTok, Reels and Shorts drawn over the preview.
- **Phase 6:** SRT, VTT and a transcript with every export, and a transparent captions track for Premiere.

### Motion skills (asked for 2026-12-19)

Nine skills from motion-skills and the captions skill are installed for his own Claude Code. Built into the app in phase 4: graphics over a talking head timed to the
words and away from the face, name titles, a look-over where the AI sees one picture of every scene and leaves notes, and notes that point at a
spot in the picture as well as a time. Name titles with transparency come with Export (phase 6). His own rules come first.

### Animate and preview (built in phase 4)

`engine/studio/film.py` writes `tracks/film.json` (and `film-vertical.json`): the spoken lines, every word with its time, the scenes per
track, name titles, notes, approvals and the voice. Every change is a new version in `tracks/versions/`, and going back keeps the one he
leaves. A faster voice, a trim or another take moves the graphics with the words. The preview plays the same drawing code and the same
project as the export. Approval needs the flash check, which draws the whole video small and measures it.

### Quick setup on the home page (asked for 2026-12-18, after the full setup pieces work)

One short flow for the first start: the system check with its fixes, then Claude Code (found, signed in, one test question), then the
default look and the default voice, each with the same cards and list as the Brief. Every step can be skipped and done later.

### Offline mode (asked for 2026-12-19, built)

Settings, Models, **Offline mode**. On: models load only from this PC and none is downloaded on the way. Off: a missing model is
downloaded when a step needs it. It switches itself on once every normal model is here, until he chooses.

- Models are always loaded by their folder. Given the online name, the text library behind Qwen3-TTS asks Hugging Face about the model
  even when every file is here, and that was the "offline mode is enabled" error.
- `shared/engines.json` lists the files each model needs. The app and the engine both read it, so they can not disagree.
- A task that misses a model says "This model isn't installed on this PC" with the Install button below. Installing goes online for that
  one model only, compares every file's size with the original, and leaves Offline mode as it was.

### Optional engines (asked for 2026-12-19, built, not tested)

Settings, **Optional engines**, and the same cards for the normal ones under **Models**. What each engine does, when you would want it,
what it needs, its size, licence and source are in `shared/engines.json`. Whether it works on this PC is looked up live: graphics card and
its memory, RAM, free disk, Windows version. Install is off when it can not work, with the reason.

- Each optional engine is one folder, `<models folder>/veditor-engines/<id>`, with its own Python environment, packages and model
  (`engine/studio/optional.py`). Nothing is installed anywhere else. One click does everything: download, environment, models and a first
  try, and then it is in every list without a restart. A failed or cancelled one is cleaned up except for finished downloads, says why
  and offers Retry. Remove deletes the folder.
- The Install button is also where the engine is used: under the voices (Brief, Voices page, Settings), in the cloning window, and on
  the Talking head page when this PC has no card it can use.
- **Kokoro (CPU)**: the built-in voices without a graphics card. **Whisper small (CPU)**: English transcripts without one. The app switches
  to them by itself when there is no card it can use.
- **Not tested.** Neither has been downloaded or run on this PC: he tests Kokoro (CPU) himself later. What was tested, with a stand-in
  program: the folder each step writes to, stopping and going on, the fallback, and the messages when one fails.
- **Urdu** gets the same card, check and button once an engine is chosen.

### Looks: live preview and editing (asked for 2026-12-18, built in phase 3)

**Done 2026-12-19:** cards that play, the editor (name, five colours, 1 to 3 fonts from the app, from Windows or from a file, title style,
movement, inspiration), Restore per field and for the whole look, Save as my own look. **Still to come in phase 3:** making and changing a
look by asking Claude, a 9:16 sample, versions, background loop and list style. **Done too, the same day,** as styles (above).

- **Click to see it move.** Clicking a look plays a 6 to 10 second sample in it (Remotion Player inside the app): a title, a list, a
  diagram with a number, and an image move, in 16:9 or 9:16, with replay and a scrub bar. Hovering a card plays a short loop.
- **Make one by asking.** He describes a style ("like Warm ink but slower, with bolder titles") or adds inspiration, and Claude makes it.
- **Change it.** By hand (colours, fonts, speed, transitions, background loop, title, list and subtitle styles) or with a note to
  Claude. The preview updates after every change. Versions and undo. Save, or Save as a copy. Built-in looks are read-only but can be copied.
- **A name is required,** and looks are listed by name. Everything else is optional: an empty field uses the app's own default.
- **Every look has a description** in plain words, shown under its card and as a tooltip wherever it is chosen. The built-in ones are
  written (phase 1). For a new look Claude drafts it; his own edits are kept unless he asks for a new one.
- **Defaults.** Look, voice, subtitle style and image animation style each have "Ask me each time", which is the default (look and voice
  done in phase 1).

- **Built-in looks can be changed too** (asked for later the same day, replaces "read-only" above). He edits the colours and fonts of a
  built-in look in place. Every changed field has Restore, and so does the look as a whole. The original is never overwritten: the change is
  kept beside it, and **Save as my own look** makes a named copy under **Custom looks**, a section of its own under Built-in looks.

### Urdu text (asked for 2026-12-18, built in phase 3)

Urdu on screen and in subtitles uses **Jameel Noori Nastaleeq** by default, right to left. The default is the **Kasheeda** cut of it, decided the same day. The app looks for it among the installed fonts and
in the fonts folder. When it is missing it says where to get it and has a button to pick the font file. The file is never put in git.
Every release renders a sample line and compares it, because Nastaliq joins and stacks letters and needs taller lines than Latin text.

### Image tracks (built in phase 5)
- **Image.** Fills the frame and is never still: closer, further away, a slow pan, or from the whole to one spot. He clicks the spot on the
  storyboard, and a circle, box, arrow, underline or spotlight can be drawn on it. The AI only points at a spot after it has seen the picture.
- **Several images.** 2 to 4 share the frame, each taking its place when it is named. **Before and after:** a line wipes the second over the
  first and stops halfway.
- **Web page.** A picture of the page in a browser window that scrolls to the exact words and marks them. The address comes from the approved
  facts or from him. The picture is taken on this PC when he clicks, without signing in or accepting anything; a page that refuses a program
  stays refused, and he can link his own screenshot. Addresses inside his own network are not opened.
- **9:16.** A wide picture stays large in the middle over a soft copy of itself, several are stacked, before and after wipes from the bottom.
  Words stay in the part no app covers. Styles with paper or cards show the picture as a print.
- **Size.** Read when a file is linked; below about 1340 x 756 the app says it may look soft. Openverse suggestions show their size.
- **Links only.** "Full-quality download" in the first plan became a link he opens himself.

### Image and video suggestions (asked for 2026-12-18, sites decided 2026-12-19; built in phase 3 with the storyboard, then used by T4a)

- **Suggestions are links only**: Pexels first, then other free sources such as Pixabay, Unsplash (images), Coverr and Mixkit, each with a
  thumbnail, its source and its licence. Same for images and videos.
  The app never downloads them by itself.
- **Images and videos he already has**, in this project and in the media folder, are shown beside them.
- **Drop zone and a Link files button.** Before anything happens it says: "These files will be copied into this project's folder."
- **Copy is the default.** "Move instead of copy" removes the file from where it was, such as Downloads, only after the copy is checked,
  and asks first. Each file's original place and its link are written down.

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

### Clone my voice (asked for 2026-12-18, built with the voice work in phase 3)

**Done 2026-12-19, English:** record the phrases or choose a recording, hear the result, use, rename, delete. Up to 20 seconds become the
reference. **Still to come:** microphone picker and level, a test sentence of his own, the rest of the Voices page below, and Urdu.

In Voices and in the voiceover track. Pick English, Urdu or both. The app shows the phrases in `shared/voice-phrases.json`
(his list, editable) one at a time in large text, Urdu right to left with the roman spelling under it, and records each one
from the microphone: microphone picker, live level, a warning for clipping or noise, play back, record again. His recording
tips stay on screen. Every take is kept as mono 24 kHz 16-bit WAV with its text. Silence is trimmed, the level evened out, and
the best 6 to 15 seconds become the reference clip with its exact text. Then: type a test sentence, hear it next to the
original, and save it under a name that every project can choose. Voices are kept in the Voices folder (Settings, Folders).
Only his own voice, or one he has permission to clone.

**Urdu.** Checked 2026-12-18: the installed Qwen3-TTS lists ten languages (English, Chinese, Japanese, Korean, German, French, Russian,
Portuguese, Spanish, Italian). Urdu is not one of them, so the app must say so and never pretend. To test on this PC with his own
recording: **ZONOS3-Mini** first (lists Urdu, Apache 2.0, so client work is fine; its quality in Urdu is not published). **OmniVoice** also
lists Urdu and is small enough, but its model is CC BY-NC: personal use only, never client videos, and that covers Urdu versions built
on it. English ships first with Qwen3-TTS; Urdu follows once one of them sounds right to him.

**Voices page (asked for 2026-12-18).** The home of every cloned voice, as a list with a play button, name, languages, engine, date and
length of the reference clip. On the right: use for new videos or for one project, rename, notes and tags, speed and pitch, trim or
replace the reference clip, record more takes, clone again, test a sentence, duplicate, export and import as one folder, and delete
(to the Recycle Bin, with a warning when a project still uses it).

### Speed (asked for 2026-12-18, kept up in every phase)

- The app opens on Home in under 2 seconds. Other pages load when first shown. Nothing on screen moves while idle.
- Python, Remotion and Claude start only for a task and end with it, which also empties the graphics memory. One GPU task at a time.
- The prepared graphics bundle is kept between renders and made again only when the engine changes.
- Phase 3 and 4: storyboard stills and preview data are cached per scene by what is in them, so an unchanged scene is never drawn
  twice; the preview plays low-resolution copies of footage; final renders use the originals.
- `npm run measure` gives startup time, memory and idle work. The numbers go in the report of each phase.

### Clean up test files (asked for 2026-12-18, built in phase 1)

Settings, Storage, and a button on each project. It lists with sizes: test projects, the test video and voice samples, working
files, caches, unfinished renders, temporary files and logs. Tick, see the total, confirm; it goes to the Recycle Bin. Only what
the app itself lists can be removed (`src-tauri/src/storage.rs`): never footage, finished videos, voices, looks, or anything else in
the folder. The sample project of every phase is marked `"test": true`. Versions of the tracks are small text files and stay.

### Rules for every graphic

- Every prompt that plans graphics also gets `engine/rules/motion.md`: one focal point, movement with a reason, no flashing over three
  times a second, and no invented facts, quotes or logos. The Animate step shows the flashing and the facts warning. Every video is
  measured for flashes before he can approve it, and the export is measured again (phase 6).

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

- **Projects folder.** Required, chosen on the first start, which suggests `VEditor\Projects` in the Documents folder of whoever is signed in. The app works only inside it. Changing it later asks whether
  to move the existing projects or leave them. A move never overwrites: a taken name gets a number, a project that is
  in use stays where it was and still opens, and across drives the copy is checked before the old one goes to the Recycle Bin.
- **Exports folder.** Default: each project's own `renders` folder (phase 6).
- **Fonts folder** (default: the Windows fonts) and **Inspiration and media**: where the pickers open (phase 3). Only read.
- **Voices folder** for his cloned voices. Default: `_VEditor/my-voices`.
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
- The end of his message of 2026-12-18, 16:06, which stops at "also for the re".
