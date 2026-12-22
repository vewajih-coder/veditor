//! "Collect images and videos into a folder": a copy of every picture and clip a project uses, in `<project>\images`,
//! each named only by what it shows, with a list of where each one came from. Nothing is moved, changed or deleted.
//! Also reads the index of his media library, which studio/library.py writes in the app's own data folder.

use crate::settings::write_atomic;
use serde::Serialize;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};

pub const FOLDER: &str = "images";
pub const LIST: &str = "List of files.csv";

#[derive(Serialize, Debug)]
#[serde(rename_all = "camelCase")]
pub struct Collected {
    pub count: usize,
    pub folder: String,
}

fn json_file(file: &Path) -> Value {
    fs::read_to_string(file).ok().and_then(|t| serde_json::from_str(&t).ok()).unwrap_or(Value::Null)
}

/// Plain words that are a safe Windows file name: no numbers, no characters Windows refuses, no reserved names.
pub fn safe_name(words: &str, fallback: &str) -> String {
    let cleaned: String = words.chars().map(|c| if c.is_ascii_digit() || c.is_control() || "<>:\"/\\|?*_#%&{}$!'@+`=~[];,()".contains(c) { ' ' } else { c }).collect();
    let mut out = String::new();
    for w in cleaned.split_whitespace() {
        if out.chars().count() + w.chars().count() + 1 > 60 {
            break;
        }
        if !out.is_empty() {
            out.push(' ');
        }
        out.push_str(w);
    }
    let out = out.trim_matches(|c: char| c == '.' || c == ' ' || c == '-').to_string();
    let out = if out.is_empty() { fallback.to_string() } else { out };
    let mut c = out.chars();
    let out = c.next().map(|f| f.to_uppercase().collect::<String>() + c.as_str()).unwrap_or_default();
    if ["CON", "PRN", "AUX", "NUL", "COM", "LPT", "CLOCK$"].contains(&out.to_uppercase().as_str()) {
        format!("{out} {}", fallback.to_lowercase())
    } else {
        out
    }
}

/// A name in `folder` that is free, or already holds this very file. Others get " 2", " 3".
pub fn free_name(folder: &Path, stem: &str, ext: &str, from: &Path) -> PathBuf {
    (1..)
        .map(|i| folder.join(if i == 1 { format!("{stem}.{ext}") } else { format!("{stem} {i}.{ext}") }))
        .find(|p| !p.exists() || crate::story::same_file(from, p))
        .unwrap()
}

/// Every picture of a scene's props: objects with a "src" that is a file.
fn pictures<'a>(v: &'a Value, out: &mut Vec<&'a Value>) {
    match v {
        Value::Object(m) => {
            if m.get("src").and_then(Value::as_str).is_some_and(|s| !s.is_empty() && !s.starts_with("art:")) {
                out.push(v);
            }
            m.values().for_each(|x| pictures(x, out));
        }
        Value::Array(a) => a.iter().for_each(|x| pictures(x, out)),
        _ => {}
    }
}

fn clock(sec: f64) -> String {
    let s = sec.max(0.0) as u64;
    format!("{}:{:02}:{:02}", s / 3600, s / 60 % 60, s % 60)
}

/// A network or device path (`\\server\share`, `//x`, `\\?\`). Touching one can send his Windows sign-in to that machine, so
/// such a path is used only when it is, by its letters alone, under a folder his media library indexes.
pub fn remote(raw: &str) -> bool {
    let r = raw.trim_start();
    r.starts_with("\\\\") || r.starts_with("//") || r.starts_with("\\/") || r.starts_with("/\\")
}

/// `raw` is under one of the indexed folders, compared as text before anything on disk is touched.
pub fn under_roots(data: &Path, raw: &str) -> bool {
    let low = |s: &str| s.replace('/', "\\").trim_end_matches('\\').to_lowercase();
    let file = low(raw);
    if file.split('\\').any(|p| p == "..") {
        return false;
    }
    json_file(&data.join("index.json"))["roots"].as_array().into_iter().flatten().filter_map(|r| r.as_str()).any(|r| {
        let root = low(r);
        !root.is_empty() && file.starts_with(&format!("{root}\\"))
    })
}

