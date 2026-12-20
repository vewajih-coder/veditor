//! Clean up test files. Lists what can go, and moves only what is on that list to the Recycle Bin.
//!
//! Never listed: source footage, notes, finished videos of real projects, cloned voices, looks, or anything outside the
//! projects folder, the projects he opened from elsewhere, and the app's own logs.

use crate::projects::{self, Entry};
use crate::settings::Settings;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

#[derive(Clone, Debug, Serialize, PartialEq)]
pub struct Item {
    pub path: String,
    pub group: &'static str,
    pub name: String,
    pub bytes: u64,
    /// The project it belongs to, if any.
    pub project: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct Cleaned {
    pub bytes: u64,
    pub count: usize,
    pub failed: Vec<String>,
}

/// Links and junctions are counted as nothing and never followed.
pub fn size(path: &Path) -> u64 {
    let Ok(m) = fs::symlink_metadata(path) else { return 0 };
    if m.is_file() {
        return m.len();
    }
    if !m.is_dir() {
        return 0;
    }
    fs::read_dir(path).into_iter().flatten().flatten().map(|e| size(&e.path())).sum()
}

fn children(dir: &Path) -> Vec<PathBuf> {
    let mut v: Vec<PathBuf> = fs::read_dir(dir).into_iter().flatten().flatten().map(|e| e.path()).collect();
    v.sort();
    v
}

/// `in_use` says whether a task is working on a project, `busy` whether any task is running at all.
pub fn list(s: &Settings, home: &Path, engine: Option<&Path>, in_use: impl Fn(&str) -> bool, busy: bool) -> Vec<Item> {
    let mut out = vec![];
    let mut add = |path: PathBuf, group, name: &str, project: Option<&Entry>| {
        let bytes = size(&path);
        if bytes > 0 {
            out.push(Item { path: path.to_string_lossy().into_owned(), group, name: name.into(), bytes, project: project.map(|e| e.path.clone()) });
        }
    };
    for e in projects::list(Path::new(&s.projects_dir), &s.other_projects) {
        if in_use(&e.path) {
            continue;
        }
        let dir = PathBuf::from(&e.path);
        let name = &e.project.name;
        if e.project.extra.get("test") == Some(&true.into()) {
            add(dir, "Test projects", name, Some(&e));
            continue;
        }
        add(dir.join(".build"), "Working files of projects", name, Some(&e));
        add(dir.join(".cache"), "Preview stills and caches", name, Some(&e));
        for f in children(&dir.join("renders")) {
            let file = f.file_name().unwrap_or_default().to_string_lossy().into_owned();
            if f.is_file() && file.contains(".partial.") {
                add(f, "Unfinished renders", &format!("{name}, {file}"), Some(&e));
            }
        }
        for f in children(&dir.join("versions")) {
            let file = f.file_name().unwrap_or_default().to_string_lossy().into_owned();
            if f.is_file() && file.starts_with("talking-head ") {
                add(f, "Older versions of cut videos", &format!("{name}, {file}"), Some(&e));
            }
        }
    }
    if let (Ok(own), false) = (s.own(), busy) {
        add(own.join("test"), "Test video and voice samples", "10-second test video", None);
        add(own.join("voices"), "Test video and voice samples", "Voice samples", None);
        add(own.join("temp"), "Temporary files", "Left by renders", None);
        add(own.join("cache"), "Preview stills and caches", "Prepared graphics, made again at the next render", None);
    }
    if let (Some(e), false) = (engine, busy) {
        add(e.join("node_modules").join(".cache"), "Preview stills and caches", "Working files of the animation engine, made again at the next render", None);
    }
    if !busy {
        add(home.join("logs").join("tasks"), "Logs", "Logs of finished tasks", None);
    }
    out
}

/// Only paths that are on the list right now are touched, whatever the screen asked for.
pub fn clean(list: &[Item], chosen: &[String], bin: impl Fn(&Path) -> Result<(), String>) -> Cleaned {
    let mut done = Cleaned { bytes: 0, count: 0, failed: vec![] };
    for item in list.iter().filter(|i| chosen.contains(&i.path)) {
        match bin(Path::new(&item.path)) {
            Ok(()) => {
                done.bytes += item.bytes;
                done.count += 1;
            }
            Err(e) => {
                crate::log(&format!("could not clean up {}: {e}", item.path));
                done.failed.push(item.name.clone());
            }
        }
    }
    done
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::projects::NewProject;

    fn project(root: &Path, name: &str) -> Entry {
        let e = projects::create(root, NewProject { name: name.into(), mode: "script".into(), formats: vec!["16:9".into()], look: "amber-night".into(), voice: "am_michael".into(), minutes: None, ..Default::default() }).unwrap();
        for f in ["renders/video.mp4", "renders/video.partial.mp4", "sources/footage.mp4", "versions/talking-head 1.mp4", "versions/approved.mp4", ".build/public/media/copy.mp4"] {
            let p = Path::new(&e.path).join(f);
            fs::create_dir_all(p.parent().unwrap()).unwrap();
            fs::write(p, "12345").unwrap();
        }
        e
    }

    #[test]
    fn lists_only_what_may_go_and_removes_only_what_is_listed() {
        let (root, home) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let s = Settings { projects_dir: root.path().to_string_lossy().into_owned(), ..Default::default() };
        let real = project(root.path(), "Real");
        let mut test = project(root.path(), "Test");
        test.project.extra.insert("test".into(), true.into());
        projects::save(Path::new(&test.path), test.project.clone()).unwrap();
        fs::create_dir_all(root.path().join("_VEditor/my-voices")).unwrap();
        fs::write(root.path().join("_VEditor/my-voices/me.wav"), "voice").unwrap();
        fs::create_dir_all(root.path().join("_VEditor/test")).unwrap();
        fs::write(root.path().join("_VEditor/test/a.mp4"), "123").unwrap();
        fs::create_dir_all(root.path().join("his holiday")).unwrap();
        fs::write(root.path().join("his holiday/a.mp4"), "123").unwrap();

        let all = list(&s, home.path(), None, |_| false, false);
        let mut paths: Vec<&str> = all.iter().map(|i| i.path.as_str()).collect();
        paths.sort();
        let r = |p: &str| Path::new(&real.path).join(p).to_string_lossy().into_owned();
        let mut want = [r(".build"), r("versions").to_string() + "\\talking-head 1.mp4", r("renders").to_string() + "\\video.partial.mp4", test.path.clone(), root.path().join("_VEditor").join("test").to_string_lossy().into_owned()];
        want.sort();
        assert_eq!(paths, want);

        // Something not on the list is ignored, even if the screen asks for it.
        let footage = r("sources").to_string() + "\\footage.mp4";
        let gone = std::cell::RefCell::new(vec![]);
        let c = clean(&all, &[footage, test.path.clone()], |p| { gone.borrow_mut().push(p.to_path_buf()); Ok(()) });
        assert_eq!(*gone.borrow(), [PathBuf::from(&test.path)]);
        assert!(c.count == 1 && c.bytes >= 20 && c.failed.is_empty());

        // While a task runs, its project and the shared folders are left alone.
        let busy = list(&s, home.path(), None, |p| p == test.path, true);
        assert!(busy.iter().all(|i| i.project.as_deref() == Some(real.path.as_str())), "{busy:?}");
    }
}
