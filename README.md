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
PC: the voice, the graphics and the rendering are all local. Research and writing go through your own Claude Code or ChatGPT (Codex) login.

<p align="center">
  <a href="https://github.com/vewajih-coder/veditor/releases/download/v0.2.0/veditor-trailer.mp4"><img src="docs/trailer/trailer-loop.webp" width="100%" alt="The VEditor trailer: one app, the whole video, in any style" /></a>
  <br /><a href="https://github.com/vewajih-coder/veditor/releases/download/v0.2.0/veditor-trailer.mp4">Watch the trailer with sound</a>, 29 seconds
</p>

<!-- auto:status -->
> **Version 0.3.0, updated 2026-12-23.** Phase 7 of 7, Styles that do their own thing, is in progress.
> Anything marked with a phase below is planned, not built.
<!-- /auto:status -->

![The Home page](docs/screenshots/home.png)

## Install it, step by step

You need a PC with **Windows 11**, and about **20 GB** of free disk space if you want everything. An **NVIDIA graphics card** with 8 GB makes it
fast, and voice cloning needs one. You do not have to know anything about programming.

### Step 1. Download and install VEditor

1. On the page of this repository, click **Releases** on the right. While the repository is private, sign in to GitHub first.
2. Under the newest version, click `VEditor-0.3.0-setup.exe`. It is about 5 MB. The `.sha256` file next to it lets you check the download.
3. Open the downloaded file. If Windows shows a blue box, **Windows protected your PC**, click **More info**, then **Run anyway**. It says this
   because the file has no paid certificate.
4. Click through the setup. It installs for your Windows account only and does not ask for an administrator.

Already on 0.2.0? Run the new setup over it. Your settings, voices, own styles and projects stay where they are.

Check: **VEditor** is in your Start menu.

### Step 2. Choose the folder for your videos

Open VEditor. It asks for a projects folder, and every video gets its own folder in there. Click **Use this folder**, or **Browse** to choose
another one. If your Documents are in OneDrive, choose a folder outside it, or every video is uploaded.

Check: the **System check** page opens.

### Step 3. Install the tools it needs

On **System check**, click **Install** next to each of these, from top to bottom. VEditor gets them from their makers.

| | Tool | What for | Download | Comes from |
|---|---|---|---|---|
| 1 | Node.js | Runs the animation engine. Windows asks for permission: click **Yes** | 40 MB | nodejs.org |
| 2 | FFmpeg | Cuts and joins video and sound | 250 MB | gyan.dev |
| 3 | Remotion | Draws the animations | 400 MB | npmjs.com |
| 4 | Python tools | Run the voices and transcripts. Python itself is included | 4 GB | python.org, pytorch.org, pypi.org |

**Graphics card**, **Disk space**, **WebView2** and **Fonts** only need a look: they are part of your PC. **Git** is optional.

Check: each row says **Installed**. If one fails, click **Retry**. If it says winget is missing, get **App Installer** from the Microsoft Store
first.

### Step 4. Connect Claude or ChatGPT

The AI does the research, the scripts and the storyboards, on your own subscription. One of the two is enough.

1. Open **Settings**, **AI provider**.
2. On the card of **Claude Code** or **ChatGPT**, click **Install**. A window opens with the maker's own installer. Wait until it is done, then
   close it and click **Check again**.
3. Click **Sign in**. Their own sign-in opens. VEditor never sees your password, and you need no API key.

Check: the card says **Connected**.

### Step 5. Install the speech and voice models

Still on **System check**, or in **Settings**, **Models** and **Settings**, **Optional engines**. Click **Install** next to the ones you want.
Only the first two are needed.