fn csv(cells: &[String]) -> String {
    // A cell that starts like a formula is read by Excel as text, so a script line can not run as a formula.
    let cells: Vec<String> = cells.iter().map(|c| if c.starts_with(['=', '+', '-', '@', '\t', '\r']) { format!("'{c}") } else { c.clone() }).collect();
    cells.iter().map(|c| if c.contains([',', '"', '\n', '\r']) { format!("\"{}\"", c.replace('"', "\"\"")) } else { c.clone() }).collect::<Vec<_>>().join(",")
}

/// Copy every picture and clip the storyboards use into `<project>\images`. `index` is the media library's index.json.
pub fn collect(dir: &Path, index: Option<&Path>) -> Result<Collected, String> {
    crate::projects::read(dir)?;
    let media = json_file(&dir.join("assets/media.json"));
    let media: Vec<&Value> = media.as_array().map(|a| a.iter().collect()).unwrap_or_default();
    let library = index.map(json_file).unwrap_or(Value::Null);
    let mut scenes: Vec<Value> = ["storyboard/board.json", "storyboard/board-vertical.json"]
        .iter()
        .flat_map(|f| json_file(&dir.join(f))["scenes"].as_array().cloned().unwrap_or_default())
        .collect();
    scenes.sort_by(|a, b| a["start"].as_f64().unwrap_or(0.0).total_cmp(&b["start"].as_f64().unwrap_or(0.0)));

    let folder = dir.join(FOLDER);
    let mut rows = vec![csv(&["Order", "Timecode", "New name", "Original name", "Source link", "Licence", "Script line"].map(String::from))];
    let mut named: HashMap<PathBuf, String> = HashMap::new();
    let mut order = 0;
    for s in &scenes {
        let mut found = vec![];
        pictures(&s["props"], &mut found);
        for slot in found {
            let src = slot["src"].as_str().unwrap_or_default();
            if remote(src) && !index.and_then(Path::parent).is_some_and(|data| under_roots(data, src)) {
                continue;
            }
            let path = if Path::new(src).is_absolute() { PathBuf::from(src) } else { dir.join(src.replace('/', "\\")) };
            let Ok(real) = path.canonicalize() else { continue };
            if !real.is_file() || crate::story::kind(&real).is_none() {
                continue;
            }
            // Only the project's own files, and files of his library that the app's index knows. The board is written by the AI.
            let own = dir.canonicalize().is_ok_and(|d| real.starts_with(d));
            if !own && !index.and_then(Path::parent).is_some_and(|data| indexed(data, &path)) {
                continue;
            }
            let m = media.iter().find(|m| m["file"].as_str() == Some(src));
            let from = m.and_then(|m| m["from"].as_str()).unwrap_or(src);
            let new = match named.get(&real) {
                Some(n) => n.clone(),
                None => {
                    let about = library["files"][from]["name"].as_str().or(library["files"][src]["name"].as_str());
                    let words = slot["search"].as_str().filter(|w| !w.trim().is_empty()).or(about).unwrap_or_else(|| Path::new(from).file_stem().and_then(|x| x.to_str()).unwrap_or(""));
                    let video = crate::story::kind(&real) == Some("video");
                    let ext = real.extension().unwrap_or_default().to_string_lossy().to_lowercase();
                    fs::create_dir_all(&folder).map_err(|e| format!("Could not make {}: {e}", folder.display()))?;
                    let to = free_name(&folder, &safe_name(words, if video { "Clip" } else { "Picture" }), &ext, &real);
                    if !to.exists() {
                        crate::story::copy_same(&real, &to)?;
                    }
                    let n = to.file_name().unwrap().to_string_lossy().into_owned();
                    named.insert(real.clone(), n.clone());
                    n
                }
            };
            order += 1;
            let original = Path::new(from).file_name().map(|x| x.to_string_lossy().into_owned()).unwrap_or_default();
            let link = m.and_then(|m| m["link"].as_str()).unwrap_or("").to_string();
            let licence = m.and_then(|m| m["licence"].as_str()).unwrap_or("").to_string();
            rows.push(csv(&[order.to_string(), clock(s["start"].as_f64().unwrap_or(0.0)), new, original, link, licence, s["text"].as_str().unwrap_or("").to_string()]));
        }
    }
    if named.is_empty() {
        return Err("This project uses no pictures or clips yet.".into());
    }
    // With a byte order mark, so Excel reads the words right.
    write_atomic(&folder.join(LIST), &format!("\u{feff}{}\r\n", rows.join("\r\n")))?;
    Ok(Collected { count: named.len(), folder: folder.to_string_lossy().into_owned() })
}

