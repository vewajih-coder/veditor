//! System check's buttons: Install, Update and Repair, and asking the makers for the newest version.
//! Nothing here runs by itself, and only official sources are used: winget, npm, pip, Hugging Face and the makers' own installers.

use crate::checks::ask;
use crate::engines;
use crate::jobs::{Lane, Spec};
use crate::settings::Settings;
use serde::Serialize;
use serde_json::Value;
use std::path::Path;

const FILE: &str = include_str!("../../shared/parts.json");
const SCRIPT: &str = include_str!("tools.ps1");

pub fn parts() -> Vec<Value> {
    serde_json::from_str::<Value>(FILE).expect("shared/parts.json")["parts"].as_array().cloned().unwrap_or_default()
}

pub fn part(id: &str) -> Option<Value> {
    parts().into_iter().find(|p| p["id"] == id)
}

/// What the maker offers now, against what is here.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Newest {
    pub id: String,
    pub current: String,
    pub latest: String,
    pub newer: bool,
    /// Whether the Update button can do it.
    pub can: bool,
    pub note: String,
}

fn numbers(v: &str) -> Vec<u64> {
    v.trim_start_matches('v').split(['.', '-', '+']).map_while(|n| n.parse().ok()).collect()
}

pub fn is_newer(latest: &str, current: &str) -> bool {
    let (a, b) = (numbers(latest), numbers(current));
    !a.is_empty() && !b.is_empty() && a > b
}

/// The installed version and the newer one of `winget list`, whose words depend on the language of Windows but not the order.
fn listed(text: &str, id: &str) -> Option<(String, Option<String>)> {
    let line = text.lines().find(|l| l.split_whitespace().any(|w| w == id))?;
    let mut after = line.split_whitespace().skip_while(|w| *w != id).skip(1);
    let current = after.next()?.to_string();
    Some((current, after.next().filter(|v| v.starts_with(|c: char| c.is_ascii_digit())).map(String::from)))
}

fn winget(id: &str) -> Result<Option<(String, Option<String>)>, String> {
    let exe = std::env::split_paths(&crate::settings::path()).flat_map(|d| [d.join("winget.exe"), d.join("winget.cmd")]).find(|p| std::fs::symlink_metadata(p).is_ok()).ok_or("Windows' own installer, winget, was not found")?;
    let out = crate::checks::ask_all(&exe, &["list", "--id", id, "--exact", "--source", "winget", "--accept-source-agreements", "--disable-interactivity"], 90)?;
    Ok(listed(&out.1, id))
}

/// Node.js has two names there: the long-term version and the newest one.
fn installed_as(id: &str, listed_id: &str) -> Result<(String, Option<(String, Option<String>)>), String> {
    let ids: &[&str] = if id == "node" { &["OpenJS.NodeJS", "OpenJS.NodeJS.LTS"] } else { &[listed_id] };
    for one in ids {
        if let Some(found) = winget(one)? {
            return Ok((one.to_string(), Some(found)));
        }
    }
    Ok((listed_id.to_string(), None))
}

fn web(url: &str) -> Result<Value, String> {
    let curl = std::env::var_os("SystemRoot").map(|w| Path::new(&w).join(r"System32\curl.exe")).filter(|p| p.is_file()).ok_or("curl, a part of Windows, was not found")?;
    let text = ask(&curl, &["--silent", "--show-error", "--fail", "--location", "--max-time", "25", url], 30).map_err(|_| "The maker's site did not answer. Check the internet connection".to_string())?;
    serde_json::from_str(&text).map_err(|_| "The maker's site gave an answer that could not be read".into())
}

