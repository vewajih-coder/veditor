//! Looks and voices he made himself. Looks: `_VEditor/looks/<id>/look.json`, fonts he picked in `looks/fonts`.
//! Voices: one folder each in the voices folder, written by `studio/voices.py`.

use crate::settings::write_atomic;
use serde_json::Value;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

const VOICE_FILES: [&str; 5] = ["ref.wav", "ref.txt", "ref-ur.wav", "ref-ur.txt", "test.wav"];

pub fn safe_id(id: &str) -> Result<&str, String> {
    let ok = !id.is_empty() && id.len() <= 60 && id.starts_with(|c: char| c.is_ascii_lowercase()) && id.chars().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '-');
    if ok && id != "fonts" { Ok(id) } else { Err("That name can not be used for a folder.".into()) }
}

/// "Café Noir!" becomes "my-caf-noir", with a number when that is taken.
pub fn new_id(root: &Path, name: &str) -> String {
    let words: String = name.to_lowercase().chars().map(|c| if c.is_ascii_alphanumeric() { c } else { ' ' }).collect();
    let slug: String = words.split_whitespace().collect::<Vec<_>>().join("-").chars().take(40).collect();
    let base = if slug.is_empty() { "my-own".into() } else { format!("my-{}", slug.trim_matches('-')) };
    (1..).map(|i| if i == 1 { base.clone() } else { format!("{base}-{i}") }).find(|id| !root.join(id).exists()).unwrap()
}

fn json_in(root: &Path, file: &str) -> Vec<(PathBuf, Value)> {
    let mut all: Vec<_> = fs::read_dir(root)
        .map(|d| d.flatten().map(|e| e.path()).collect::<Vec<_>>())
        .unwrap_or_default()
        .into_iter()
        .filter(|d| safe_id(&d.file_name().unwrap_or_default().to_string_lossy()).is_ok())
        .filter_map(|d| Some((d.clone(), serde_json::from_str(&fs::read_to_string(d.join(file)).ok()?).ok()?)))
        .collect();
    all.sort_by(|a, b| a.0.cmp(&b.0));
    all
}

/// Title styles he saved: `_VEditor/titles/<id>/title.json`, beside the looks. One that can not be read is left out.
pub fn title_styles(root: &Path) -> Vec<Value> {
    json_in(root, "title.json").into_iter().map(|(_, v)| v).filter(|v| v["id"].is_string() && v["look"].is_string() && v["anim"].is_string()).collect()
}

/// Saves a title style and returns its id. An empty id means a new one. Only the known fields are kept.
pub fn save_title_style(root: &Path, style: Value) -> Result<String, String> {
    let name = style["name"].as_str().unwrap_or("").trim().to_string();
    if name.is_empty() {
        return Err("Give the title style a name.".into());
    }
    let word = |k: &str| style[k].as_str().filter(|v| !v.is_empty() && v.len() <= 40 && v.chars().all(|c| c.is_ascii_alphanumeric() || c == '-'));
    let (Some(look), Some(anim)) = (word("look"), word("anim")) else {
        return Err("Choose a look and an animation first.".into());
    };
    let id = match style["id"].as_str().unwrap_or("") {
        "" => new_id(root, &name),
        id => safe_id(id)?.to_string(),
    };
    let mut kept = serde_json::json!({"id": id, "name": name, "look": look, "anim": anim});
    for k in ["colour", "size", "font", "spot"] {
        if let Some(v) = word(k) {
            kept[k] = v.into();
        }
    }
    let dir = root.join(&id);
    fs::create_dir_all(&dir).map_err(|e| format!("Could not save the title style: {e}"))?;
    write_atomic(&dir.join("title.json"), &serde_json::to_string_pretty(&kept).map_err(|e| e.to_string())?)?;
    Ok(id)
}

/// Saved looks. One that can not be read is left out, never deleted.
pub fn looks(root: &Path) -> Vec<Value> {
    json_in(root, "look.json").into_iter().map(|(_, v)| v).filter(|v| v["theme"].is_object() && v["id"].is_string()).collect()
}

