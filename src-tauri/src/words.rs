//! Transcripts of the Transcribe page: `_VEditor/transcripts/<id>/transcript.json`, with subtitle and text files beside it.

use crate::library;
use crate::settings::write_atomic;
use serde_json::{json, Value};
use std::fs;
use std::path::{Path, PathBuf};

pub fn list(root: &Path) -> Vec<Value> {
    let mut all: Vec<Value> = fs::read_dir(root)
        .into_iter()
        .flatten()
        .flatten()
        .filter_map(|e| {
            let mut t: Value = serde_json::from_str(&fs::read_to_string(e.path().join("transcript.json")).ok()?).ok()?;
            t["words"].as_array()?;
            t["id"] = e.file_name().to_string_lossy().into_owned().into();
            t["folder"] = e.path().to_string_lossy().into_owned().into();
            t["mediaThere"] = t["media"].as_str().is_some_and(|m| Path::new(m).is_file()).into();
            Some(t)
        })
        .collect();
    all.sort_by_key(|t| std::cmp::Reverse(t["made"].as_u64()));
    all
}

/// Only the words and the name change. Files made under the old name go, so there are never two that differ.
pub fn save(root: &Path, id: &str, name: &str, words: Value) -> Result<PathBuf, String> {
    let dir = root.join(library::safe_id(id)?);
    let name = name.trim();
    let good = words.as_array().is_some_and(|l| !l.is_empty() && l.iter().all(|w| w["word"].as_str().is_some_and(|x| !x.trim().is_empty()) && w["start"].is_number() && w["end"].is_number()));
    if name.is_empty() || !good {
        return Err("Every word needs a text and a time, and the transcript a name.".into());
    }
    let file = dir.join("transcript.json");
    let mut t: Value = serde_json::from_str(&fs::read_to_string(&file).map_err(|_| "That transcript is not there any more.")?).map_err(|e| e.to_string())?;
    t["name"] = json!(name);
    t["words"] = words;
    write_atomic(&file, &serde_json::to_string_pretty(&t).map_err(|e| e.to_string())?)?;
    for e in fs::read_dir(&dir).into_iter().flatten().flatten() {
        if e.path().extension().is_some_and(|x| x == "srt" || x == "vtt" || x == "txt") {
            let _ = fs::remove_file(e.path());
        }
    }
    Ok(dir)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn corrections_are_saved_and_old_files_go() {
        let d = tempfile::tempdir().unwrap();
        let t = d.path().join("talk");
        fs::create_dir_all(&t).unwrap();
        fs::write(t.join("transcript.json"), json!({"name": "Talk", "media": "x.mp4", "made": 5, "words": [{"word": "Helo", "start": 0, "end": 1}]}).to_string()).unwrap();
        fs::write(t.join("Talk.srt"), "old").unwrap();
        assert!(save(d.path(), "talk", "Talk", json!([])).is_err());
        assert!(save(d.path(), "talk", "Talk", json!([{"word": " ", "start": 0, "end": 1}])).is_err());
        assert!(save(d.path(), "../talk", "Talk", json!([{"word": "a", "start": 0, "end": 1}])).is_err());
        save(d.path(), "talk", "My talk", json!([{"word": "Hello", "start": 0, "end": 1}])).unwrap();
        let all = list(d.path());
        assert_eq!((all.len(), all[0]["id"].as_str(), all[0]["name"].as_str(), all[0]["words"][0]["word"].as_str(), all[0]["mediaThere"].as_bool()), (1, Some("talk"), Some("My talk"), Some("Hello"), Some(false)));
        assert!(!t.join("Talk.srt").exists());
    }
}