/// `now` is the version System check found, or empty when it is not installed.
pub fn newest(id: &str, now: &str, s: &Settings) -> Result<Newest, String> {
    let p = part(id).ok_or("There is no such part.")?;
    let n = Newest { id: id.into(), current: now.into(), ..Default::default() };
    if let Some(note) = p["keeps"].as_str() {
        return Ok(Newest { note: note.into(), ..n });
    }
    if let Some(w) = p["winget"].as_str() {
        if now.is_empty() {
            return Ok(Newest { note: "Install brings the newest version.".into(), ..n });
        }
        return Ok(match installed_as(id, w)?.1 {
            Some((_, Some(latest))) => Newest { latest, newer: true, can: true, ..n },
            Some((current, None)) => Newest { latest: current, note: "This is the newest version.".into(), ..n },
            None => Newest { note: "It was not installed through winget, so update it where you got it. Repair installs it through winget.".into(), ..n },
        });
    }
    if let Some(name) = p["npm"].as_str() {
        let v = web(&format!("https://registry.npmjs.org/{}/latest", name.replace('/', "%2F")))?;
        let latest = v["version"].as_str().unwrap_or_default().to_string();
        let newer = is_newer(&latest, now);
        let tested = p["tested"] == true;
        let note = match (newer, tested) {
            (true, true) => "VEditor was tested with the version you have, so it stays until VEditor itself is updated.",
            (true, false) => "",
            _ if now.is_empty() => "Install brings the newest version.",
            _ => "This is the newest version.",
        };
        return Ok(Newest { latest, newer: newer && !tested, can: newer && !tested, note: note.into(), ..n });
    }
    if p["tested"] == true {
        return Ok(Newest { note: if now.is_empty() { "Install brings the version VEditor was tested with." } else { "It stays at the version VEditor was tested with." }.into(), ..n });
    }
    if let Some(repo) = engines::repo(id) {
        if now.is_empty() {
            return Ok(Newest { note: "Install brings the newest version.".into(), ..n });
        }
        let latest = web(&format!("https://huggingface.co/api/models/{repo}"))?["sha"].as_str().unwrap_or_default().to_string();
        let here = std::fs::read_to_string(s.models().join("hub").join(format!("models--{}", repo.replace('/', "--"))).join("refs/main")).unwrap_or_default();
        let short = |v: &str| v.trim().chars().take(7).collect::<String>();
        let newer = !latest.is_empty() && latest != here.trim();
        return Ok(Newest { current: short(&here), latest: short(&latest), newer, can: newer, note: if newer { "The maker changed files of this model." } else { "This is the newest version." }.into(), ..n });
    }
    if id == "gpu" {
        return Ok(Newest { note: "NVIDIA has no list VEditor can ask. Its driver page shows the newest one.".into(), ..n });
    }
    Ok(Newest { note: "There is nothing to update.".into(), ..n })
}

fn powershell(id: &str, title: &str, cwd: &Path, env: Vec<(String, String)>) -> Spec {
    let mut env = env;
    env.push(("TOOL_PATH".into(), crate::settings::path().to_string_lossy().into_owned()));
    Spec {
        kind: format!("tool-{id}"),
        title: title.into(),
        lane: Lane::Gpu, // alone: a render must not lose the tool it is using
        project: None,
        program: "powershell.exe".into(),
        args: vec!["-NoProfile".into(), "-ExecutionPolicy".into(), "Bypass".into(), "-Command".into(), SCRIPT.into()],
        cwd: cwd.into(),
        env,
    }
}

