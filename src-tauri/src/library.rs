//! Looks and voices he made himself. Looks: `_VEditor/looks/<id>/look.json`, fonts he picked in `looks/fonts`.
//! Voices: one folder each in the voices folder, written by `studio/voices.py`.

use crate::settings::write_atomic;
use serde_json::Value;
use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};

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
    fs::create_dir_all(root.join(&id)).map_err(|e| format!("Could not save the look: {e}"))?;
    write_atomic(&root.join(&id).join("look.json"), &serde_json::to_string_pretty(&look).map_err(|e| e.to_string())?)?;
    Ok(id)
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
    if !dir.join("look.json").is_file() && !dir.join("profile.json").is_file() {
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
            v["sample"] = Some(d.join("test.wav")).filter(|f| f.is_file()).map(|f| f.to_string_lossy().into_owned()).into();
            v
        })
        .collect()
}

pub fn rename_voice(root: &Path, id: &str, name: &str) -> Result<(), String> {
    let file = root.join(safe_id(id)?).join("profile.json");
    let mut v: Value = serde_json::from_str(&fs::read_to_string(&file).map_err(|_| "The voice was not found.")?).map_err(|e| e.to_string())?;
    if name.trim().is_empty() {
        return Err("Give the voice a name.".into());
    }
    v["name"] = name.trim().into();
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
        rename_voice(d.path(), "my-me", " Wider ").unwrap();
        let all = voices(d.path());
        assert_eq!((all[0]["id"].as_str(), all[0]["name"].as_str(), all[0]["seconds"].as_i64()), (Some("my-me"), Some("Wider"), Some(12)));
        assert!(rename_voice(d.path(), "my-me", " ").is_err());
    }

    #[test]
    fn windows_fonts_are_found() {
        assert!(installed_fonts().iter().any(|f| f == "Segoe UI" || f == "Arial"));
    }
}
