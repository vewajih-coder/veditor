//! Research, script and storyboard files of a project, and the pictures and videos he links to it.
//! The Python steps write these files; the screens save his changes through here.

use crate::projects::{self, now};
use crate::settings::write_atomic;
use serde::Serialize;
use serde_json::{json, Value};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

/// What the screens may save, and what must be in it.
const FILES: [(&str, &str, &str); 9] = [
    ("research", "research/research.json", "facts"),
    ("script", "script/script.json", "sections"),
    ("script-vertical", "script/script-vertical.json", "sections"),
    ("board", "storyboard/board.json", "scenes"),
    ("board-vertical", "storyboard/board-vertical.json", "scenes"),
    ("plan", "storyboard/plan.json", "tracks"),
    ("plan-vertical", "storyboard/plan-vertical.json", "tracks"),
    ("film", "tracks/film.json", "scenes"),
    ("film-vertical", "tracks/film-vertical.json", "scenes"),
];
const PICTURES: [&str; 5] = ["jpg", "jpeg", "png", "webp", "gif"];
const VIDEOS: [&str; 5] = ["mp4", "mov", "webm", "m4v", "mkv"];
const SOUNDS: [&str; 6] = ["mp3", "wav", "m4a", "aac", "flac", "ogg"];

fn json_file(file: PathBuf) -> Value {
    fs::read_to_string(file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null)
}

/// Everything the three pages show. Files that are not there yet, or can not be read, are null.
pub fn read(dir: &Path) -> Result<Value, String> {
    projects::read(dir)?;
    let mut out = json!({
        "check": json_file(dir.join("script/check.json")),
        "suggestions": json_file(dir.join("storyboard/suggestions.json")),
        "transcript": json_file(dir.join("script/transcript.json")),
        "head": json_file(dir.join("tracks/head.json")),
        "media": media(dir),
        "versions": {"main": versions(dir, "main"), "vertical": versions(dir, "vertical")},
        "exports": exports(dir),
        "smallFootage": dir.join(".cache/film/footage.mp4").is_file(),
        "changed": json_file(dir.join(".cache/changed.json")),
    });
    for (name, rel, _) in FILES {
        out[name] = json_file(dir.join(rel));
    }
    Ok(out)
}

pub fn save(dir: &Path, name: &str, data: &Value) -> Result<(), String> {
    projects::read(dir)?;
    let (_, rel, needs) = FILES.iter().find(|(n, ..)| *n == name).ok_or("There is no such file.")?;
    if !data[needs].is_array() && !(*needs == "tracks" && data[needs].is_object()) {
        return Err("This could not be saved: it is not complete.".into());
    }
    let file = dir.join(rel);
    fs::create_dir_all(file.parent().unwrap()).map_err(|e| e.to_string())?;
    write_atomic(&file, &serde_json::to_string_pretty(data).map_err(|e| e.to_string())?)
}

fn film_files(dir: &Path, cut: &str) -> Result<(PathBuf, PathBuf), String> {
    let name = match cut {
        "main" => "film",
        "vertical" => "film-vertical",
        _ => return Err("There is no such version.".into()),
    };
    Ok((dir.join(format!("tracks/{name}.json")), dir.join("tracks/versions").join(cut)))
}

/// Every version of the moving tracks, newest first. Written by studio/film.py.
fn versions(dir: &Path, cut: &str) -> Value {
    let quiet = json_file(dir.join("project.json"))["sfx"] == "off";
    let Ok((_, keep)) = film_files(dir, cut) else { return json!([]) };
    let mut list: Vec<Value> = fs::read_dir(keep).into_iter().flatten().flatten().filter(|e| e.path().extension().is_some_and(|x| x == "json")).map(|e| json_file(e.path()))
        .filter(|f| f["version"].is_u64()).map(|f| {
            let approved: Vec<&String> = f["approved"].as_object().into_iter().flatten().map(|(k, _)| k).collect();
            let mut tracks: Vec<&str> = f["scenes"].as_array().into_iter().flatten().filter_map(|s| s["track"].as_str()).collect();
            tracks.extend([("names", "names"), ("captions", "words")].iter().filter(|(_, k)| f[*k].as_array().is_some_and(|a| !a.is_empty())).map(|(t, _)| *t));
            tracks.extend(f["voice"].is_object().then_some("t5"));
            tracks.extend((f["music"].is_object() || !quiet && f["effects"].as_array().is_some_and(|a| !a.is_empty())).then_some("sounds"));
            json!({"version": f["version"], "parent": f["parent"], "made": f["made"], "why": f["why"], "approved": approved, "tracks": tracks})
        }).collect();
    list.sort_by_key(|f| std::cmp::Reverse(f["version"].as_u64()));
    list.into()
}

