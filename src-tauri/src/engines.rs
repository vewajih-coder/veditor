//! The speech and voice engines: what each is for (shared/engines.json), whether it can run on this PC, and the optional ones.
//! An optional engine is one folder, `<models folder>/veditor-engines/<id>`, filled by `studio/optional.py`.

use crate::checks;
use crate::settings::Settings;
use crate::storage;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::path::{Path, PathBuf};

const FILE: &str = include_str!("../../shared/engines.json");

#[derive(Clone, Debug, Deserialize)]
pub struct Need {
    vram: f64,
    ram: f64,
    disk: f64,
}

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Info {
    pub id: String,
    pub name: String,
    pub optional: bool,
    pub size_gb: f64,
    need: Need,
    cpu: String,
}

/// What this PC has, looked up each time it is asked.
#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Pc {
    /// Empty when no NVIDIA card answered.
    pub gpu: String,
    pub vram: f64,
    pub use_gpu: bool,
    pub ram: f64,
    /// Free space where models are kept.
    pub disk: f64,
    pub windows: String,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Fit {
    /// good, slow or no
    pub level: &'static str,
    pub title: String,
    pub why: String,
}

#[derive(Serialize)]
pub struct Engine {
    #[serde(flatten)]
    info: Value,
    /// ready, partly (a download that was stopped) or missing
    state: &'static str,
    detail: String,
    fit: Fit,
    /// What it takes on this disk. 0 when it is part of something else or not there.
    bytes: u64,
}

#[derive(Serialize)]
pub struct Report {
    pc: Pc,
    engines: Vec<Engine>,
}

fn file() -> Vec<Value> {
    serde_json::from_str::<Value>(FILE).expect("shared/engines.json")["engines"].as_array().cloned().unwrap_or_default()
}

pub fn info(id: &str) -> Option<Info> {
    file().into_iter().find(|e| e["id"] == id).map(|e| serde_json::from_value(e).expect("shared/engines.json"))
}

pub fn pc(s: &Settings) -> Pc {
    use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
    let card = checks::ask(Path::new("nvidia-smi"), &["--query-gpu=name,memory.total", "--format=csv,noheader,nounits"], 15).unwrap_or_default();
    let (gpu, vram) = card.lines().next().and_then(|l| l.rsplit_once(',')).map(|(n, m)| (n.trim().to_string(), m.trim().parse::<f64>().unwrap_or(0.0) / 1024.0)).unwrap_or_default();
    let mut m: MEMORYSTATUSEX = unsafe { std::mem::zeroed() };
    m.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
    // `m` has its length set, as the call asks for.
    let ram = if unsafe { GlobalMemoryStatusEx(&mut m) } == 0 { 0.0 } else { m.ullTotalPhys as f64 / 1024f64.powi(3) };
    let build: u32 = checks::ask(Path::new("cmd"), &["/c", "ver"], 5).ok().and_then(|v| v.split('.').nth(2)?.parse().ok()).unwrap_or(0);
    Pc {
        gpu,
        vram,
        use_gpu: s.use_gpu,
        ram,
        disk: checks::free_space(&s.models()).unwrap_or(0) as f64 / 1e9,
        windows: if build >= 22000 { "Windows 11" } else { "Windows 10" }.into(),
    }
}

/// Memory is sold as 8 or 16 GB and reported a little lower.
const SHY: f64 = 0.6;

