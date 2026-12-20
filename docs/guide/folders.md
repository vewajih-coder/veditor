# Folders

[Back to the guide](README.md)

| What | Where it starts | Change it | Safe to delete |
|---|---|---|---|
| The program | `%LOCALAPPDATA%\VEditor` | In the setup, when you install | Uninstall it instead |
| Engine parts (Remotion, Python tools) | `engine` in the program's folder | Settings, Tools | Yes. System check installs them again |
| Settings | `%USERPROFILE%\.veditor\settings.json` | No | Only to start afresh |
| Logs | `%USERPROFILE%\.veditor\logs` | No | Yes, with Clean up |
| Projects | What you chose on the first start | Settings, Folders, Projects folder | No. These are your videos |
| Finished videos | `renders` in each project | Settings, Folders, Exports folder | When you have them somewhere else |
| Cloned voices | `_VEditor\my-voices` in the projects folder | Settings, Folders, Voices folder | No. A voice can not be made again without its recording |
| Your own styles | `_VEditor\looks` in the projects folder | Goes with the projects folder | No |
| Caches and test files | `cache`, `temp`, `test` and `voices` in `_VEditor` | Goes with the projects folder | Yes, with Clean up |
| Models | `%USERPROFILE%\.cache\huggingface` | Settings, Folders, Models folder | With Remove in Settings, Storage |
| Optional engines | `veditor-engines` in the models folder | Goes with the models folder | With Remove in Settings, Storage |

Paste a path such as `%USERPROFILE%\.veditor` into the address bar of File Explorer to open it.

## Inside a project

| Folder | What is in it |
|---|---|
| `project.json` | The Brief |
| `sources` | Your recording, copied and checked |
| `research`, `script`, `storyboard` | What each step made and what you approved |
| `assets` | Pictures and clips you linked |
| `audio` | The voice with its takes, the music and the sounds |
| `tracks` | The moving tracks and all their versions |
| `renders` | Finished videos, one folder per export |
| `versions` | Earlier cuts and other replaced files |
| `.build`, `.cache` | Working files. Safe to delete |

To keep a project or take it to another PC, copy its whole folder. **Open a folder** on the Projects page opens it there. A cloned voice is
not inside it, and neither is a style you made yourself.

## Back up

Copy your projects folder and `%USERPROFILE%\.veditor\settings.json`. The projects folder holds your voices and styles too, unless you
chose another voices folder. Models and engine parts can be downloaded again.

## Free up space

1. Settings, Storage, **Clean up**: caches and leftovers.
2. Settings, Storage, **Remove** next to models you do not use.
3. Old exports in the `renders` folder of finished projects.
4. Empty the Recycle Bin. What VEditor cleans up waits there.