/// The task behind a button, for everything but the models.
pub fn task(s: &Settings, id: &str, how: &str, home: &Path) -> Result<Spec, String> {
    let p = part(id).ok_or("There is no such part.")?;
    let name = p["name"].as_str().unwrap_or(id);
    let verb = match how {
        "install" => "Install",
        "update" => "Update",
        "repair" => "Repair",
        _ => return Err("There is no such button.".into()),
    };
    let title = format!("{verb} {name}");
    if id == "python" {
        let engine = s.engine().ok_or("Choose the engine folder in Settings.")?;
        let card = ask(Path::new("nvidia-smi"), &["-L"], 15).is_ok_and(|t| t.contains("GPU"));
        let env = vec![("TOOL_VENV".into(), engine.join(".venv").to_string_lossy().into_owned()), ("TOOL_TORCH".into(), if card { "cu128" } else { "cpu" }.into())];
        return Ok(powershell(id, &title, &engine, env));
    }
    if id == "remotion" {
        let engine = s.engine().ok_or("Choose the engine folder in Settings.")?;
        let node = s.node().ok_or("Install Node.js first.")?;
        let npm = node.parent().map(|d| d.join("node_modules/npm/bin/npm-cli.js")).filter(|p| p.is_file()).ok_or("npm was not found next to Node.js. Repair Node.js first.")?;
        let args = vec![npm.to_string_lossy().into_owned(), "ci".into(), "--no-audit".into(), "--no-fund".into()];
        return Ok(Spec { kind: "tool-remotion".into(), title, lane: Lane::Gpu, project: None, program: node, args, cwd: engine, env: vec![("PATH".into(), crate::settings::path().to_string_lossy().into_owned())] });
    }
    if let ("claude" | "codex", "update") = (id, how) {
        let exe = if id == "claude" { s.claude() } else { s.codex() }.ok_or("Install it first.")?;
        return Ok(Spec { kind: format!("tool-{id}"), title, lane: Lane::Gpu, project: None, program: exe, args: vec!["update".into()], cwd: home.into(), env: vec![] });
    }
    let exe = match id {
        "node" => "node.exe",
        "ffmpeg" => "ffmpeg.exe",
        "git" => "git.exe",
        _ => return Err("This one has no button of its own.".into()),
    };
    let listed_id = p["winget"].as_str().unwrap_or_default();
    // Repairing or updating keeps the kind of Node.js that is here.
    let real = if how == "install" { listed_id.to_string() } else { installed_as(id, listed_id)?.0 };
    Ok(powershell(id, &title, home, vec![("TOOL_ID".into(), real), ("TOOL_HOW".into(), how.into()), ("TOOL_EXE".into(), exe.into())]))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versions_are_compared_as_numbers() {
        assert!(is_newer("26.12.1", "26.3.0"));
        assert!(is_newer("9.1", "8.1.2"));
        assert!(!is_newer("4.0.549", "4.0.549"));
        assert!(!is_newer("2.1.99", "2.1.351"));
        assert!(!is_newer("", "1.0"));
        assert!(!is_newer("1.0", ""));
    }

    #[test]
    fn winget_is_read_in_any_language() {
        let text = "Name    Kennung       Version Verfügbar Quelle\r\n---------\r\nNode.js OpenJS.NodeJS 26.3.0  26.12.1   winget\r\nGit Git.Git 2.55.0.2 winget";
        assert_eq!(listed(text, "OpenJS.NodeJS"), Some(("26.3.0".into(), Some("26.12.1".into()))));
        assert_eq!(listed(text, "Git.Git"), Some(("2.55.0.2".into(), None)));
        assert_eq!(listed(text, "OpenJS.NodeJS.LTS"), None);
    }

    #[test]
    fn every_row_of_the_check_has_its_words() {
        let ids: Vec<String> = parts().iter().map(|p| p["id"].as_str().unwrap().to_string()).collect();
        assert_eq!(ids, crate::checks::ALL.map(String::from));
        for p in parts() {
            assert!(["name", "what", "group"].iter().all(|k| p[k].as_str().is_some_and(|t| !t.is_empty())) && p["needed"].is_boolean(), "{p}");
            assert!(p["installs"].is_string() || p["id"] == "disk" || p["keeps"].is_string(), "{p}");
        }
    }

    #[test]
    fn only_known_buttons_make_a_task() {
        let s = Settings::default();
        let home = std::env::temp_dir();
        for (id, how) in [("git", "explode"), ("disk", "install"), ("nothing", "install"), ("gpu", "update")] {
            assert!(task(&s, id, how, &home).is_err(), "{id} {how}");
        }
        let t = task(&s, "ffmpeg", "install", &home).ok().unwrap();
        assert!(t.kind == "tool-ffmpeg" && t.env.contains(&("TOOL_ID".into(), "Gyan.FFmpeg".into())));
    }
}