pub fn fit(e: &Info, pc: &Pc, installed: bool) -> Fit {
    let no = |title: &str, needs: f64, have: f64| Fit { level: "no", title: title.into(), why: format!("It needs {needs:.0} GB, you have {have:.0} GB.") };
    if !installed && pc.disk < e.need.disk {
        return no("Not enough disk space", e.need.disk, pc.disk.floor());
    }
    if pc.ram + SHY < e.need.ram {
        return no("Not enough memory", e.need.ram, pc.ram);
    }
    if e.need.vram == 0.0 && e.cpu == "fast" {
        return Fit { level: "good", title: "Works well on this PC".into(), why: "It needs no graphics card.".into() };
    }
    if e.need.vram == 0.0 {
        return Fit { level: "slow", title: "Works but slow (CPU only)".into(), why: "It is made for the processor and leaves the graphics card alone.".into() };
    }
    let enough = pc.vram + SHY >= e.need.vram;
    if enough && pc.use_gpu {
        return Fit { level: "good", title: "Works well on this PC".into(), why: format!("It needs {:.0} GB of graphics memory, you have {:.0} GB.", e.need.vram, pc.vram) };
    }
    let why = if pc.gpu.is_empty() {
        format!("It needs an NVIDIA card with {:.0} GB, and none was found.", e.need.vram)
    } else if enough {
        "The graphics card is switched off in Settings, Rendering.".into()
    } else {
        format!("It needs {:.0} GB of graphics memory, you have {:.0} GB.", e.need.vram, pc.vram)
    };
    if e.cpu == "slow" {
        Fit { level: "slow", title: "Works but slow (CPU only)".into(), why }
    } else {
        Fit { level: "no", title: if enough { "Needs the graphics card" } else { "Not enough graphics memory" }.into(), why }
    }
}

pub fn root(s: &Settings) -> PathBuf {
    s.models().join("veditor-engines")
}

fn state(dir: &Path) -> &'static str {
    if dir.join("ready.json").is_file() {
        "ready"
    } else if dir.is_dir() {
        "partly"
    } else {
        "missing"
    }
}

/// Is every file of this model on the PC, in one place?
pub fn has_model(s: &Settings, id: &str) -> bool {
    let Some(e) = file().into_iter().find(|e| e["id"] == id) else { return false };
    let Some(repo) = e["repo"].as_str() else { return true };
    let files: Vec<&str> = e["files"].as_array().into_iter().flatten().filter_map(Value::as_str).collect();
    let snapshots = s.models().join("hub").join(format!("models--{}", repo.replace('/', "--"))).join("snapshots");
    let whole = |d: PathBuf| files.iter().all(|f| d.join(f).metadata().is_ok_and(|m| m.len() > 0));
    std::fs::read_dir(snapshots).is_ok_and(|d| d.flatten().any(|x| whole(x.path())))
}

/// Where a model comes from on Hugging Face.
pub fn repo(id: &str) -> Option<String> {
    file().into_iter().find(|e| e["id"] == id).and_then(|e| e["repo"].as_str().map(String::from))
}

/// Does its licence have rules he has to agree to before it is downloaded?
pub fn has_rules(id: &str) -> bool {
    file().into_iter().any(|e| e["id"] == id && e["rules"].as_array().is_some_and(|r| !r.is_empty()))
}

/// Did VEditor install this engine in a folder of its own?
pub fn own(s: &Settings, id: &str) -> bool {
    state(&root(s).join(id)) == "ready"
}

/// Offline mode: what he chose, else on once every normal model is here.
pub fn offline(s: &Settings) -> bool {
    s.offline.unwrap_or_else(|| file().iter().filter(|e| e["optional"] != true).all(|e| has_model(s, e["id"].as_str().unwrap_or_default())))
}

/// The optional engines that are installed.
pub fn installed(s: &Settings) -> Vec<String> {
    file().into_iter().filter(|e| e["optional"] == true).filter_map(|e| e["id"].as_str().map(String::from)).filter(|id| state(&root(s).join(id)) == "ready").collect()
}

/// Clears what a cancelled installation left half made. Finished downloads stay, so the next try is quick.
/// `busy` says whether an engine is being installed right now.
pub fn tidy(s: &Settings, busy: impl Fn(&str) -> bool) {
    for e in file().into_iter().filter(|e| e["optional"] == true) {
        let id = e["id"].as_str().unwrap_or_default();
        let dir = root(s).join(id);
        if state(&dir) == "partly" && !busy(id) {
            let _ = std::fs::remove_dir_all(dir.join("venv"));
        }
    }
}