/// A file the media library index knows, or one under a folder it indexes.
pub fn indexed(data: &Path, file: &Path) -> bool {
    let raw = file.to_string_lossy();
    // A network or device path only under an indexed folder, checked before the disk is touched.
    if remote(&raw) && !under_roots(data, &raw) {
        return false;
    }
    let idx = json_file(&data.join("index.json"));
    let Ok(real) = file.canonicalize() else { return false };
    if crate::story::kind(&real).is_none() || !real.is_file() {
        return false;
    }
    let under = idx["roots"].as_array().into_iter().flatten().filter_map(|r| r.as_str()).any(|r| Path::new(r).canonicalize().is_ok_and(|r| real.starts_with(r)));
    if under {
        return true;
    }
    if remote(&raw) {
        return false;
    }
    idx["files"].as_object().into_iter().flatten().any(|(k, _)| Path::new(k).canonicalize().is_ok_and(|p| p == real))
}

/// His media library as the index has it, for the search box. Small pictures are given as full paths.
pub fn library(data: &Path) -> Value {
    let idx = json_file(&data.join("index.json"));
    let thumbs = data.join("thumbs");
    let files: Vec<Value> = idx["files"].as_object().into_iter().flatten().map(|(_, e)| {
        let shots: Vec<String> = e["thumbs"].as_array().into_iter().flatten().filter_map(|t| t.as_str()).map(|t| thumbs.join(t).to_string_lossy().into_owned()).collect();
        json!({"path": e["path"], "kind": e["kind"], "name": e["name"], "about": e["about"], "mood": e["mood"], "people": e["people"], "objects": e["objects"], "text": e["text"], "seconds": e["seconds"], "size": e["size"], "thumbs": shots})
    }).collect();
    json!({"count": files.len(), "at": idx["at"], "roots": idx["roots"], "files": files})
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn network_paths_only_under_an_indexed_folder_and_no_formulas_in_the_list() {
        for r in ["\\\\pc\\share\\a.png", "//pc/share/a.png", "\\\\?\\C:\\a.png", " \\\\pc\\a.png", "\\/pc/a.png"] {
            assert!(remote(r), "{r}");
        }
        assert!(!remote("C:\\a.png") && !remote("assets/images/a.png"));
        let data = std::env::temp_dir().join(format!("veditor-roots-{}", std::process::id()));
        fs::create_dir_all(&data).unwrap();
        fs::write(data.join("index.json"), json!({"roots": ["\\\\NAS\\Pictures\\"], "files": {}}).to_string()).unwrap();
        assert!(under_roots(&data, "\\\\nas\\pictures\\trip\\a.png"));
        assert!(under_roots(&data, "//nas/pictures/a.png"));
        assert!(!under_roots(&data, "\\\\nas\\pictures2\\a.png"));
        assert!(!under_roots(&data, "\\\\nas\\pictures\\..\\x\\a.png"));
        assert!(!under_roots(&data, "\\\\evil\\a.png"));
        assert!(!indexed(&data, Path::new("\\\\evil\\share\\a.png")));
        let _ = fs::remove_dir_all(&data);
        assert_eq!(csv(&["=HYPERLINK(1)".into(), "-2".into(), "a, b".into(), "ok".into()]), "'=HYPERLINK(1),'-2,\"a, b\",ok");
    }

    fn project(d: &Path) -> PathBuf {
        let new: crate::projects::NewProject = serde_json::from_value(json!({"name": "A", "mode": "topic", "formats": ["16:9"], "look": "", "voice": ""})).unwrap();
        crate::projects::create(d, new).unwrap().path.into()
    }

    #[test]
    fn names_say_only_what_it_shows() {
        assert_eq!(safe_name("oil pump jack", "Picture"), "Oil pump jack");
        assert_eq!(safe_name("Man on a bench, 1984 at 00:12", "Picture"), "Man on a bench at");
        assert_eq!(safe_name("a/b\\c:d*e?f\"g<h>i|j", "Picture"), "A b c d e f g h i j");
        assert_eq!(safe_name("  ...  ", "Clip"), "Clip");
        assert_eq!(safe_name("123 456", "Picture"), "Picture");
        assert_eq!(safe_name("con", "Picture"), "Con picture");
        assert_eq!(safe_name("Factory smoke.", "Clip"), "Factory smoke");
        assert!(safe_name(&"word ".repeat(40), "Picture").len() <= 60);
    }

    #[test]
    fn the_same_name_gets_a_number_and_the_same_file_does_not() {
        let d = tempfile::tempdir().unwrap();
        let (a, b) = (d.path().join("a.png"), d.path().join("b.png"));
        fs::write(&a, "one").unwrap();
        fs::write(&b, "two").unwrap();
        let out = d.path().join("out");
        fs::create_dir_all(&out).unwrap();
        let first = free_name(&out, "Pump", "png", &a);
        assert_eq!(first.file_name().unwrap(), "Pump.png");
        fs::copy(&a, &first).unwrap();
        assert_eq!(free_name(&out, "Pump", "png", &a), first);
        let second = free_name(&out, "Pump", "png", &b);
        assert_eq!(second.file_name().unwrap(), "Pump 2.png");
        fs::copy(&b, &second).unwrap();
        assert_eq!(free_name(&out, "Pump", "png", &d.path().join("c.png")).file_name().unwrap(), "Pump 3.png");
    }

    #[test]
    fn files_are_copied_never_moved_and_listed() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        let lib = d.path().join("library");
        fs::create_dir_all(&lib).unwrap();
        fs::write(lib.join("IMG_2041.JPG"), "pump").unwrap();
        fs::write(lib.join("clip.mov"), "smoke").unwrap();
        fs::create_dir_all(p.join("assets/images")).unwrap();
        fs::write(p.join("assets/images/b.png"), "bench").unwrap();
        fs::write(p.join("assets/images/b2.png"), "other bench").unwrap();
        let abs = |f: &str| lib.join(f).to_string_lossy().into_owned();
        fs::write(p.join("assets/media.json"), json!([
            {"file": "assets/images/b.png", "from": "D:\\x\\bench photo.png", "link": "https://example.com/b", "licence": "CC0"},
            {"file": abs("clip.mov"), "from": abs("clip.mov"), "where": "library", "licence": "Your own library"},
        ]).to_string()).unwrap();
        let index = d.path().join("index.json");
        fs::write(&index, json!({"files": {abs("IMG_2041.JPG"): {"name": "Oil pump jack"}, abs("clip.mov"): {"name": "Smoke"}}}).to_string()).unwrap();
        fs::write(d.path().join("secret.png"), "not his library").unwrap();
        fs::create_dir_all(p.join("storyboard")).unwrap();
        fs::write(p.join("storyboard/board.json"), json!({"scenes": [
            {"id": "c2", "start": 75.5, "text": "Then a man, sitting.", "props": {"pictures": [{"search": "man on a bench", "src": "assets/images/b.png"}, {"search": "man on a bench", "src": "assets/images/b2.png"}]}},
            {"id": "c1", "start": 3.0, "text": "Oil comes up.", "props": {"src": abs("IMG_2041.JPG")}},
            {"id": "c3", "start": 80.0, "text": "Smoke, again \"twice\".", "props": {"search": "factory smoke", "src": abs("clip.mov")}},
            {"id": "c4", "start": 90.0, "text": "The man again.", "props": {"search": "anything", "src": "assets/images/b.png"}},
            {"id": "c5", "start": 95.0, "text": "Drawn.", "props": {"src": "art:map"}},
            {"id": "c6", "start": 96.0, "text": "Not allowed.", "props": {"src": d.path().join("secret.png").to_string_lossy()}},
            {"id": "c7", "start": 97.0, "text": "Not allowed.", "props": {"src": "../secret.png"}},
        ]}).to_string()).unwrap();
        let before: Vec<_> = fs::read_dir(&lib).unwrap().flatten().map(|e| (e.file_name(), fs::read(e.path()).unwrap())).collect();
        let got = collect(&p, Some(&index)).unwrap();
        assert_eq!(got.count, 4);
        let out = p.join(FOLDER);
        let mut names: Vec<String> = fs::read_dir(&out).unwrap().flatten().map(|e| e.file_name().to_string_lossy().into_owned()).collect();
        names.sort();
        assert_eq!(names, ["Factory smoke.mov", "List of files.csv", "Man on a bench 2.png", "Man on a bench.png", "Oil pump jack.jpg"]);
        assert_eq!(fs::read_to_string(out.join("Man on a bench 2.png")).unwrap(), "other bench");
        // The originals and the project's own copies are all still there, unchanged.
        let after: Vec<_> = fs::read_dir(&lib).unwrap().flatten().map(|e| (e.file_name(), fs::read(e.path()).unwrap())).collect();
        assert_eq!(before, after);
        assert!(p.join("assets/images/b.png").is_file() && p.join("assets/images/b2.png").is_file());
        let list = fs::read_to_string(out.join(LIST)).unwrap();
        let lines: Vec<&str> = list.trim_start_matches('\u{feff}').lines().collect();
        assert_eq!(lines[0], "Order,Timecode,New name,Original name,Source link,Licence,Script line");
        assert_eq!(lines[1], "1,0:00:03,Oil pump jack.jpg,IMG_2041.JPG,,,Oil comes up.");
        assert_eq!(lines[2], "2,0:01:15,Man on a bench.png,bench photo.png,https://example.com/b,CC0,\"Then a man, sitting.\"");
        assert_eq!(lines[4], "4,0:01:20,Factory smoke.mov,clip.mov,,Your own library,\"Smoke, again \"\"twice\"\".\"");
        assert_eq!(lines[5], "5,0:01:30,Man on a bench.png,bench photo.png,https://example.com/b,CC0,The man again.");
        // A second run finds the same copies and makes no new ones.
        assert_eq!(collect(&p, Some(&index)).unwrap().count, 4);
        assert_eq!(fs::read_dir(&out).unwrap().count(), 5);
    }

    #[test]
    fn only_indexed_library_files_may_be_used_where_they_are() {
        let d = tempfile::tempdir().unwrap();
        let (lib, data) = (d.path().join("lib"), d.path().join("data"));
        fs::create_dir_all(&lib).unwrap();
        fs::create_dir_all(&data).unwrap();
        for f in ["a.jpg", "b.mp4", "c.txt"] {
            fs::write(lib.join(f), "x").unwrap();
        }
        let other = d.path().join("other.png");
        fs::write(&other, "x").unwrap();
        assert!(!indexed(&data, &other), "no index");
        fs::write(data.join("index.json"), json!({"roots": [], "files": {other.to_string_lossy(): {}}}).to_string()).unwrap();
        assert!(indexed(&data, &other) && !indexed(&data, &lib.join("a.jpg")));
        assert!(!indexed(&data, Path::new(&format!("\\\\?\\{}", other.display()))), "device path outside a folder");
        fs::write(data.join("index.json"), json!({"roots": [lib.to_string_lossy()], "files": {}}).to_string()).unwrap();
        assert!(indexed(&data, &lib.join("b.mp4")) && !indexed(&data, &lib.join("c.txt")) && !indexed(&data, &other));
    }

    #[test]
    fn nothing_to_collect_says_so() {
        let d = tempfile::tempdir().unwrap();
        let p = project(d.path());
        assert!(collect(&p, None).is_err());
    }
}