/// Every export whose folder is still there, newest first. Written by studio/export.py.
pub fn exports(dir: &Path) -> Vec<Value> {
    let Value::Array(list) = json_file(dir.join("renders/exports.json")) else { return vec![] };
    let mut out: Vec<Value> = list.into_iter().filter_map(|mut e| {
        let was = PathBuf::from(e["folder"].as_str()?);
        // The project may have moved since, with its exports in it.
        let folder = [was.clone(), dir.join("renders").join(was.file_name()?)].into_iter().find(|f| f.is_dir())?;
        e["folder"] = folder.to_string_lossy().into();
        Some(e)
    }).collect();
    out.reverse();
    out
}

/// The newest finished video in one shape.
pub fn finished(dir: &Path, shape: &str) -> Option<String> {
    exports(dir).iter().find_map(|e| {
        let f = e["files"].as_array()?.iter().find(|f| f["what"] == "video" && f["shape"] == shape)?;
        Some(Path::new(e["folder"].as_str()?).join(f["file"].as_str()?)).filter(|p| p.is_file()).map(|p| p.to_string_lossy().into_owned())
    })
}

/// Go to any other version. The one he leaves is kept as it is now, so he can come back to it.
pub fn restore(dir: &Path, cut: &str, version: u64) -> Result<(), String> {
    projects::read(dir)?;
    let (file, keep) = film_files(dir, cut)?;
    let (now, mut then) = (json_file(file.clone()), json_file(keep.join(format!("{version}.json"))));
    if !then["scenes"].is_array() {
        return Err("That version is not there any more.".into());
    }
    if let Some(n) = now["version"].as_u64() {
        write_atomic(&keep.join(format!("{n}.json")), &serde_json::to_string_pretty(&now).map_err(|e| e.to_string())?)?;
    }
    // Notes are never lost: one whose change is not in this version says so.
    let mut notes = then["notes"].as_array().cloned().unwrap_or_default();
    for n in now["notes"].as_array().into_iter().flatten() {
        let mut n = n.clone();
        if n["version"].as_u64().is_some_and(|v| v > version) {
            n["state"] = "undone".into();
        }
        match notes.iter_mut().find(|x| x["id"] == n["id"]) {
            Some(x) => *x = n,
            None => notes.push(n),
        }
    }
    then["notes"] = notes.into();
    write_atomic(&file, &serde_json::to_string_pretty(&then).map_err(|e| e.to_string())?)
}

/// What a step needs to know, such as his note. Python reads it from here.
pub fn ask(dir: &Path, what: &Value) -> Result<(), String> {
    fs::create_dir_all(dir.join(".cache")).map_err(|e| e.to_string())?;
    write_atomic(&dir.join(".cache/ask.json"), &what.to_string())
}

fn ext(p: &Path) -> String {
    p.extension().unwrap_or_default().to_string_lossy().to_lowercase()
}

pub fn kind(p: &Path) -> Option<&'static str> {
    let e = ext(p);
    if PICTURES.contains(&e.as_str()) {
        Some("image")
    } else if VIDEOS.contains(&e.as_str()) {
        Some("video")
    } else {
        None
    }
}

/// Does reading his sources need Whisper, and so the graphics card?
pub fn has_recordings(sources: &Value) -> bool {
    let spoken = |p: &Path| VIDEOS.contains(&ext(p).as_str()) || ext(p) == "avi" || SOUNDS.contains(&ext(p).as_str());
    fn any(dir: &Path, deep: u8, hit: &dyn Fn(&Path) -> bool) -> bool {
        fs::read_dir(dir).into_iter().flatten().flatten().any(|e| {
            let p = e.path();
            if p.is_dir() { deep > 0 && any(&p, deep - 1, hit) } else { hit(&p) }
        })
    }
    sources.as_array().into_iter().flatten().filter(|s| s["kind"] != "link").any(|s| {
        let p = Path::new(s["at"].as_str().unwrap_or(""));
        if p.is_dir() { any(p, 4, &spoken) } else { spoken(p) }
    })
}