/// `only` picks some engines. Empty means all of them.
pub fn report(s: &Settings, only: &[String]) -> Report {
    let pc = pc(s);
    let engines = std::thread::scope(|t| {
        let all: Vec<_> = file()
            .into_iter()
            .filter(|e| only.is_empty() || only.iter().any(|id| e["id"] == id.as_str()))
            .map(|info| {
                let pc = &pc;
                t.spawn(move || {
                    let e: Info = serde_json::from_value(info.clone()).expect("shared/engines.json");
                    let (state, detail) = if e.optional {
                        let state = state(&root(s).join(&e.id));
                        (state, match state { "ready" => "Installed", "partly" => "Not installed. Part of it is already downloaded", _ => "Not installed" }.to_string())
                    } else {
                        let c = checks::run(&e.id, s);
                        (if c.ok { "ready" } else { "missing" }, c.detail)
                    };
                    let bytes = size(s, &e.id);
                    Engine { fit: fit(&e, pc, state == "ready"), info, state, detail, bytes }
                })
            })
            .collect();
        all.into_iter().filter_map(|j| j.join().ok()).collect()
    });
    Report { pc, engines }
}

/// The folder of a model in the Hugging Face layout, and the files of it that are really on the disk. Some are only links in its
/// folder, with the file itself beside it in `hub/blobs`.
fn files_of(s: &Settings, id: &str) -> Option<(PathBuf, Vec<PathBuf>)> {
    let e = file().into_iter().find(|e| e["id"] == id)?;
    let hub = s.models().join("hub");
    let dir = hub.join(format!("models--{}", e["repo"].as_str()?.replace('/', "--")));
    let inside = hub.canonicalize().ok()?;
    let mut found: Vec<PathBuf> = std::fs::read_dir(dir.join("snapshots"))
        .into_iter()
        .flatten()
        .flatten()
        .flat_map(|d| e["files"].as_array().into_iter().flatten().filter_map(|f| d.path().join(f.as_str()?).canonicalize().ok()).collect::<Vec<_>>())
        .filter(|f| f.starts_with(&inside) && f.is_file())
        .collect();
    found.sort();
    found.dedup();
    Some((dir, found))
}

fn size(s: &Settings, id: &str) -> u64 {
    let shared = files_of(s, id).map_or(0, |(_, files)| files.iter().filter_map(|f| f.metadata().ok()).map(|m| m.len()).sum());
    shared + storage::size(&root(s).join(id))
}