/// Saves a look and returns its id. An empty id means a new look.
pub fn save_look(root: &Path, mut look: Value) -> Result<String, String> {
    let name = look["name"].as_str().unwrap_or("").trim().to_string();
    if name.is_empty() {
        return Err("Give the look a name.".into());
    }
    if !look["theme"]["colors"].is_object() || !look["colors"].is_object() {
        return Err("The look is not complete.".into());
    }
    let id = match look["id"].as_str().unwrap_or("") {
        "" => new_id(root, &name),
        id => safe_id(id)?.to_string(),
    };
    look["id"] = id.clone().into();
    look["name"] = name.into();
    look["theme"]["name"] = id.clone().into();
    let (dir, text) = (root.join(&id), serde_json::to_string_pretty(&look).map_err(|e| e.to_string())?);
    fs::create_dir_all(&dir).map_err(|e| format!("Could not save the look: {e}"))?;
    // The one it replaces stays in versions, so he can go back.
    if let Ok(before) = fs::read_to_string(dir.join("look.json")).map(|t| t.trim().to_string()) {
        if before != text.trim() {
            fs::create_dir_all(dir.join("versions")).map_err(|e| e.to_string())?;
            let file = (crate::projects::now()..).map(|t| dir.join(format!("versions/{t}.json"))).find(|f| !f.exists()).unwrap();
            write_atomic(&file, &before)?;
        }
    }
    write_atomic(&dir.join("look.json"), &text)?;
    Ok(id)
}

/// Earlier versions of a look, newest first: when each was replaced, and what it was.
pub fn look_versions(root: &Path, id: &str) -> Result<Vec<Value>, String> {
    let mut all: Vec<Value> = fs::read_dir(root.join(safe_id(id)?).join("versions"))
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let at: u64 = e.path().file_stem()?.to_str()?.parse().ok()?;
            let look: Value = serde_json::from_str(&fs::read_to_string(e.path()).ok()?).ok()?;
            Some(serde_json::json!({"at": at, "look": look}))
        })
        .collect();
    all.sort_by_key(|v| std::cmp::Reverse(v["at"].as_u64()));
    Ok(all)
}

/// The Urdu font: a file he picked, or Jameel Noori Nastaleeq from Windows or the fonts folder, Kasheeda first. Python
/// looks in the same order (studio/looks.py).
pub fn urdu_font(looks: &Path, windows: &Path) -> Option<PathBuf> {
    let own = dirs::data_local_dir().map(|d| d.join("Microsoft/Windows/Fonts"));
    let mut found: Vec<PathBuf> = [Some(looks.join("fonts")), own, Some(windows.to_path_buf())]
        .into_iter()
        .flatten()
        .flat_map(|d| {
            let mut v: Vec<_> = fs::read_dir(d).into_iter().flatten().flatten().map(|e| e.path()).collect();
            v.sort();
            v
        })
        .filter(|p| matches!(p.extension().unwrap_or_default().to_string_lossy().to_lowercase().as_str(), "ttf" | "otf"))
        .collect();
    let name = |p: &PathBuf| p.file_stem().unwrap_or_default().to_string_lossy().to_lowercase();
    found.retain(|p| name(p) == "urdu-font" || name(p).split_once("jameel").is_some_and(|(_, rest)| rest.contains("noori")));
    found.sort_by_key(|p| if name(p) == "urdu-font" { 0 } else if name(p).contains("kasheeda") { 1 } else { 2 });
    found.into_iter().next()
}

/// Keeps a copy of the font file he picked for Urdu.
pub fn set_urdu_font(root: &Path, file: &Path) -> Result<(), String> {
    let ext = file.extension().unwrap_or_default().to_string_lossy().to_lowercase();
    if !["ttf", "otf"].contains(&ext.as_str()) {
        return Err("Choose a font file: ttf or otf.".into());
    }
    let dir = root.join("fonts");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let part = dir.join("urdu-font.partial");
    fs::copy(file, &part).map_err(|e| format!("Could not copy the font: {e}"))?;
    for e in ["ttf", "otf"] {
        let _ = fs::remove_file(dir.join(format!("urdu-font.{e}")));
    }
    fs::rename(&part, dir.join(format!("urdu-font.{ext}"))).map_err(|e| format!("Could not copy the font: {e}"))
}

/// Copies a font file he picked, so the look still works when the original is gone. Returns its name in looks/fonts.
pub fn add_font(root: &Path, file: &Path) -> Result<String, String> {
    let ext = file.extension().unwrap_or_default().to_string_lossy().to_lowercase();
    if !["ttf", "otf", "woff", "woff2"].contains(&ext.as_str()) {
        return Err("Choose a font file: ttf, otf, woff or woff2.".into());
    }
    let bytes = fs::read(file).map_err(|e| format!("Could not read {}: {e}", file.display()))?;
    let dir = root.join("fonts");
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let stem: String = file.file_stem().unwrap_or_default().to_string_lossy().chars().map(|c| if c.is_alphanumeric() || " -_".contains(c) { c } else { '-' }).collect();
    for i in 1.. {
        let name = if i == 1 { format!("{stem}.{ext}") } else { format!("{stem} {i}.{ext}") };
        let to = dir.join(&name);
        match fs::read(&to) {
            Ok(there) if there == bytes => return Ok(name),
            Ok(_) => continue,
            Err(_) => {
                fs::write(&to, &bytes).map_err(|e| format!("Could not copy the font: {e}"))?;
                return Ok(name);
            }
        }
    }
    unreachable!()
}

