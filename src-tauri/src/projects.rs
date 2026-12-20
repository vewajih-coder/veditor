//! Projects are plain folders with a `project.json`. Anything this version does not know is kept as it was.

use crate::settings::{write_atomic, OWN};
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const FOLDERS: [&str; 11] = ["research", "sources", "script", "storyboard", "tracks", "notes", "assets/images", "assets/videos", "audio", "renders", "versions"];
/// Minutes, for both formats.
const LONGEST: f64 = 20.0;
const MODES: &str = include_str!("../../shared/modes.json");

#[derive(Clone, Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    /// Marks the file as ours; other tools also write files called project.json.
    pub app: String,
    pub version: u32,
    pub name: String,
    pub mode: String,
    pub formats: Vec<String>,
    #[serde(default)]
    pub minutes: Option<f64>,
    pub look: String,
    pub voice: String,
    #[serde(default)]
    pub captions: bool,
    pub tracks: Vec<String>,
    /// The last stage reached.
    pub stage: String,
    #[serde(default)]
    pub direction: String,
    pub created: u64,
    pub modified: u64,
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

#[derive(Clone, Debug, Serialize)]
pub struct Entry {
    pub path: String,
    pub project: Project,
    pub thumb: Option<String>,
    pub video: Option<String>,
    pub vertical: Option<String>,
}

#[derive(Clone, Debug, Default, Deserialize)]
pub struct NewProject {
    pub name: String,
    pub mode: String,
    pub formats: Vec<String>,
    pub look: String,
    pub voice: String,
    #[serde(default)]
    pub minutes: Option<f64>,
    #[serde(default)]
    pub direction: String,
    /// The vertical version: the platform it is for and its own length.
    #[serde(default)]
    pub vertical: Option<Value>,
    /// "Urdu" when it is not English.
    #[serde(default)]
    pub language: String,
}

pub fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_millis() as u64).unwrap_or(0)
}

fn mode(id: &str) -> Result<Value, String> {
    let all: Value = serde_json::from_str(MODES).map_err(|e| e.to_string())?;
    all["modes"].as_array().and_then(|m| m.iter().find(|m| m["id"] == id)).cloned().ok_or(format!("Unknown kind of video: {id}"))
}

fn strings(v: &Value) -> Vec<String> {
    v.as_array().map(|a| a.iter().filter_map(|x| x.as_str().map(String::from)).collect()).unwrap_or_default()
}

