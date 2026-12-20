# Install and first start

[Back to the guide](README.md)

## What your PC needs

| | Needed | Good to know |
|---|---|---|
| Windows | Windows 11, 64-bit | That is where it is made and tested |
| Graphics card | NVIDIA with 8 GB | Without one, the voices and transcripts have slower versions for the processor. Cloned voices need the card |
| Memory | 16 GB or more | Cloning a voice asks for 12 GB, the other models for 4 to 8 GB |
| Free disk | About 20 GB for everything | The setup file is small. The parts and models below download when you press their button |
| AI | Claude Code or ChatGPT (Codex), with your own subscription | For research, scripts, storyboards and changes to the animations. Cutting, transcripts and voices work without it |

## Install from the setup file

1. Open the **Releases** page of this repository and download `VEditor-<version>-setup.exe`. While the repository is private, you have to be
   signed in to GitHub with an account that may see it.
2. Open the file. It installs for your Windows account only, in `%LOCALAPPDATA%\VEditor`. It does not ask for an administrator, and it adds
   no firewall rule, driver or service.
3. VEditor is now in the Start menu and, if you left that box ticked, on the desktop.

**Windows may show "Windows protected your PC".** The setup file has no paid certificate, so Windows does not know who made it. If you
downloaded it from this repository, choose **More info**, then **Run anyway**.

To be sure the file is the one that was published, compare its SHA-256 with the `.sha256` file next to it on the Releases page:

```powershell
Get-FileHash .\VEditor-0.2.0-setup.exe
```

## The first start

1. **Choose your projects folder.** Every video gets its own folder in it. VEditor suggests `VEditor\Projects` in your Documents. If your
   Documents are in OneDrive, use **Browse** and choose a folder outside it, or every video is uploaded.
2. **Connect an AI.** Press **Install** or **Sign in** on the Claude Code or ChatGPT card. Their own program opens its own sign-in. VEditor
   never sees or keeps your password, and you need no API key. You can also do this later, in Settings, AI provider.
3. **System check** opens. Press **Install** next to what is missing, from top to bottom:

| Part | What it is for | Download |
|---|---|---|
| Node.js | Runs the animation engine. Windows asks for permission | 40 MB |
| FFmpeg | Cuts and joins video and sound | 250 MB |
| Remotion | Draws the animations | 400 MB |
| Python tools | Run the voices and transcripts | 4 GB |
| Whisper | Turns speech into timed words | 3.1 GB |
| Kokoro | The built-in voices | 0.4 GB |
| Qwen3-TTS | Only for a cloned voice | 4.6 GB |

   Nothing downloads before you press its button. You can stop a download, and **Retry** is there when one fails. The first video also
   fetches a small copy of Chrome that Remotion draws with (about 300 MB on the disk).

4. Press **Make a 10-second test video** at the bottom of the page. It speaks, draws and renders without using the AI. When it plays,
   everything works.

## Update

Close VEditor, download the newer setup file and run it. If the setup offers to uninstall the version you have, either choice is fine: your
projects, voices, models and settings are kept outside the program. If it asks whether to remove the engine parts, choose **No**, or they have
to be downloaded again. VEditor never updates by itself.

The tools have their own updates: **System check**, **Check for updates**, then **Update** next to a row. Remotion and the Python tools stay at
the versions VEditor was tested with.

## Remove

Windows Settings, Apps, Installed apps, VEditor, **Uninstall**. It asks whether the downloaded engine parts (about 5 GB) may go as well.

These stay, because they are yours:

- your projects folder, with your finished videos and cloned voices
- the models. Remove them first in VEditor, in Settings, Storage, if you want that space back
- the settings and logs, in `%USERPROFILE%\.veditor`
- Node.js, FFmpeg, Git, Claude Code and Codex, which other programs may use. Windows lists most of them under Installed apps

## Build it yourself

For this you also need Git, Rust and the Microsoft C++ build tools.

```powershell
gh repo clone <owner>/veditor
cd veditor
npm install
npm --prefix engine install
npm run app:build
```

The program is then `src-tauri\target\release\veditor.exe` and runs from that folder. `Install VEditor.cmd` puts it in the Start menu and on
the desktop. `npm run setup:build` makes the setup file in `src-tauri\target`.

## What it does on the network

The engine's own small web server listens only on this PC itself (`127.0.0.1`), so Windows Firewall has nothing to ask. VEditor goes online
for what you ask it to do: the AI, research, pictures of web pages, free picture suggestions, fonts of the styles, and downloads.