/// Pictures and videos that were linked to this project, with where each came from.
fn media(dir: &Path) -> Value {
    let Value::Array(list) = json_file(dir.join("assets/media.json")) else { return json!([]) };
    list.into_iter().filter(|m| m["file"].as_str().is_some_and(|f| dir.join(f).is_file())).collect()
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Added {
    pub media: Value,
    /// Files that were copied but whose original could not be moved to the Recycle Bin.
    pub kept: Vec<String>,
}

/// Copy files into the project. With `take_away` the original goes to the Recycle Bin, but only after the copy was read
/// back and is the same byte for byte.
pub fn add(dir: &Path, files: &[String], take_away: bool, link: &str, licence: &str, scene: &str, bin: impl Fn(&Path) -> Result<(), String>) -> Result<Added, String> {
    projects::read(dir)?;
    let mut list = media(dir).as_array().cloned().unwrap_or_default();
    let mut kept = vec![];
    for f in files {
        let from = Path::new(f);
        let kind = kind(from).ok_or(format!("{} is not a picture or a video VEditor can use.", name(from)))?;
        let folder = if kind == "image" { "assets/images" } else { "assets/videos" };
        fs::create_dir_all(dir.join(folder)).map_err(|e| e.to_string())?;
        let inside = from.canonicalize().ok().zip(dir.canonicalize().ok()).is_some_and(|(a, b)| a.starts_with(b));
        let file = if inside {
            from.canonicalize().unwrap().strip_prefix(dir.canonicalize().unwrap()).unwrap().to_string_lossy().replace('\\', "/")
        } else {
            let to = free_name(&dir.join(folder), from);
            copy_same(from, &to)?;
            if take_away {
                if let Err(why) = bin(from) {
                    crate::log(&format!("{f} stayed where it was: {why}"));
                    kept.push(f.clone());
                }
            }
            format!("{folder}/{}", name(&to))
        };
        list.retain(|m| m["file"] != file.as_str());
        list.push(json!({"file": file, "kind": kind, "from": f, "link": link, "licence": licence, "scene": scene, "moved": take_away && !inside && !kept.contains(f), "at": now()}));
        // Written after every file, so a problem with the third one does not forget the first two.
        write_atomic(&dir.join("assets/media.json"), &serde_json::to_string_pretty(&list).map_err(|e| e.to_string())?)?;
    }
    Ok(Added { media: list.into(), kept })
}

fn name(p: &Path) -> String {
    p.file_name().unwrap_or_default().to_string_lossy().into_owned()
}

fn free_name(folder: &Path, from: &Path) -> PathBuf {
    let stem = from.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    (1..).map(|i| folder.join(if i == 1 { format!("{stem}.{}", ext(from)) } else { format!("{stem} {i}.{}", ext(from)) })).find(|p| !p.exists()).unwrap()
}

pub(crate) fn copy_same(from: &Path, to: &Path) -> Result<(), String> {
    let part = to.with_extension("partial");
    let work = || -> std::io::Result<bool> {
        fs::copy(from, &part)?;
        same(from, &part)
    };
    match work() {
        Ok(true) => fs::rename(&part, to).map_err(|e| e.to_string()),
        other => {
            let _ = fs::remove_file(&part);
            Err(match other {
                Err(e) => format!("{} could not be copied: {e}", name(from)),
                _ => format!("The copy of {} did not match the original, so it was not used.", name(from)),
            })
        }
    }
}

/// Two files with the same bytes. False when either can not be read.
pub(crate) fn same_file(a: &Path, b: &Path) -> bool {
    same(a, b).unwrap_or(false)
}

/// Use a file of his media library where it is, without a copy. Listed so the renderer accepts it; nothing is copied or changed.
pub fn link_in_place(dir: &Path, file: &str, scene: &str, reason: &str) -> Result<Value, String> {
    projects::read(dir)?;
    if crate::collect::remote(file) {
        return Err("Files on another computer can not be used in place. Copy them into the project instead.".into());
    }
    let from = Path::new(file);
    let kind = kind(from).ok_or(format!("{} is not a picture or a video VEditor can use.", name(from)))?;
    if !from.is_absolute() || !from.is_file() {
        return Err(format!("{file} is not there any more."));
    }
    let mut list = media(dir).as_array().cloned().unwrap_or_default();
    list.retain(|m| m["file"] != file);
    list.push(json!({"file": file, "kind": kind, "from": file, "link": "", "licence": "Your own library", "scene": scene, "moved": false, "library": true, "where": "library", "reason": reason, "at": now()}));
    fs::create_dir_all(dir.join("assets")).map_err(|e| e.to_string())?;
    write_atomic(&dir.join("assets/media.json"), &serde_json::to_string_pretty(&list).map_err(|e| e.to_string())?)?;
    Ok(list.into())
}

fn same(a: &Path, b: &Path) -> std::io::Result<bool> {
    if a.metadata()?.len() != b.metadata()?.len() {
        return Ok(false);
    }
    let (mut x, mut y) = (fs::File::open(a)?, fs::File::open(b)?);
    let (mut p, mut q) = (vec![0; 1 << 20], vec![0; 1 << 20]);
    loop {
        let n = x.read(&mut p)?;
        y.read_exact(&mut q[..n])?;
        if n == 0 {
            return Ok(true);
        }
        if p[..n] != q[..n] {
            return Ok(false);
        }
    }
}

#[derive(Serialize)]
pub struct Found {
    pub path: String,
    pub name: String,
    pub kind: &'static str,
    pub modified: u64,
}

pub fn sound(p: &Path) -> Option<&'static str> {
    SOUNDS.contains(&ext(p).as_str()).then_some("sound")
}