/// A folder name Windows accepts, as close to the typed name as possible.
pub fn folder_name(name: &str) -> String {
    let clean: String = name.chars().map(|c| if c.is_control() || r#"<>:"/\|?*"#.contains(c) { ' ' } else { c }).collect();
    let clean = clean.split_whitespace().collect::<Vec<_>>().join(" ");
    let clean: String = clean.chars().take(80).collect();
    let clean = clean.trim_matches(|c| c == '.' || c == ' ').to_string();
    let stem = clean.split('.').next().unwrap_or("").trim().to_uppercase();
    let device = ["CON", "PRN", "AUX", "NUL"].contains(&stem.as_str())
        || (stem.len() == 4 && (stem.starts_with("COM") || stem.starts_with("LPT")) && stem.ends_with(|c: char| c.is_ascii_digit()));
    match (clean.is_empty(), device) {
        (true, _) => "Untitled video".into(),
        (_, true) => format!("{clean} video"),
        _ => clean,
    }
}

fn check(p: &Project) -> Result<(), String> {
    let m = mode(&p.mode)?;
    if p.name.trim().is_empty() {
        return Err("Give the project a name.".into());
    }
    if p.formats.is_empty() || p.formats.iter().any(|f| f != "16:9" && f != "9:16") {
        return Err("Choose 16:9, 9:16 or both.".into());
    }
    let lengths = [p.minutes, p.extra.get("vertical").and_then(|v| v["minutes"].as_f64())];
    if lengths.into_iter().flatten().any(|m| !(m > 0.0 && m <= LONGEST)) {
        return Err("A video can be up to 20 minutes long.".into());
    }
    if !strings(&m["stages"]).contains(&p.stage) {
        return Err(format!("This kind of video has no stage called {}.", p.stage));
    }
    let known = strings(&m["tracks"]);
    match p.tracks.iter().find(|t| !known.contains(t)) {
        Some(t) => Err(format!("This kind of video has no track called {t}.")),
        None => Ok(()),
    }
}

pub fn create(root: &Path, n: NewProject) -> Result<Entry, String> {
    let m = mode(&n.mode)?;
    let t = now();
    let p = Project {
        app: "veditor".into(),
        version: 1,
        name: n.name.trim().into(),
        mode: n.mode,
        formats: n.formats,
        minutes: n.minutes,
        look: n.look,
        voice: n.voice,
        captions: true,
        tracks: strings(&m["tracks"]),
        stage: "brief".into(),
        direction: n.direction,
        created: t,
        modified: t,
        extra: n.vertical.map(|v| ("vertical".to_string(), v)).into_iter().chain((n.language == "Urdu").then(|| ("language".to_string(), "Urdu".into()))).collect(),
    };
    check(&p)?;
    fs::create_dir_all(root).map_err(|e| format!("Could not create {}: {e}", root.display()))?;
    let base = folder_name(&p.name);
    // create_dir fails if the folder exists, so an existing folder is never reused.
    for i in 1..1000 {
        let dir = root.join(if i == 1 { base.clone() } else { format!("{base} {i}") });
        match fs::create_dir(&dir) {
            Ok(()) => {
                for f in FOLDERS {
                    fs::create_dir_all(dir.join(f)).map_err(|e| e.to_string())?;
                }
                write(&dir, &p)?;
                return read(&dir);
            }
            Err(e) if e.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(format!("Could not create {}: {e}", dir.display())),
        }
    }
    Err("There are too many projects with that name.".into())
}

fn write(dir: &Path, p: &Project) -> Result<(), String> {
    write_atomic(&dir.join("project.json"), &serde_json::to_string_pretty(p).map_err(|e| e.to_string())?)
}

pub fn read(dir: &Path) -> Result<Entry, String> {
    let file = dir.join("project.json");
    let text = fs::read_to_string(&file).map_err(|_| format!("{} is not a VEditor project.", dir.display()))?;
    let project: Project = serde_json::from_str(&text).map_err(|e| format!("{} could not be read: {e}", file.display()))?;
    if project.app != "veditor" {
        return Err(format!("{} is not a VEditor project.", dir.display()));
    }
    let have = |rel: &str| Some(dir.join(rel)).filter(|p| p.is_file()).map(|p| p.to_string_lossy().into_owned());
    Ok(Entry { path: dir.to_string_lossy().into_owned(), project, thumb: have("thumb.jpg"), video: crate::story::finished(dir, "16:9").or_else(|| have("renders/video.mp4")).or_else(|| have("renders/talking-head.mp4")), vertical: crate::story::finished(dir, "9:16") })
}

/// Everything the Talking head page shows. Files that are not there yet, or can not be read, are null.
pub fn head(dir: &Path) -> Result<Value, String> {
    read(dir)?;
    let json = |rel: &str| fs::read_to_string(dir.join(rel)).ok().and_then(|t| serde_json::from_str::<Value>(&t).ok());
    let have = |rel: &str| Some(dir.join(rel)).filter(|p| p.is_file()).map(|p| p.to_string_lossy().into_owned());
    let preview = have(".cache/head/preview.mp4");
    Ok(serde_json::json!({
        "footage": json("sources/footage.json"),
        "levels": preview.as_ref().and_then(|_| json(".cache/head/levels.json")),
        "preview": preview,
        "sentences": json("script/transcript.json"),
        "takes": json("script/takes.json"),
        "cut": json("tracks/head.json"),
        "video": have("renders/talking-head.mp4"),
        "premiere": have("renders/talking-head.xml"),
        "rendered": json("renders/talking-head.json"),
    }))
}

/// His cuts. Written whole, so a crash never leaves half a file.
pub fn save_head(dir: &Path, cut: &Value) -> Result<(), String> {
    read(dir)?;
    if !cut["pieces"].is_array() || !cut["settings"].is_object() {
        return Err("The cuts could not be saved: they are not complete.".into());
    }
    write_atomic(&dir.join("tracks/head.json"), &serde_json::to_string(cut).map_err(|e| e.to_string())?)
}

pub fn save(dir: &Path, mut p: Project) -> Result<Entry, String> {
    read(dir)?;
    p.name = p.name.trim().into();
    check(&p)?;
    p.modified = now();
    write(dir, &p)?;
    read(dir)
}

/// Every project in `root` plus the ones opened from elsewhere, newest first.
pub fn list(root: &Path, others: &[String]) -> Vec<Entry> {
    let mut dirs: Vec<PathBuf> = fs::read_dir(root).map(|d| d.flatten().map(|e| e.path()).filter(|p| p.is_dir()).collect()).unwrap_or_default();
    dirs.extend(others.iter().map(PathBuf::from).filter(|p| p.parent() != Some(root)));
    let mut out: Vec<Entry> = dirs.iter().filter_map(|d| read(d).ok()).collect();
    out.sort_by_key(|e| std::cmp::Reverse(e.project.modified));
    out
}

/// To the Recycle Bin, never a permanent delete. Refuses anything that is not one of our projects.
pub fn recycle(dir: &Path) -> Result<(), String> {
    read(dir)?;
    trash::delete(dir).map_err(|e| format!("Windows could not move it to the Recycle Bin: {e}"))
}

fn files(dir: &Path) -> std::io::Result<Vec<(PathBuf, u64)>> {
    let mut out = vec![];
    for e in fs::read_dir(dir)? {
        let p = e?.path();
        if p.is_dir() {
            out.extend(files(&p)?.into_iter().map(|(f, n)| (Path::new(p.file_name().unwrap()).join(f), n)));
        } else {
            out.push((PathBuf::from(p.file_name().unwrap()), p.metadata()?.len()));
        }
    }
    out.sort();
    Ok(out)
}

fn copy_dir(from: &Path, to: &Path) -> std::io::Result<()> {
    fs::create_dir_all(to)?;
    for e in fs::read_dir(from)? {
        let p = e?.path();
        let dest = to.join(p.file_name().unwrap());
        if p.is_dir() {
            copy_dir(&p, &dest)?;
        } else {
            fs::copy(&p, &dest)?;
        }
    }
    Ok(())
}

/// Copy a folder, compare every file's size, and only then give it its real name. A failed copy is cleaned up.
fn copy_checked(from: &Path, to: &Path) -> Result<(), String> {
    let mut partial = to.as_os_str().to_owned();
    partial.push(".partial");
    let partial = PathBuf::from(partial);
    fs::create_dir(&partial).map_err(|e| e.to_string())?;
    let work = || -> Result<(), String> {
        copy_dir(from, &partial).map_err(|e| e.to_string())?;
        if files(from).map_err(|e| e.to_string())? != files(&partial).map_err(|e| e.to_string())? {
            return Err("The copy did not match.".into());
        }
        fs::rename(&partial, to).map_err(|e| e.to_string())
    };
    work().inspect_err(|_| {
        let _ = fs::remove_dir_all(&partial);
    })
}

fn move_dir(from: &Path, to: &Path) -> Result<(), String> {
    match fs::rename(from, to) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::CrossesDevices => {
            copy_checked(from, to)?;
            // The new copy is complete, so a leftover on the old drive is untidy, not a failure.
            if let Err(e) = trash::delete(from) {
                crate::log(&format!("the old copy stayed at {}: {e}", from.display()));
            }
            Ok(())
        }
        Err(e) => Err(e.to_string()),
    }
}

