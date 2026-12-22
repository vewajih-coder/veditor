//! Where the app keeps its own data, and the settings file.
//!
//! Only settings, logs and the window's own browser data live in `~/.veditor` (or `VEDITOR_HOME`). Everything the app
//! makes goes into the projects folder he chose. Tools are found, never hardcoded:
//! an empty path in the settings means "look for it".

use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

pub const OWN: &str = "_VEditor";

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct WindowBox {
    pub x: i32,
    pub y: i32,
    pub width: u32,
    pub height: u32,
    pub maximized: bool,
}

impl Default for WindowBox {
    fn default() -> Self {
        Self { x: i32::MIN, y: i32::MIN, width: 0, height: 0, maximized: false }
    }
}

#[derive(Clone, Debug, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase", default)]
pub struct Settings {
    /// The one folder the app works in. Empty until he chooses it on the first start.
    pub projects_dir: String,
    /// Empty: finished videos go into the project's own `renders` folder.
    pub output_dir: String,
    /// Empty: the Windows fonts folder.
    pub fonts_dir: String,
    /// Pictures, videos and inspiration to choose from. Read, never changed.
    pub media_dir: String,
    /// Empty: the Hugging Face folder other tools on this PC also use.
    pub models_dir: String,
    /// His cloned voices. Empty: `_VEditor/my-voices` in the projects folder.
    pub voices_dir: String,
    /// Music and sound effects to choose from. Read, never changed.
    pub music_dir: String,
    pub sounds_dir: String,
    pub engine_dir: String,
    pub python: String,
    pub node: String,
    pub claude: String,
    pub codex: String,
    /// Which AI does the thinking: "claude" or "codex" (ChatGPT). Empty: Claude.
    pub ai: String,
    /// The other one takes over when the chosen one is at its limit or signed out.
    pub ai_fallback: bool,
    /// Empty: ask for each new video.
    pub default_look: String,
    /// Other colours and fonts on that style. Empty: its own.
    pub default_palette: String,
    /// How subtitles look in new videos. Empty: as the style has them.
    pub default_subtitles: Option<serde_json::Value>,
    pub default_voice: String,
    /// Ways of speaking he saved under a name. The ready-made ones are in shared/ways.json.
    pub ways: Vec<serde_json::Value>,
    /// Sound effects in new videos: "track", "baked" or "off".
    pub default_sfx: String,
    pub use_gpu: bool,
    /// Models load only from this PC and none is downloaded on the way. Empty: on as soon as they are all here.
    pub offline: Option<bool>,
    /// Projects opened from outside `projects_dir`.
    pub other_projects: Vec<String>,
    pub last_project: String,
    pub checked_once: bool,
    pub sidebar_collapsed: bool,
    /// The app's own motion: "system" (follow Windows), "full", "reduced" (fades only) or "off".
    /// It never changes the animations in his videos.
    pub app_motion: String,
    /// Keeps the computer from sleeping while a task runs (never the screen). It can sleep again when the last one ends.
    pub keep_awake: bool,
    /// How many new animations are made at the same time, 1 to 4.
    pub make_at_once: u8,
    /// Check and fix: every new animation is looked at, fixed and looked at once more.
    pub check_animations: bool,
    /// How many checks at most, 1 to 5: check, fix, check again is 2.
    pub check_rounds: u8,
    pub window: WindowBox,
    /// Confirmation dialogs he ticked "Do not show this again" on. Settings can bring them back.
    pub skip_confirm: Vec<String>,
    /// More folders of his media library, beside `media_dir`. Read, never changed.
    pub library_dirs: Vec<String>,
    /// His reference folders: notes, rules, SOPs and pictures the AI reads when it plans and makes. Only read, never changed.
    pub reference_dirs: Vec<String>,
    /// Pictures and clips picked from the library are copied into the project. Off: used where they are.
    pub copy_picked: bool,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            projects_dir: String::new(),
            output_dir: String::new(),
            fonts_dir: String::new(),
            media_dir: String::new(),
            models_dir: String::new(),
            voices_dir: String::new(),
            music_dir: String::new(),
            sounds_dir: String::new(),
            engine_dir: String::new(),
            python: String::new(),
            node: String::new(),
            claude: String::new(),
            codex: String::new(),
            ai: String::new(),
            ai_fallback: true,
            default_look: String::new(),
            default_palette: String::new(),
            default_subtitles: None,
            default_voice: String::new(),
            ways: vec![],
            default_sfx: "track".into(),
            use_gpu: true,
            offline: None,
            other_projects: vec![],
            last_project: String::new(),
            checked_once: false,
            sidebar_collapsed: false,
            app_motion: "system".into(),
            keep_awake: true,
            make_at_once: 3,
            check_animations: true,
            check_rounds: 2,
            window: WindowBox::default(),
            skip_confirm: vec![],
            library_dirs: vec![],
            reference_dirs: vec![],
            copy_picked: true,
        }
    }
}