/// The files of one sort already in a folder of his, newest first. Looked at, never changed.
pub fn in_folder(root: &Path, sort: fn(&Path) -> Option<&'static str>, most: usize) -> Vec<Found> {
    fn walk(dir: &Path, deep: u8, sort: fn(&Path) -> Option<&'static str>, out: &mut Vec<Found>) {
        for e in fs::read_dir(dir).into_iter().flatten().flatten() {
            let (p, Ok(m)) = (e.path(), e.metadata()) else { continue };
            if m.is_dir() && deep > 0 && out.len() < 3000 {
                walk(&p, deep - 1, sort, out);
            } else if let (true, Some(kind)) = (m.is_file(), sort(&p)) {
                let modified = m.modified().ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|d| d.as_millis() as u64).unwrap_or(0);
                out.push(Found { name: name(&p), path: p.to_string_lossy().into_owned(), kind, modified });
            }
        }
    }
    let mut out = vec![];
    if !root.as_os_str().is_empty() {
        walk(root, 3, sort, &mut out);
    }
    out.sort_by_key(|f| std::cmp::Reverse(f.modified));
    out.truncate(most);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn any_version_can_come_back() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        let keep = p.join("tracks/versions/main");
        fs::create_dir_all(&keep).unwrap();
        let film = |n: u64, notes: Value| json!({"version": n, "parent": n - 1, "why": "x", "made": n, "scenes": [n], "notes": notes});
        fs::write(keep.join("1.json"), film(1, json!([{"id": "a", "state": "open"}])).to_string()).unwrap();
        save(&p, "film", &film(2, json!([{"id": "a", "state": "applied", "version": 2}, {"id": "b", "state": "open"}]))).unwrap();
        restore(&p, "main", 1).unwrap();
        let now = read(&p).unwrap();
        assert_eq!(now["film"]["scenes"], json!([1]));
        assert_eq!(now["film"]["notes"], json!([{"id": "a", "state": "undone", "version": 2}, {"id": "b", "state": "open"}]));
        assert_eq!(now["versions"]["main"].as_array().unwrap().iter().map(|v| v["version"].as_u64().unwrap()).collect::<Vec<_>>(), [2, 1]);
        restore(&p, "main", 2).unwrap();
        assert_eq!(read(&p).unwrap()["film"]["scenes"], json!([2]));
        assert!(restore(&p, "main", 9).is_err() && restore(&p, "../x", 1).is_err());
    }

    #[test]
    fn exports_are_found_again_after_a_move() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        assert!(exports(&p).is_empty() && finished(&p, "16:9").is_none());
        let made = p.join("renders").join("A, version 2");
        fs::create_dir_all(&made).unwrap();
        fs::write(made.join("A 16x9.mp4"), "x").unwrap();
        let one = |folder: &str| json!({"folder": folder, "version": 2, "files": [{"file": "A 16x9.mp4", "what": "video", "shape": "16:9"}]});
        fs::write(p.join("renders/exports.json"), json!([one("Q:\\gone\\A, version 2"), one("Q:\\gone\\A, version 1")]).to_string()).unwrap();
        assert_eq!(exports(&p).len(), 1);
        assert_eq!(finished(&p, "16:9").unwrap(), made.join("A 16x9.mp4").to_string_lossy());
        assert!(finished(&p, "9:16").is_none());
    }

    fn project(d: &Path) -> PathBuf {
        let new: projects::NewProject = serde_json::from_value(json!({"name": "A", "mode": "topic", "formats": ["16:9"], "look": "", "voice": ""})).unwrap();
        projects::create(d, new).unwrap().path.into()
    }

    #[test]
    fn only_known_files_are_saved_whole() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        assert!(save(&p, "../project", &json!({"facts": []})).is_err());
        assert!(save(&p, "research", &json!({"facts": 1})).is_err());
        save(&p, "research", &json!({"facts": [{"id": "f1"}], "approved": null})).unwrap();
        save(&p, "board-vertical", &json!({"scenes": []})).unwrap();
        let all = read(&p).unwrap();
        assert_eq!(all["research"]["facts"][0]["id"], "f1");
        assert!(all["board-vertical"]["scenes"].is_array() && all["script"].is_null());
    }

    #[test]
    fn files_are_copied_and_the_original_goes_only_when_asked() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        let mine = d.path().join("in/Kettle.JPG");
        fs::create_dir_all(mine.parent().unwrap()).unwrap();
        fs::write(&mine, "picture").unwrap();
        let files = [mine.to_string_lossy().into_owned()];
        let never = |_: &Path| -> Result<(), String> { panic!("the original was touched") };
        add(&p, &files, false, "https://example.com/1", "free", "c1", never).unwrap();
        let gone = |f: &Path| fs::remove_file(f).map_err(|e| e.to_string());
        let a = add(&p, &files, true, "", "", "", gone).unwrap();
        assert!(a.kept.is_empty() && !mine.exists());
        let list = read(&p).unwrap()["media"].clone();
        assert_eq!((list[0]["file"].as_str(), list[0]["link"].as_str(), list[0]["moved"].as_bool()), (Some("assets/images/Kettle.jpg"), Some("https://example.com/1"), Some(false)));
        assert_eq!((list[1]["file"].as_str(), list[1]["moved"].as_bool()), (Some("assets/images/Kettle 2.jpg"), Some(true)));
        assert_eq!(fs::read_to_string(p.join("assets/images/Kettle 2.jpg")).unwrap(), "picture");
        // One that is already in the project is used where it is, and never taken away.
        let there = [p.join("assets/images/Kettle.jpg").to_string_lossy().into_owned()];
        let again = add(&p, &there, true, "", "", "c2", |_| panic!("taken away")).unwrap();
        assert_eq!(again.media.as_array().unwrap().len(), 2);
        assert!(add(&p, &[d.path().join("x.exe").to_string_lossy().into_owned()], false, "", "", "", |_| Ok(())).is_err());
    }

    #[test]
    fn an_original_that_can_not_be_moved_is_reported() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        let mine = d.path().join("clip.mp4");
        fs::write(&mine, "clip").unwrap();
        let files = [mine.to_string_lossy().into_owned()];
        let a = add(&p, &files, true, "", "", "", |_| Err("in use".into())).unwrap();
        assert_eq!(a.kept, files);
        assert_eq!(a.media[0]["moved"], false);
        assert!(p.join("assets/videos/clip.mp4").is_file() && mine.is_file());
    }

    #[test]
    fn recordings_among_the_sources_are_found() {
        let d = tempfile::tempdir().unwrap();
        fs::create_dir_all(d.path().join("talks")).unwrap();
        let at = |p: &str, kind: &str| json!([{"kind": kind, "at": d.path().join(p).to_string_lossy()}]);
        assert!(!has_recordings(&at("talks", "folder")));
        fs::write(d.path().join("talks/one.MP3"), "").unwrap();
        assert!(has_recordings(&at("talks", "folder")));
        assert!(has_recordings(&at("a.mp4", "video")) && !has_recordings(&at("a.pdf", "file")));
        assert!(!has_recordings(&json!([{"kind": "link", "at": "https://example.com/a.mp4"}])) && !has_recordings(&Value::Null));
    }
}