/// Moves one saved look or voice to the Recycle Bin.
pub fn recycle(root: &Path, id: &str) -> Result<(), String> {
    let dir = root.join(safe_id(id)?);
    if !dir.join("look.json").is_file() && !dir.join("profile.json").is_file() && !dir.join("transcript.json").is_file() {
        return Err("It was not found.".into());
    }
    trash::delete(&dir).map_err(|e| format!("Could not move it to the Recycle Bin: {e}"))
}

pub fn voices(root: &Path) -> Vec<Value> {
    json_in(root, "profile.json")
        .into_iter()
        .filter(|(d, v)| d.join("ref.wav").is_file() && v["name"].is_string())
        .map(|(d, mut v)| {
            v["id"] = d.file_name().unwrap().to_string_lossy().into_owned().into();
            // Changes with every test sentence, so the window never plays an old one.
            v["tested"] = fs::metadata(d.join("test.wav")).and_then(|m| m.modified()).ok().and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok()).map(|t| t.as_millis() as u64).into();
            v["sample"] = Some(d.join("test.wav")).filter(|f| f.is_file()).map(|f| f.to_string_lossy().into_owned()).into();
            v["ways"] = ways(&d).into();
            v
        })
        .collect()
}

/// The ways of speaking he recorded for a voice: "calm", and "calm-ur" for Urdu.
fn ways(voice: &Path) -> Vec<String> {
    let mut all: Vec<String> = fs::read_dir(voice.join("ways")).into_iter().flatten().flatten().map(|e| e.path()).filter(|f| f.extension().is_some_and(|x| x == "wav") && f.with_extension("txt").is_file()).filter_map(|f| f.file_stem()?.to_str().map(String::from)).collect();
    all.sort();
    all
}

/// Takes back one recorded way of speaking. `bin` moves a file to the Recycle Bin.
pub fn forget_way(root: &Path, id: &str, way: &str, bin: impl Fn(&Path) -> Result<(), String>) -> Result<(), String> {
    let dir = root.join(safe_id(id)?).join("ways");
    for ext in ["wav", "txt"] {
        let f = dir.join(format!("{}.{ext}", safe_id(way)?));
        if f.is_file() {
            bin(&f)?;
        }
    }
    Ok(())
}

/// Another voice from the same recording, to change without losing the first.
pub fn copy_voice(root: &Path, id: &str) -> Result<String, String> {
    let from = root.join(safe_id(id)?);
    let mut v: Value = serde_json::from_str(&fs::read_to_string(from.join("profile.json")).map_err(|_| "The voice was not found.")?).map_err(|e| e.to_string())?;
    let name = format!("{} copy", v["name"].as_str().unwrap_or("Voice"));
    let new = new_id(root, &name);
    let part = root.join(format!(".making-{new}"));
    let _ = fs::remove_dir_all(&part);
    fs::create_dir_all(&part).map_err(|e| e.to_string())?;
    let work = || -> Result<(), String> {
        for f in VOICE_FILES {
            if from.join(f).is_file() {
                fs::copy(from.join(f), part.join(f)).map_err(|e| e.to_string())?;
            }
        }
        for way in ways(&from) {
            fs::create_dir_all(part.join("ways")).map_err(|e| e.to_string())?;
            for ext in ["wav", "txt"] {
                let f = format!("ways/{way}.{ext}");
                fs::copy(from.join(&f), part.join(&f)).map_err(|e| e.to_string())?;
            }
        }
        v["id"] = new.clone().into();
        v["name"] = name.into();
        write_atomic(&part.join("profile.json"), &serde_json::to_string_pretty(&v).map_err(|e| e.to_string())?)?;
        fs::rename(&part, root.join(&new)).map_err(|e| e.to_string())
    };
    work().inspect_err(|_| {
        let _ = fs::remove_dir_all(&part);
    })?;
    Ok(new)
}