pub fn home() -> PathBuf {
    match std::env::var_os("VEDITOR_HOME") {
        Some(p) if !p.is_empty() => PathBuf::from(p),
        _ => dirs::home_dir().unwrap_or_default().join(".veditor"),
    }
}

/// Write a file so that a crash halfway leaves the old one in place.
pub fn write_atomic(path: &Path, text: &str) -> Result<(), String> {
    let show = |e: std::io::Error| format!("Could not save {}: {e}", path.display());
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(show)?;
    }
    let mut tmp = path.as_os_str().to_owned();
    tmp.push(".tmp");
    fs::write(&tmp, text).map_err(show)?;
    fs::rename(&tmp, path).map_err(show)
}

pub fn load(dir: &Path) -> Settings {
    let s = read(dir);
    crate::jobs::KEEP_AWAKE.store(s.keep_awake, std::sync::atomic::Ordering::Relaxed);
    s
}

fn read(dir: &Path) -> Settings {
    let path = dir.join("settings.json");
    let Ok(text) = fs::read_to_string(&path) else { return Settings::default() };
    serde_json::from_str(&text).unwrap_or_else(|e| {
        // Keep the unreadable file so nothing typed into it is lost.
        crate::log(&format!("settings.json could not be read ({e}); using defaults"));
        let _ = fs::rename(&path, dir.join("settings.unreadable.json"));
        Settings::default()
    })
}

pub fn save(dir: &Path, s: &Settings) -> Result<(), String> {
    crate::jobs::KEEP_AWAKE.store(s.keep_awake, std::sync::atomic::Ordering::Relaxed);
    write_atomic(&dir.join("settings.json"), &serde_json::to_string_pretty(s).map_err(|e| e.to_string())?)
}

/// Look for `rel` in the folder of the app and in each folder above it.
fn find_upwards(rel: &str) -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    exe.ancestors().skip(1).map(|d| d.join(rel)).find(|p| p.exists())
}