/// Deletes one engine. It can be downloaded again, so it does not fill the Recycle Bin.
pub fn remove(s: &Settings, id: &str) -> Result<(), String> {
    if info(id).is_none() {
        return Err("That engine can not be removed here.".into());
    }
    if let Some((dir, files)) = files_of(s, id) {
        for f in files {
            std::fs::remove_file(&f).map_err(|e| format!("Could not remove all of it: {e}. Close anything that uses it and try again."))?;
        }
        if dir.is_dir() {
            std::fs::remove_dir_all(&dir).map_err(|e| format!("Could not remove all of it: {e}."))?;
        }
    }
    let dir = root(s).join(id);
    if !dir.is_dir() {
        return Ok(());
    }
    // Without this file it no longer counts as installed, even when deleting stops halfway.
    let _ = std::fs::remove_file(dir.join("ready.json"));
    std::fs::remove_dir_all(&dir).map_err(|e| format!("Could not remove all of it: {e}. Close anything that uses it and try again."))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pc(vram: f64) -> Pc {
        Pc { gpu: if vram > 0.0 { "Card".into() } else { String::new() }, vram, use_gpu: true, ram: 31.7, disk: 100.0, windows: "Windows 11".into() }
    }
    fn level(id: &str, pc: &Pc) -> (&'static str, String) {
        let f = fit(&info(id).unwrap(), pc, false);
        (f.level, format!("{}. {}", f.title, f.why))
    }

    #[test]
    fn every_engine_gets_an_honest_answer() {
        let mine = pc(7.996);
        for id in ["whisper", "whisperx", "kokoro", "qwen3"] {
            assert_eq!(level(id, &mine).0, "good", "{id}");
        }
        assert_eq!(level("kokoro-cpu", &mine).0, "slow");
        // No card, or a small one: the engines that can, use the processor.
        assert_eq!(level("whisper", &pc(0.0)).0, "slow");
        let (l, t) = level("qwen3", &pc(4.0));
        assert_eq!((l, t.as_str()), ("no", "Not enough graphics memory. It needs 6 GB of graphics memory, you have 4 GB."));
        assert!(level("qwen3", &pc(0.0)).1.contains("none was found"));
        let off = Pc { use_gpu: false, ..pc(8.0) };
        assert_eq!((level("qwen3", &off).0, level("kokoro", &off).0), ("no", "slow"));
        assert!(level("qwen3", &off).1.contains("switched off"));
        let full = Pc { disk: 3.9, ..pc(8.0) };
        assert_eq!(level("kokoro-cpu", &full).1, "Not enough disk space. It needs 5 GB, you have 3 GB.");
        assert_eq!(fit(&info("qwen3").unwrap(), &full, true).level, "good"); // already downloaded
        assert_eq!(level("qwen3", &Pc { ram: 7.9, ..pc(8.0) }).0, "no");
        assert_eq!(level("kokoro-cpu", &Pc { ram: 3.8, ..pc(0.0) }).0, "slow");
    }

    #[test]
    fn this_pc_is_read() {
        let p = super::pc(&Settings::default());
        assert!(p.ram > 1.0 && p.disk > 0.0 && p.windows.starts_with("Windows 1"), "{p:?}");
    }

    #[test]
    fn only_the_chosen_engine_is_removed() {
        let d = tempfile::tempdir().unwrap();
        let s = Settings { models_dir: d.path().to_string_lossy().into_owned(), ..Default::default() };
        let one = root(&s).join("kokoro-cpu");
        std::fs::create_dir_all(one.join("venv")).unwrap();
        assert_eq!(state(&one), "partly");
        std::fs::write(one.join("ready.json"), "{}").unwrap();
        std::fs::create_dir_all(d.path().join("hub/models--a")).unwrap();
        assert_eq!(installed(&s), ["kokoro-cpu"]);
        tidy(&s, |_| false);
        assert!(one.join("venv").is_dir()); // installed ones are never touched
        std::fs::create_dir_all(root(&s).join("whisper-small/venv")).unwrap();
        std::fs::create_dir_all(root(&s).join("whisper-small/cache")).unwrap();
        tidy(&s, |_| true);
        assert!(root(&s).join("whisper-small/venv").is_dir());
        tidy(&s, |_| false);
        assert!(!root(&s).join("whisper-small/venv").exists() && root(&s).join("whisper-small/cache").is_dir());
        for bad in ["../hub", "", ".", "models--a"] {
            assert!(remove(&s, bad).is_err(), "{bad}");
        }
        remove(&s, "kokoro-cpu").unwrap();
        assert!(!one.exists() && d.path().join("hub/models--a").is_dir());
        // A model of the normal ones: only its own folder goes, and its size is that of its files.
        let snap = d.path().join("hub/models--hexgrad--Kokoro-82M/snapshots/abc");
        std::fs::create_dir_all(&snap).unwrap();
        std::fs::write(snap.join("config.json"), "12345").unwrap();
        assert_eq!(size(&s, "kokoro"), 5);
        remove(&s, "kokoro").unwrap();
        assert!(size(&s, "kokoro") == 0 && d.path().join("hub/models--a").is_dir() && !d.path().join("hub/models--hexgrad--Kokoro-82M").exists());
    }

    #[test]
    fn offline_by_itself_only_when_every_model_is_whole() {
        let d = tempfile::tempdir().unwrap();
        let mut s = Settings { models_dir: d.path().to_string_lossy().into_owned(), ..Default::default() };
        assert!(!offline(&s) && !has_model(&s, "qwen3"));
        for e in file().iter().filter(|e| e["repo"].is_string()) {
            let dir = d.path().join("hub").join(format!("models--{}", e["repo"].as_str().unwrap().replace('/', "--"))).join("snapshots/abc");
            for f in e["files"].as_array().unwrap() {
                let f = dir.join(f.as_str().unwrap());
                std::fs::create_dir_all(f.parent().unwrap()).unwrap();
                std::fs::write(f, "x").unwrap();
            }
        }
        assert!(offline(&s));
        s.offline = Some(false);
        assert!(!offline(&s));
        s.offline = None;
        std::fs::remove_file(d.path().join("hub/models--Qwen--Qwen3-TTS-12Hz-1.7B-Base/snapshots/abc/speech_tokenizer/model.safetensors")).unwrap();
        assert!(!has_model(&s, "qwen3") && !offline(&s));
    }
}