pub fn update_voice(root: &Path, id: &str, name: &str, notes: &str) -> Result<(), String> {
    let file = root.join(safe_id(id)?).join("profile.json");
    let mut v: Value = serde_json::from_str(&fs::read_to_string(&file).map_err(|_| "The voice was not found.")?).map_err(|e| e.to_string())?;
    if name.trim().is_empty() {
        return Err("Give the voice a name.".into());
    }
    v["name"] = name.trim().into();
    v["notes"] = notes.trim().into();
    write_atomic(&file, &serde_json::to_string_pretty(&v).map_err(|e| e.to_string())?)
}

/// Font families installed in Windows, sorted.
pub fn installed_fonts() -> Vec<String> {
    use windows_sys::Win32::Foundation::LPARAM;
    use windows_sys::Win32::Graphics::Gdi::{EnumFontFamiliesExW, GetDC, ReleaseDC, DEFAULT_CHARSET, LOGFONTW, TEXTMETRICW};
    unsafe extern "system" fn each(font: *const LOGFONTW, _: *const TEXTMETRICW, _: u32, out: LPARAM) -> i32 {
        let name = unsafe { (*font).lfFaceName };
        let name = String::from_utf16_lossy(&name[..name.iter().position(|c| *c == 0).unwrap_or(name.len())]);
        if !name.starts_with('@') {
            unsafe { (*(out as *mut BTreeSet<String>)).insert(name) };
        }
        1
    }
    let mut all: BTreeSet<String> = BTreeSet::new();
    unsafe {
        let mut ask: LOGFONTW = std::mem::zeroed();
        ask.lfCharSet = DEFAULT_CHARSET;
        let dc = GetDC(std::ptr::null_mut());
        EnumFontFamiliesExW(dc, &ask, Some(each), &mut all as *mut _ as LPARAM, 0);
        ReleaseDC(std::ptr::null_mut(), dc);
    }
    all.into_iter().collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn title_styles_are_saved_beside_the_looks() {
        let root = std::env::temp_dir().join(format!("veditor-titles-{}", std::process::id()));
        let _ = fs::remove_dir_all(&root);
        assert!(save_title_style(&root, json!({"name": " ", "look": "card", "anim": "rise"})).is_err());
        assert!(save_title_style(&root, json!({"name": "Calm", "look": "card"})).is_err());
        assert!(save_title_style(&root, json!({"name": "Calm", "look": "../x", "anim": "rise"})).is_err());
        let id = save_title_style(&root, json!({"name": "Calm card", "look": "card", "anim": "rise", "size": "large", "evil": "x"})).unwrap();
        assert_eq!(id, "my-calm-card");
        let all = title_styles(&root);
        assert_eq!(all.len(), 1);
        assert_eq!(all[0]["size"], "large");
        assert!(all[0].get("evil").is_none());
        // Saved again under its id, it is replaced, not doubled.
        save_title_style(&root, json!({"id": id, "name": "Calm card", "look": "quiet", "anim": "type"})).unwrap();
        assert_eq!(title_styles(&root)[0]["look"], "quiet");
        let _ = fs::remove_dir_all(&root);
    }

    fn look(id: &str, name: &str) -> Value {
        json!({"version": 1, "id": id, "name": name, "base": "amber-night", "colors": {"primary": "#FF7A00"}, "theme": {"name": "x", "colors": {}}})
    }

    #[test]
    fn looks_are_saved_and_never_overwrite_each_other() {
        let d = tempfile::tempdir().unwrap();
        let r = d.path();
        assert_eq!(save_look(r, look("", " Café Noir! ")).unwrap(), "my-caf-noir");
        assert_eq!(save_look(r, look("", "Café Noir!")).unwrap(), "my-caf-noir-2");
        assert_eq!(save_look(r, look("", "نستعلیق")).unwrap(), "my-own");
        assert_eq!(save_look(r, look("paper-red", "Paper red")).unwrap(), "paper-red");
        let all = looks(r);
        assert_eq!(all.len(), 4);
        assert_eq!(all[0]["theme"]["name"], "my-caf-noir");
        for bad in ["../x", "a/b", "C:", "fonts", "A", "..", "my look"] {
            assert!(save_look(r, look(bad, "x")).is_err(), "{bad}");
            assert!(recycle(r, bad).is_err(), "{bad}");
        }
        assert!(save_look(r, look("", "  ")).is_err());
        fs::write(r.join("my-own/look.json"), "broken").unwrap();
        assert_eq!(looks(r).len(), 3);
        assert!(r.join("my-own/look.json").is_file());
    }

    #[test]
    fn a_changed_look_keeps_what_it_was() {
        let d = tempfile::tempdir().unwrap();
        let r = d.path();
        let id = save_look(r, look("", "One")).unwrap();
        save_look(r, look(&id, "One")).unwrap(); // the same again is not a version
        assert!(look_versions(r, &id).unwrap().is_empty());
        save_look(r, look(&id, "Two")).unwrap();
        save_look(r, look(&id, "Three")).unwrap();
        let v = look_versions(r, &id).unwrap();
        assert_eq!((v.len(), v[0]["look"]["name"].as_str(), v[1]["look"]["name"].as_str()), (2, Some("Two"), Some("One")));
        assert_eq!(looks(r).len(), 1);
        assert!(look_versions(r, "../x").is_err());
    }

    #[test]
    fn the_urdu_font_he_picked_comes_first() {
        let d = tempfile::tempdir().unwrap();
        let (r, win) = (d.path().join("looks"), d.path().join("win"));
        fs::create_dir_all(&win).unwrap();
        for f in ["Jameel Noori Nastaleeq.ttf", "Jameel Noori Nastaleeq Kasheeda.ttf", "arial.ttf"] {
            fs::write(win.join(f), f).unwrap();
        }
        // This PC may have the font for this user too, so only the kind is certain.
        assert!(urdu_font(&r, &win).unwrap().to_string_lossy().contains("Kasheeda"));
        let mine = d.path().join("Mehr.otf");
        fs::write(&mine, "mine").unwrap();
        set_urdu_font(&r, &mine).unwrap();
        assert_eq!(urdu_font(&r, &win).unwrap(), r.join("fonts").join("urdu-font.otf"));
        assert!(set_urdu_font(&r, Path::new("x.exe")).is_err() && mine.is_file());
    }

    #[test]
    fn fonts_are_copied_once() {
        let d = tempfile::tempdir().unwrap();
        let (a, b) = (d.path().join("in/Mine.ttf"), d.path().join("in2/Mine.ttf"));
        for (f, t) in [(&a, "one"), (&b, "two")] {
            fs::create_dir_all(f.parent().unwrap()).unwrap();
            fs::write(f, t).unwrap();
        }
        let r = d.path().join("looks");
        assert_eq!(add_font(&r, &a).unwrap(), "Mine.ttf");
        assert_eq!(add_font(&r, &a).unwrap(), "Mine.ttf");
        assert_eq!(add_font(&r, &b).unwrap(), "Mine 2.ttf");
        assert!(add_font(&r, Path::new("x.exe")).is_err());
        assert!(a.is_file());
    }

    #[test]
    fn voices_need_their_recording_and_can_be_renamed() {
        let d = tempfile::tempdir().unwrap();
        let v = d.path().join("my-me");
        fs::create_dir_all(&v).unwrap();
        fs::write(v.join("profile.json"), r#"{"name": "Me", "seconds": 12}"#).unwrap();
        assert!(voices(d.path()).is_empty());
        fs::write(v.join("ref.wav"), "x").unwrap();
        update_voice(d.path(), "my-me", " Wider ", "calm").unwrap();
        let all = voices(d.path());
        assert_eq!((all[0]["id"].as_str(), all[0]["name"].as_str(), all[0]["seconds"].as_i64()), (Some("my-me"), Some("Wider"), Some(12)));
        assert!(update_voice(d.path(), "my-me", " ", "").is_err());
        assert_eq!(all[0]["notes"], "calm");
        fs::create_dir_all(v.join("ways")).unwrap();
        for f in ["ways/calm.wav", "ways/calm.txt", "ways/news.wav", "ref-ur.wav"] {
            fs::write(v.join(f), "x").unwrap();
        }
        assert_eq!(copy_voice(d.path(), "my-me").unwrap(), "my-wider-copy");
        let all = voices(d.path());
        assert_eq!((&all[1]["ways"], d.path().join("my-wider-copy/ref-ur.wav").is_file()), (&serde_json::json!(["calm"]), true));
        forget_way(d.path(), "my-me", "calm", |f| fs::remove_file(f).map_err(|e| e.to_string())).unwrap();
        assert!(voices(d.path())[0]["ways"].as_array().unwrap().is_empty() && forget_way(d.path(), "my-me", "../ref", |_| Ok(())).is_err());
        assert_eq!((all.len(), all[1]["name"].as_str(), all[1]["id"].as_str()), (2, Some("Wider copy"), Some("my-wider-copy")));
        assert!(copy_voice(d.path(), "my-gone").is_err());
    }

    #[test]
    fn windows_fonts_are_found() {
        assert!(installed_fonts().iter().any(|f| f == "Segoe UI" || f == "Arial"));
    }
}