/// The Path this app started with, then the one Windows has now: a tool that was just installed is only on the second.
pub fn path() -> std::ffi::OsString {
    let read = |root, key: &str| {
        use std::os::windows::ffi::OsStringExt;
        use windows_sys::Win32::System::Registry::{RegGetValueW, RRF_RT_REG_SZ};
        let wide = |t: &str| t.encode_utf16().chain([0]).collect::<Vec<u16>>();
        let (key, name) = (wide(key), wide("Path"));
        let mut text = vec![0u16; 32768];
        let mut bytes = (text.len() * 2) as u32;
        // Both names are zero-ended, and `bytes` is the size of `text`.
        let error = unsafe { RegGetValueW(root, key.as_ptr(), name.as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), text.as_mut_ptr().cast(), &mut bytes) };
        let end = text.iter().position(|c| *c == 0).unwrap_or(0);
        (error == 0).then(|| std::ffi::OsString::from_wide(&text[..end]))
    };
    use windows_sys::Win32::System::Registry::{HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE};
    let now = [read(HKEY_LOCAL_MACHINE, r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment"), read(HKEY_CURRENT_USER, "Environment")];
    let mut all: Vec<PathBuf> = vec![];
    for one in std::env::var_os("PATH").into_iter().chain(now.into_iter().flatten()) {
        all.extend(std::env::split_paths(&one).filter(|d| !d.as_os_str().is_empty() && !all.contains(d)).collect::<Vec<_>>());
    }
    std::env::join_paths(all).unwrap_or_else(|_| std::env::var_os("PATH").unwrap_or_default())
}

pub fn on_path(name: &str) -> Option<PathBuf> {
    std::env::split_paths(&path()).map(|d| d.join(name)).find(|p| p.is_file())
}

/// Offered on the first start: in the Documents folder of whoever is signed in, wherever Windows keeps it.
pub fn suggested_projects() -> PathBuf {
    dirs::document_dir().or_else(dirs::home_dir).unwrap_or_default().join("VEditor").join("Projects")
}

impl Settings {
    /// For the test videos, which never ask.
    pub fn look_and_voice(&self) -> (String, String) {
        let or = |s: &str, other: &str| if s.is_empty() { other.to_string() } else { s.to_string() };
        (or(&self.default_look, "clean"), or(&self.default_voice, "am_michael"))
    }

    pub fn projects(&self) -> Result<PathBuf, String> {
        match self.projects_dir.as_str() {
            "" => Err("Choose your projects folder first, in Settings, Folders.".into()),
            p => Ok(PathBuf::from(p)),
        }
    }

    /// The app's own corner of the projects folder: test video, voices, looks, temporary render files.
    pub fn own(&self) -> Result<PathBuf, String> {
        Ok(self.projects()?.join(OWN))
    }

    /// The index of his media library: small pictures and descriptions, kept here and never inside the library.
    pub fn media_index(&self) -> Result<PathBuf, String> {
        Ok(self.own()?.join("library"))
    }

    /// Every folder of his media library: the media folder first, then the others he added.
    pub fn library_roots(&self) -> Vec<String> {
        let mut out: Vec<String> = vec![];
        for d in std::iter::once(&self.media_dir).chain(&self.library_dirs) {
            if !d.trim().is_empty() && !out.iter().any(|o| o.eq_ignore_ascii_case(d)) {
                out.push(d.clone());
            }
        }
        out
    }

    pub fn looks(&self) -> Result<PathBuf, String> {
        Ok(self.own()?.join("looks"))
    }

    pub fn voices(&self) -> Result<PathBuf, String> {
        match self.voices_dir.as_str() {
            "" => Ok(self.own()?.join("my-voices")),
            p => Ok(PathBuf::from(p)),
        }
    }

    pub fn fonts(&self) -> PathBuf {
        match self.fonts_dir.as_str() {
            "" => PathBuf::from(std::env::var_os("WINDIR").unwrap_or("C:\\Windows".into())).join("Fonts"),
            p => PathBuf::from(p),
        }
    }

    /// What Hugging Face calls HF_HOME; the models are in its `hub` folder.
    pub fn models(&self) -> PathBuf {
        if !self.models_dir.is_empty() {
            return PathBuf::from(&self.models_dir);
        }
        std::env::var_os("HF_HOME").map(PathBuf::from).unwrap_or_else(|| dirs::home_dir().unwrap_or_default().join(".cache/huggingface"))
    }

    pub fn engine(&self) -> Option<PathBuf> {
        if !self.engine_dir.is_empty() {
            return Some(PathBuf::from(&self.engine_dir));
        }
        find_upwards(r"engine\render.mjs").and_then(|p| p.parent().map(Path::to_path_buf))
    }

    pub fn python(&self) -> Option<PathBuf> {
        if !self.python.is_empty() {
            return Some(PathBuf::from(&self.python));
        }
        // The environment System check made, once it is whole. Else the one the existing explainer-studio folder already uses.
        let own = self.engine().map(|e| e.join(".venv")).filter(|d| d.join("ready.json").is_file()).map(|d| d.join(r"Scripts\python.exe")).filter(|p| p.is_file());
        own.or_else(|| find_upwards(r"explainer-studio\pipeline\.venv\Scripts\python.exe"))
    }

    pub fn node(&self) -> Option<PathBuf> {
        if !self.node.is_empty() {
            return Some(PathBuf::from(&self.node));
        }
        on_path("node.exe")
    }

    pub fn claude(&self) -> Option<PathBuf> {
        if !self.claude.is_empty() {
            return Some(PathBuf::from(&self.claude));
        }
        on_path("claude.exe").or_else(|| dirs::home_dir().map(|h| h.join(".local/bin/claude.exe")).filter(|p| p.is_file()))
    }

    /// Codex, the program ChatGPT works through.
    pub fn codex(&self) -> Option<PathBuf> {
        if !self.codex.is_empty() {
            return Some(PathBuf::from(&self.codex));
        }
        let own = dirs::data_local_dir().map(|d| d.join(r"Programs\OpenAI\Codex\bin\codex.exe")).filter(|p| p.is_file());
        on_path("codex.exe").or(own).or_else(|| on_path("codex.cmd"))
    }

    pub fn transcripts(&self) -> Result<PathBuf, String> {
        Ok(self.own()?.join("transcripts"))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suggests_documents_of_the_signed_in_user() {
        let p = suggested_projects();
        assert!(p.is_absolute() && p.ends_with(r"VEditor\Projects") && p.starts_with(dirs::document_dir().unwrap()));
    }

    #[test]
    fn settings_round_trip_and_survive_missing_fields() {
        let d = tempfile::tempdir().unwrap();
        let s = Settings { default_look: "paper-red".into(), use_gpu: false, ..Default::default() };
        save(d.path(), &s).unwrap();
        assert_eq!(load(d.path()), s);
        fs::write(d.path().join("settings.json"), r#"{"defaultLook":"mint-lab"}"#).unwrap();
        let s = load(d.path());
        assert_eq!(s.default_look, "mint-lab");
        assert!(s.use_gpu);
        assert_eq!(s.app_motion, "system");
    }

    #[test]
    fn unreadable_settings_are_kept_aside() {
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("settings.json"), "{oops").unwrap();
        assert_eq!(load(d.path()), Settings::default());
        assert_eq!(fs::read_to_string(d.path().join("settings.unreadable.json")).unwrap(), "{oops");
    }
}