1. **[Whisper](https://huggingface.co/Systran/faster-whisper-large-v3)**, needed. Writes down speech with a time for every word. 3.1 GB, MIT.
2. **[Kokoro](https://huggingface.co/hexgrad/Kokoro-82M)**, needed. Six built-in English voices. 0.4 GB, Apache 2.0, and one helper is GPL 3.0.
3. **[WhisperX](https://github.com/m-bain/whisperX)**, good to have. Puts every word at a more exact time. 4 GB, BSD 2-Clause.
4. **[Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base)**, for your own voice. Clones a voice in English. 4.6 GB, Apache 2.0. Needs an NVIDIA card.
5. **[OmniVoice](https://huggingface.co/k2-fsa/OmniVoice)**, for Urdu in your own voice. 3.4 GB, CC BY-NC. Needs an NVIDIA card. **Non-commercial use only: not for
   paid, client or monetized videos.** VEditor shows these rules and asks you to agree first.
6. **Sound effects** ([earshot](https://github.com/Leonxlnx/earshot) and [sfxwright](https://github.com/m4bwav/sfxwright)). Make small sounds for your animations. 60 MB, MIT.
7. **[CLAP](https://huggingface.co/laion/larger_clap_general)**, only with Sound effects. Keeps the sound that fits its words best. 780 MB, Apache 2.0. Not tested yet.
8. **[AST](https://huggingface.co/MIT/ast-finetuned-audioset-10-10-0.4593)**, only with Sound effects. Notices a sound that is heard as something else. 350 MB, BSD 3-Clause. Not tested yet.
9. **Kokoro (CPU)** and **Whisper small (CPU)**, only for a PC without an NVIDIA card. 1.8 GB (Apache 2.0, one helper GPL 3.0) and 0.9 GB (MIT). Slower, and not tested yet.

Anything from 1 GB asks once more before it downloads. To take a model away again: **Settings**, **Storage**, **Remove**.

**Fonts** come by themselves with each style. For Urdu on screen, choose a Jameel Noori Nastaleeq font file in **Settings**, **General**.

### Step 6. Make your first video

1. At the bottom of **System check**, click **Make a 10-second test video**. It plays on that page when it is done. The first time takes
   longer, because Remotion fetches the small browser it draws with.
2. Click **New video** in the sidebar, choose **Topic**, and give it a name. VEditor takes you from one step to the next.
3. Finished videos are in the `renders` folder of each project. **Show folder** on the Export page opens it.

The test video is in `_VEditor\test` in your projects folder.

### More help

The [guide](docs/guide/README.md) explains the rest: [updating and removing](docs/guide/install.md#update), [every setting](docs/guide/settings.md),
[making a video](docs/guide/make-a-video.md), [voices and languages](docs/guide/voices.md), [folders](docs/guide/folders.md), and
[what to do when something goes wrong](docs/guide/help.md).

## What it does

<!-- auto:features -->
| | Today | Planned |
|---|---|---|
| **The flow** | One start box for an idea, a script, a transcript, a video, links or files. Research with sources, a script from approved facts, an animation plan you approve track by track, a storyboard you approve scene by scene, then a moving preview with notes at a moment and a spot, and every version kept |  |
| **Styles** | 52 animation styles with their own movement, 3D motion among them, and colours and fonts that fit any of them. The Styles page opens on two doors: make your own from pictures, videos, links or words, or use a built-in one. Six have graphics only they have, and the opening of a video may use a style of its own | Every style understands the video and its direction and makes new animations for it |
| **Animations** | Every element a video can be made of, drawn in the video's own style, with your saved animations and what the AI reads. Check and fix looks at every new animation, fixes what it finds and checks again (1 to 5 rounds), and a note box remakes one with what you want changed |  |
| **Reference folders** | Your own notes, rules, SOPs and pictures go with the plan, each new animation, the script and the social posts. They are only read, never changed |  |
| **B-roll** | Full-screen B-roll over a talking head by default: one idea per screen, cut on the words, your own photos first. Calm, Normal or Busy |  |
| **Voices** | 6 built-in voices, and your own voice cloned from 6 seconds or more of reading, quiet or mixed recordings included. It speaks English, and Urdu with the optional OmniVoice model (non-commercial use only). Speed, pitch, pauses and stressed words for the whole voice or one line, takes and trim, and the graphics follow. Six ways of speaking, such as calm, trailer or news, plus your own, for a video or one line |  |
| **Talking head** | Silences out, retakes and mistakes marked by the AI, cuts by line or by hand, seamless audio. Gives a video, subtitles and a Premiere file. Graphics go on top, timed to the words and away from your face |  |
| **Transcribe** | Any video or audio file to a transcript with a time for every word, made on this PC |  |
| **Subtitles** | 12 caption styles with a live sample, Urdu included. A proofreading page with your list of names. SRT, VTT and a transcript with every export, and a transparent track |  |
| **AI provider** | Claude Code or ChatGPT (Codex) with your own login, per project or per step, and one steps in for the other |  |
| **Tracks** | Animations, lists, titles, images, name titles, subtitles and voice, each shown and approved on its own. 9:16 layouts centred in the safe zones, with the buttons of TikTok, Reels and Shorts drawn over them |  |
| **Images** | Photos and clips with a camera that moves to what matters and marks it, several sharing the frame, before and after, and web pages that scroll to the words that prove a fact. Free ones are suggested as links, and small ones are pointed out |  |
| **Music and sounds** | Your own music, lowered under the voice, with its beat found and the cuts put on it. Sound effects made on this PC: off, on their own track, or inside the animations |  |
| **Export** | Any approved version in 16:9 and 9:16, in a folder of its own that is never replaced. Single tracks with a transparent background (ProRes 4444 or WebM), a Premiere timeline with every track on its own layer, and the credits. Measured again for fast flashing |  |
| **Engines** | For every speech and voice engine: what it does, what it needs and whether it works on this PC. The size of each on the disk, with a Remove button. The optional ones for a PC without an NVIDIA card, and the two that listen to sound effects, are built but not tested yet |  |
| **System check** | Every part VEditor uses with its version, its place and whether it fits this PC. Install, Update and Repair buttons that use the makers' own sources, and a check for updates |  |
| **Clean-up** | Test files, caches and leftovers go to the Recycle Bin, never finished videos or footage |  |
<!-- /auto:features -->

**[See every style and animation](docs/ANIMATIONS.md)**, with pictures, and which ones a storyboard can use today.

## A look around

<table>
<tr><td width="50%"><b><img src="docs/images/panels/new-video.svg" width="22" alt="" /> New video</b><br /><img src="docs/screenshots/new-video.png" alt="The New video window" /><br />A topic, a script, a timed transcript or your own footage.</td><td width="50%"><b><img src="docs/images/panels/general-panel.svg" width="22" alt="" /> Brief</b><br /><img src="docs/screenshots/brief.png" alt="The Brief of a project" /><br />Style, colours, voice, subtitles and tracks of one video.</td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/styles-panel.svg" width="22" alt="" /> Styles</b><br /><img src="docs/screenshots/styles-doors.png" alt="The Styles page with its two doors" /><br />Make your own style from pictures, videos or words, or use a built-in one.</td><td width="50%"><b><img src="docs/images/panels/styles-panel.svg" width="22" alt="" /> 3D motion</b><br /><img src="docs/screenshots/styles.png" alt="The 3D motion style chosen in the list of styles" /><br />Each style plays when you choose it. 3D motion builds every chart, list and title in real 3D.</td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/scene-review.svg" width="22" alt="" /> Animations</b><br /><img src="docs/screenshots/animations.png" alt="The Animations page with every element" /><br />Every element a video can be made of, drawn in the video's own style.</td><td width="50%"><b><img src="docs/images/panels/preferences.svg" width="22" alt="" /> What the AI reads</b><br /><img src="docs/screenshots/what-the-ai-reads.png" alt="Your reference folders and the rules a new animation follows" /><br />Your reference folders, and the rules each new animation is made with.</td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/clone-voice.svg" width="22" alt="" /> Voices</b><br /><img src="docs/screenshots/voices.png" alt="The Voices page with the voice cloner" /><br />Record a few lines and your own voice reads the scripts.</td><td width="50%"></td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/transcribe.svg" width="22" alt="" /> Transcribe</b><br /><img src="docs/screenshots/transcribe.png" alt="A transcript with a time for every word" /><br />Every word of a recording with its time, made on this PC.</td><td width="50%"><b><img src="docs/images/panels/scene-review.svg" width="22" alt="" /> Storyboard</b><br /><img src="docs/screenshots/storyboard.png" alt="A storyboard with one still per scene" /><br />One card per scene. Approve it, or write what to change.</td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/scene-notes.svg" width="22" alt="" /> Preview with notes</b><br /><img src="docs/screenshots/preview.png" alt="The moving preview with a note on a spot" /><br />Click a spot and write what should change there.</td><td width="50%"><b><img src="docs/images/panels/timeline.svg" width="22" alt="" /> Export</b><br /><img src="docs/screenshots/export.png" alt="The Export page with finished files" /><br />The whole video, single tracks, and a Premiere timeline.</td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/system-check.svg" width="22" alt="" /> System check</b><br /><img src="docs/screenshots/system-check.png" alt="System check with versions and updates" /><br />What is installed, its version, and buttons to install, update or repair.</td><td width="50%"><b><img src="docs/images/panels/preferences.svg" width="22" alt="" /> Settings</b><br /><img src="docs/screenshots/settings.png" alt="The Settings page" /><br />Folders, tools, models, AI, and Check and fix under Rendering.</td></tr>
<tr><td width="50%"><b><img src="docs/images/panels/timeline.svg" width="22" alt="" /> Music and sounds</b><br /><img src="docs/screenshots/sounds.png" alt="The music panel with the beat under the tracks" /><br />Music that goes down under the voice, cuts on the beat, and sound effects.</td><td width="50%"><b><img src="docs/images/panels/clone-voice.svg" width="22" alt="" /> Urdu</b><br /><img src="docs/screenshots/urdu.png" alt="The rules shown before the Urdu model is downloaded" /><br />The rules of the Urdu model come first. Nothing downloads before you agree.</td></tr>
</table>

The pictures come from the app's own test, with made-up projects.

## From a topic to a finished video

1. **New video.** Give a topic, a script, a transcript with time codes, or your own footage. A transcript keeps its exact timing.
2. **Research.** An idea typed into the start box on Home is researched at once. Add links, files and pictures first if you have them. The facts come back with their source, publisher and date, and say
   whether something was measured or only claimed. Tick the ones to use, ask it to dig deeper, then approve.
3. **Script.** Written only from the facts you approved, with a source mark on every factual line. Edit it, or rewrite one part with a note.
4. **Animation plan.** Before anything is drawn, the plan for every track: story, lists, titles, pictures, captions and sounds.
   Approve it, or write what to change.
5. **Storyboard.** One card per scene with a real still in your style. Approve a scene, or write what to change and only that scene is made again.
   Suggestions for images and video are links. Nothing is downloaded: files you drop on a scene are copied into the project's folder.
   Choose how a picture moves and click the spot that matters. For a web page, give the address and the words to mark, and the app takes the picture.
6. **Animate and preview.** The voice reads the script and the whole video plays in the app, in 16:9 and 9:16. Click a spot in the picture
   and write what should change there: only that scene is made again. Look at each track alone, change the voice's speed, pitch and pauses
   for all of it or one line, add music and sound effects, proofread the subtitles, add name titles, and go back to any version. Every video is measured for fast flashing before you approve it.
7. **Export.** Choose the shapes and what to make: the whole video, tracks with a transparent background, a Premiere timeline with every track
   on its own layer. Subtitle files, a transcript and the credits always come with it. Earlier exports are kept.

## Word by word transcripts

Open **Transcribe**, choose a video or audio file and its language. Whisper runs on this PC. You get every word with its time, which you can
correct and save as a transcript, SRT or VTT, or send on with **Use for animations**.

## Choose your AI

Claude Code or ChatGPT, through their own official programs and your own subscription. VEditor never reads or stores a login. Choose one in
Settings, AI provider, and another one for a project or a single step. When one can't answer, the other takes over and the app says so.

## Cut a talking head recording

Choose **My footage**, add the recording and open **Talking head**. VEditor works on a checked copy, so your own file is never changed.

1. The pauses are already out. The sliders set what counts as silence, how long a pause may be, and the room left around speech.
2. **Make the transcript**, then cut or put back any line. **Find mistakes** marks restarts and remarks; it sends only the text.
3. Drag over the waveform to cut or keep any other part. Undo works on all of it.
4. **Cut the video** makes the MP4, subtitles and a Premiere timeline. The picture is cut hard; the sound gets a Constant Power crossfade,
   3 frames long unless you change it.
5. Make a **storyboard** and the graphics go on top: on a card beside you, or over the whole picture, timed to your words.

## Make it yours

![The animation styles](docs/screenshots/styles.jpg)

- **Styles.** 52 ways to animate, such as paper cut-outs, a whiteboard, pixel games or small 3D worlds. Each has its own movement, backdrop,
  titles and scene changes. Choose one and it plays.
- **3D motion.** Clean 3D like a product film: rounded objects in glass and satin, soft studio light and a gliding camera. Words stay flat
  and sharp on top, in your fonts. It renders 2 to 3 times slower and uses the graphics card. Nothing is downloaded for it.
- **Check and fix.** Every new animation is looked at, fixed and looked at again before you see it, with the verdict on its card. Settings,
  Rendering: on or off, and 1 to 5 rounds (2 by default). Write a note on a card and it is made again with your note.
- **Reference folders.** Settings, Folders. Your notes, rules, SOPs and pictures go with the plan, new animations, the script and the social
  posts. They are only read. Animations, **What the AI reads**, shows them.
- **Full-screen B-roll.** Over a talking head, each idea gets its own screen, cut on the words, with your own photos first. Choose Calm,
  Normal or Busy.
- **Colours and fonts** are separate, so any set works with any style. Paste hex codes and choose 1 to 3 fonts.
- **Your own style.** Mix the parts by hand or describe what you want to the AI. Every change is a version you can go back to, and **Restore**
  brings back the original.
- **Subtitles.** 12 caption styles, with Urdu in Jameel Noori Nastaleeq when that font is on your PC.
- **Styles with their own world.** Vox, Map route, Kinetic type, PS2, Chalkboard and Comic book each have their own graphics: what every one
  looks like, and what that style never shows, is in [docs/styles](docs/styles).
- **Voices.** On the Voices page or in the Brief, press **Record my voice** and read a few lines in English or Urdu, or choose a recording. Clone only your own voice, or one you have permission to use.
  A cloned voice stays on the PC it was made on.
- **Ways of speaking.** Calm, Energetic, Trailer, Narrator, Conversational and News, for a whole video or one line. Hear each in the voice you
  chose, make your own with a name, or record yourself speaking that way so a cloned voice copies it.
- **Urdu in your own voice.** Needs the optional OmniVoice model (3.4 GB). **Non-commercial use only (CC BY-NC): not for paid, client or
  monetized videos.** The app says so before the download and again before an export, and writes the credit for you.
- **Sound effects.** Small sounds for things that land, turn or get drawn. Choose **Off**, **On their own track** or **In the animations** for
  each project. They are made on your PC, and you can ask for one in your own words. Music is never added by itself.
  Two optional models can listen to the result: CLAP keeps the take that fits its words best, and AST notices a sound that is heard as something else.
- **Offline mode.** In Settings, Models. Voices and transcripts then run only from this PC. A missing model is named, with an Install button next to it.
- **Optional engines.** In Settings, with what each one does and whether your PC can run it. **Install** does everything in one click, and nothing downloads before that.
- **Small by itself.** The program is about 12 MB. Settings, Storage shows what every downloaded model takes, with a **Remove** button.

## Build it from source

You also need Git, Node.js, and Rust with the Microsoft C++ build tools.

```powershell
gh repo clone <owner>/veditor
cd veditor
npm install
npm --prefix engine install
npm run app:build      # the program: src-tauri\target\release\veditor.exe
npm run setup:build    # the setup file, in src-tauri\target
```

Licensed fonts and private looks stay on the PC they belong to, so they are not in the repository or the setup file.

## What is in this repository

| Folder | What it is |
|---|---|
| `src/` | The screens (React) |
| `src-tauri/src/` | The shell (Rust): `settings.rs`, `projects.rs`, `jobs.rs` (the queue), `checks.rs`, `tools.rs` and `tools.ps1` (install, update, repair), `engines.rs` (what runs on this PC), `library.rs` (own looks and voices), `main.rs` (window, tray, commands) |
| `engine/` | The app's own copy of the general graphics and the Python pipeline. `explainer-studio` next door is not used or changed, except that its Python environment (`pipeline\.venv`) is run from where it is |
| `shared/modes.json` | Kinds of video, their stages and tracks. Add a mode here |
| `shared/platforms.json`, `shared/engines.json` | Lengths per platform, and every speech and voice engine with its needs, licence and source |
| `engine/src/styles.ts`, `engine/src/story/` | The animation styles, and the scenes every style can draw in 16:9 and 9:16 |
| `shared/kits.json`, `engine/src/story/kits/` | The graphics only one style has: what the planner is told about them, and how they are drawn |
| `engine/src/look.ts` | The format of a style you make yourself (parts, colours, fonts, subtitles, inspiration) |
| `engine/studio/` | Research, script, storyboard, transcripts and voices. `llm.py` is the only place that talks to an AI |
| `engine/rules/motion.md` | Rules for movement, flashing and facts that every graphics prompt gets |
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
npm run test:app     # builds a test copy and drives its real window end to end, in a temp folder (about 8 minutes)
```

A pipeline task talks to the app by printing lines that start with `@@` and hold JSON: `progress`, `stage`, `result`
(`engine/studio/progress.py`). Everything else it prints goes to that task's log.

The marked parts of this README (badges, version, features, roadmap) are refreshed by every commit from `docs/status.json`,
`package.json` and `Cargo.toml`. Change them there. The rest is written by hand.

## Roadmap

<!-- auto:roadmap -->
1. **App and foundations** (done): window, projects, queue, system check, styles, voices, clean-up
2. **Talking head** (done): cuts, retakes, seamless audio and a Premiere file for camera footage
3. **Topic to storyboard** (done): research, script, storyboard, animation styles, AI provider, transcripts
4. **Tracks and preview** (done): separate tracks, 9:16 layouts, live preview, notes and undo
5. **Images** (done): moving pictures, several in a scene, before and after, web pages
6. **Export** (done): final files, installer and shortcut
7. **Styles that do their own thing** (in progress): graphics and a preview of its own for every style, then more styles
<!-- /auto:roadmap -->

The full plan is in [docs/APP_PLAN.md](docs/APP_PLAN.md).

## Credits

- 15 styles follow the ideas in [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) by Artem Novitckii (MIT).
  They are drawn again here, for 16:9 and 9:16. The app names the source of each.
- 9 styles follow openly licensed skills in [community-video-editing-skills](https://github.com/subclip-app/community-video-editing-skills),
  named in the app with their authors.
- The caption styles follow [auto-captions-skill](https://github.com/social-media-skills/auto-captions-skill) (MIT), and the motion rules
  borrow from [motion-skills](https://github.com/iart-ai/motion-skills) (MIT).
- Sound effects are planned and made with ideas and tools from [earshot](https://github.com/Leonxlnx/earshot) and
  [sfxwright](https://github.com/m4bwav/sfxwright) (both MIT). They are downloaded when you press **Install**, not kept here.
- 3D motion is drawn with [Three.js](https://threejs.org) (MIT), and lip sync can use the optional
  [Rhubarb Lip Sync](https://github.com/DanielSWolf/rhubarb-lip-sync) (MIT), downloaded only when you install it.
- Some writing rules are short adaptations of ideas in [creative-writing-skills](https://github.com/haowjy/creative-writing-skills) (Apache 2.0)
  and [pm-claude-skills](https://github.com/mohitagw15856/pm-claude-skills) (MIT). No text is copied.
- Urdu speech: [OmniVoice](https://github.com/k2-fsa/OmniVoice). Its model is CC BY-NC 4.0, for non-commercial use only.
- Trailer music: Funk Finesse. Only the finished trailer is here, not the track.
- Map shapes: [Natural Earth](https://www.naturalearthdata.com), public domain.

Style names that mention a channel, a game or a company only describe the kind of picture. None of them made or approved this app.
