# VEditor

Personal desktop app for this laptop. The plan and the phases are in [docs/APP_PLAN.md](docs/APP_PLAN.md).

**Open it:** double-click `src-tauri\target\release\veditor.exe`. An installer and a Start menu shortcut come in phase 6.

## What is where

| Folder | What it is |
|---|---|
| `src/` | The screens (React) |
| `src-tauri/src/` | The shell (Rust): `settings.rs`, `projects.rs`, `jobs.rs` (the queue), `checks.rs`, `main.rs` (window, tray, commands) |
| `engine/` | The app's own copy of the general graphics and the Python pipeline. `explainer-studio` next door is not used or changed, except that its Python environment (`pipeline\.venv`) is run from where it is |
| `shared/modes.json` | Kinds of video, their stages and tracks. Add a mode here |
| `engine/src/look.ts` | The format of a look he makes himself (colours, fonts, inspiration). Its editor comes in phase 3 |
| `engine/local/` | **Not in git**: private looks, the generated `ae-*` looks, writing rules for one look. `npm install` makes empty ones in a fresh copy |
| `engine/public/fonts/` | **Not in git**: licensed font files |
| `engine/samples/` | The 10-second test and the 30-second sample project |

Settings, logs and the window's browser data are in `.veditor` in the Windows user folder. Everything else the app makes is in the projects folder
he chooses on the first start (Settings, Folders): one folder per video, and `_VEditor` for the test video, voices, looks and
temporary render files.

## Work on it

```powershell
npm run app          # live reload while editing
npm run app:build    # makes the exe
npm test             # quick tests
npm run test:app     # drives the real window end to end, in a temp folder (needs the exe, about 4 minutes)
```

A pipeline task talks to the app by printing lines that start with `@@` and hold JSON: `progress`, `stage`, `result`
(`engine/studio/progress.py`). Everything else it prints goes to that task's log.