/// Is this folder a project, or inside one?
pub fn inside_project(dir: &Path) -> bool {
    dir.ancestors().any(|d| read(d).is_ok())
}

/// Move every project (and the app's own folder) to a new place. Returns old and new paths, and the projects that
/// could not be moved, which stay exactly where they were.
pub fn move_all(old: &Path, new: &Path) -> (Vec<(String, String)>, Vec<String>) {
    let (mut moved, mut left) = (vec![], vec![]);
    for e in list(old, &[]) {
        let from = PathBuf::from(&e.path);
        let name = from.file_name().unwrap().to_string_lossy().into_owned();
        let to = (1..).map(|i| new.join(if i == 1 { name.clone() } else { format!("{name} {i}") })).find(|p| !p.exists()).unwrap();
        match move_dir(&from, &to) {
            Ok(()) => moved.push((e.path, to.to_string_lossy().into_owned())),
            Err(why) => {
                crate::log(&format!("could not move {}: {why}", e.path));
                left.push(e.path);
            }
        }
    }
    let own = old.join(OWN);
    for e in fs::read_dir(&own).into_iter().flatten().flatten() {
        let to = new.join(OWN).join(e.file_name());
        if e.file_name() != "temp" && !to.exists() {
            if let Err(why) = fs::create_dir_all(new.join(OWN)).map_err(|e| e.to_string()).and_then(|_| move_dir(&e.path(), &to)) {
                crate::log(&format!("could not move {}: {why}", e.path().display()));
            }
        }
    }
    (moved, left)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn new(name: &str, mode: &str) -> NewProject {
        NewProject { name: name.into(), mode: mode.into(), formats: vec!["16:9".into(), "9:16".into()], look: "amber-night".into(), voice: "am_michael".into(), minutes: Some(0.5), ..Default::default() }
    }

    #[test]
    fn create_reopen_and_list() {
        let d = tempfile::tempdir().unwrap();
        let a = create(d.path(), new("My Video", "topic")).unwrap();
        for f in FOLDERS {
            assert!(Path::new(&a.path).join(f).is_dir(), "{f}");
        }
        let b = create(d.path(), new("My Video", "footage")).unwrap();
        assert!(b.path.ends_with("My Video 2"));
        assert!(b.project.tracks.contains(&"head".to_string()));
        assert!(!a.project.tracks.contains(&"head".to_string()));
        fs::create_dir(d.path().join("not a project")).unwrap();
        fs::create_dir(d.path().join("render file")).unwrap();
        fs::write(d.path().join("render file/project.json"), r#"{"mode":"faceless","overlays":[]}"#).unwrap();
        assert_eq!(list(d.path(), &[a.path.clone()]).len(), 2);
    }

    #[test]
    fn saving_keeps_fields_this_version_does_not_know() {
        let d = tempfile::tempdir().unwrap();
        let a = create(d.path(), new("Keep", "script")).unwrap();
        let dir = Path::new(&a.path);
        let mut v: Value = serde_json::from_str(&fs::read_to_string(dir.join("project.json")).unwrap()).unwrap();
        v["future"] = serde_json::json!({"x": 1});
        fs::write(dir.join("project.json"), v.to_string()).unwrap();
        let mut p = read(dir).unwrap().project;
        p.direction = "calm".into();
        let saved = save(dir, p).unwrap().project;
        assert_eq!(saved.extra["future"]["x"], 1);
        assert_eq!(saved.direction, "calm");
    }

    #[test]
    fn moving_everything_keeps_files_and_never_overwrites() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let one = create(a.path(), new("One", "topic")).unwrap();
        fs::write(Path::new(&one.path).join("audio/voice.wav"), "sound").unwrap();
        fs::write(a.path().join("his own file.txt"), "stay").unwrap();
        fs::create_dir_all(a.path().join(OWN).join("looks/mine")).unwrap();
        fs::create_dir(b.path().join("One")).unwrap(); // the name is taken
        let (moved, left) = move_all(a.path(), b.path());
        assert!(left.is_empty());
        assert_eq!(moved, [(one.path.clone(), b.path().join("One 2").to_string_lossy().into_owned())]);
        assert_eq!(fs::read_to_string(b.path().join("One 2/audio/voice.wav")).unwrap(), "sound");
        assert!(b.path().join(OWN).join("looks/mine").is_dir());
        assert!(!Path::new(&one.path).exists());
        assert!(a.path().join("his own file.txt").exists());
        assert!(inside_project(&b.path().join("One 2/audio")) && !inside_project(b.path()));
    }

    #[test]
    fn a_project_in_use_stays_whole_where_it_was() {
        use std::os::windows::fs::OpenOptionsExt;
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let one = create(a.path(), new("One", "topic")).unwrap();
        let file = Path::new(&one.path).join("audio/voice.wav");
        fs::write(&file, "sound").unwrap();
        let held = fs::OpenOptions::new().read(true).share_mode(1).open(&file).unwrap();
        let (moved, left) = move_all(a.path(), b.path());
        drop(held);
        assert!(moved.is_empty());
        assert_eq!(left, [one.path.clone()]);
        assert!(read(Path::new(&one.path)).is_ok() && file.exists());
    }

    #[test]
    fn copies_to_another_drive_are_checked() {
        let (a, b) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let one = create(a.path(), new("One", "topic")).unwrap();
        let to = b.path().join("One");
        copy_checked(Path::new(&one.path), &to).unwrap();
        assert_eq!(files(Path::new(&one.path)).unwrap(), files(&to).unwrap());
        assert!(to.join("versions").is_dir());
        assert!(copy_checked(&a.path().join("gone"), &b.path().join("x")).is_err());
        assert_eq!(fs::read_dir(b.path()).unwrap().count(), 1);
    }

    #[test]
    fn bad_values_are_refused() {
        let d = tempfile::tempdir().unwrap();
        assert!(create(d.path(), new("  ", "topic")).is_err());
        assert!(create(d.path(), new("x", "nope")).is_err());
        assert!(create(d.path(), NewProject { formats: vec![], ..new("x", "topic") }).is_err());
        assert_eq!(fs::read_dir(d.path()).unwrap().count(), 0);
        let a = create(d.path(), new("x", "topic")).unwrap();
        let mut p = a.project.clone();
        p.stage = "cleanup".into();
        assert!(save(Path::new(&a.path), p).is_err());
    }

    #[test]
    fn folder_names_windows_accepts() {
        assert_eq!(folder_name("Why 9:16? <b>"), "Why 9 16 b");
        assert_eq!(folder_name("  ... "), "Untitled video");
        assert_eq!(folder_name("con"), "con video");
        assert_eq!(folder_name("../../etc"), "etc");
        assert_eq!(folder_name("Trailing dot."), "Trailing dot");
        assert_eq!(folder_name("کیتلی"), "کیتلی");
    }

    #[test]
    fn only_projects_can_be_recycled() {
        let d = tempfile::tempdir().unwrap();
        assert!(recycle(d.path()).is_err());
        assert!(d.path().exists());
    }
}
