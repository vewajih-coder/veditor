//! The System check rows. Each one looks at this PC right now; nothing is remembered from last time.

use crate::engines;
use crate::jobs::quiet;
use crate::settings::{on_path, Settings};
use serde::Serialize;
use std::io::Read;
use std::path::Path;
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

#[derive(Clone, Debug, Serialize)]
pub struct Check {
    pub id: String,
    pub ok: bool,
    pub detail: String,
    /// Label of the Fix button. What it does is decided in `main.rs`, never by the screen.
    pub fix: Option<String>,
    /// For a speech or voice engine: whether it can run on this PC.
    pub fit: Option<engines::Fit>,
}

pub const ALL: [&str; 11] = ["gpu", "disk", "ffmpeg", "node", "python", "remotion", "whisper", "whisperx", "kokoro", "qwen3", "ai"];

/// What was found, or what is wrong plus the label of its Fix button.
type Answer = Result<String, (String, Option<&'static str>)>;

/// Run a program and return what it printed, or a short reason why not.
pub fn ask(program: &Path, args: &[&str], seconds: u64) -> Result<String, String> {
    let (ok, text) = ask_all(program, args, seconds)?;
    if ok {
        return Ok(text);
    }
    let reason = text.lines().rev().find(|l| !l.trim().is_empty());
    Err(reason.unwrap_or("It stopped with an error").to_string())
}

/// Whether it ended well, and everything it said.
pub fn ask_all(program: &Path, args: &[&str], seconds: u64) -> Result<(bool, String), String> {
    let mut cmd = Command::new(program);
    cmd.args(args).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped()).env("PYTHONUTF8", "1").env("PYTHONDONTWRITEBYTECODE", "1");
    let mut child = quiet(&mut cmd).spawn().map_err(|e| format!("Could not start {}: {e}", program.display()))?;
    let read = |mut r: Box<dyn Read + Send>| {
        std::thread::spawn(move || {
            let mut b = Vec::new();
            let _ = r.read_to_end(&mut b);
            String::from_utf8_lossy(&b).trim().to_string()
        })
    };
    let (out, err) = (read(Box::new(child.stdout.take().unwrap())), read(Box::new(child.stderr.take().unwrap())));
    let t = Instant::now();
    let status = loop {
        if let Some(s) = child.try_wait().map_err(|e| e.to_string())? {
            break s;
        }
        if t.elapsed() > Duration::from_secs(seconds) {
            let _ = child.kill();
            return Err(format!("No answer after {seconds} seconds"));
        }
        std::thread::sleep(Duration::from_millis(40));
    };
    let (out, err) = (out.join().unwrap_or_default(), err.join().unwrap_or_default());
    // The reason of a failure is on the second stream, if anywhere.
    let (first, second) = if status.success() { (out, err) } else { (err, out) };
    Ok((status.success(), if first.is_empty() { second } else { first }))
}

/// A speech or voice model: its Python package and its downloaded file.
fn model(s: &Settings, package: &str, name: &str, id: &str) -> Answer {
    let py = s.python().ok_or(("Needs the Python environment first".to_string(), Some("Choose Python")))?;
    let code = format!("from importlib.metadata import version; print(version('{package}'))");
    let v = ask(&py, &["-c", &code], 60).map_err(|_| (format!("{package} is not installed in the Python environment"), Some("Choose Python")))?;
    if crate::engines::has_model(s, id) {
        Ok(format!("{name}, {package} {v}"))
    } else {
        Err((format!("{name} isn't installed on this PC"), Some("Install model")))
    }
}

pub fn run(id: &str, s: &Settings) -> Check {
    let answer = match id {
        "gpu" => gpu(s),
        "disk" => disk(s),
        "ffmpeg" => match (on_path("ffmpeg.exe"), on_path("ffprobe.exe")) {
            (Some(p), Some(_)) => ask(&p, &["-version"], 15)
                .map(|o| format!("Version {}", o.split_whitespace().nth(2).unwrap_or("unknown")))
                .map_err(|e| (e, Some("Get FFmpeg"))),
            _ => Err(("FFmpeg was not found".into(), Some("Get FFmpeg"))),
        },
        "node" => node(s),
        "python" => python(s),
        "remotion" => remotion(s).map_err(|e| (e, Some(if s.engine().is_some() { "Install" } else { "Choose folder" }))),
        "whisper" => model(s, "faster-whisper", "Whisper large-v3", "whisper"),
        "whisperx" => on_path("whisperx-transcribe.cmd")
            .or_else(|| dirs::home_dir().map(|h| h.join(".local/bin/whisperx-transcribe.cmd")).filter(|p| p.is_file()))
            .map(|_| "Installed".to_string())
            .ok_or(("The whisperx-transcribe command was not found. Whisper's own word timings are used instead".into(), None)),
        "kokoro" => model(s, "kokoro", "Kokoro 82M", "kokoro"),
        "qwen3" => model(s, "qwen-tts", "Qwen3-TTS 1.7B", "qwen3"),
        "ai" => ai(s),
        _ => Err((format!("Unknown check: {id}"), None)),
    };
    let (ok, detail, fix) = match answer {
        Ok(d) => (true, d, None),
        Err((d, fix)) => (false, d, fix.map(String::from)),
    };
    Check { id: id.into(), ok, detail, fix, fit: None }
}

fn gpu(s: &Settings) -> Answer {
    let out = ask(Path::new("nvidia-smi"), &["--query-gpu=name,memory.total,memory.used", "--format=csv,noheader,nounits"], 15)
        .map_err(|_| ("No NVIDIA graphics card answered".to_string(), Some("Get driver")))?;
    let f: Vec<&str> = out.lines().next().unwrap_or("").split(',').map(str::trim).collect();
    let gb = |i: usize| f.get(i).and_then(|x| x.parse::<f64>().ok()).unwrap_or(0.0) / 1024.0;
    let off = if s.use_gpu { "" } else { ". Switched off in Settings" };
    Ok(format!("{}, {:.0} GB memory, {:.1} GB free now{off}", f[0], gb(1), gb(1) - gb(2)))
}

fn disk(s: &Settings) -> Answer {
    let fix = Some("Change folder");
    let gb = free_space(&s.projects().map_err(|e| (e, fix))?).map_err(|e| (e, fix))? as f64 / 1e9;
    if gb >= 15.0 {
        Ok(format!("{gb:.0} GB free where your projects are kept"))
    } else {
        Err((format!("Only {gb:.0} GB free where your projects are kept. Long videos need about 15 GB"), fix))
    }
}

fn node(s: &Settings) -> Answer {
    let fix = Some("Get Node.js");
    let exe = s.node().ok_or(("Node.js was not found".to_string(), fix))?;
    let v = ask(&exe, &["--version"], 15).map_err(|e| (e, fix))?;
    let v = v.trim_start_matches('v');
    let major: u32 = v.split('.').next().and_then(|m| m.parse().ok()).unwrap_or(0);
    if major >= 20 {
        Ok(format!("Version {v}"))
    } else {
        Err((format!("Version {v} is too old. It needs 20 or newer"), fix))
    }
}

fn python(s: &Settings) -> Answer {
    let fix = Some("Choose Python");
    let exe = s.python().ok_or(("The pipeline's Python environment was not found".to_string(), fix))?;
    let code = "import sys, torch; print('Python %d.%d, PyTorch %s' % (*sys.version_info[:2], torch.__version__)); print(torch.cuda.is_available())";
    let out = ask(&exe, &["-c", code], 90).map_err(|e| (e, fix))?;
    let mut lines = out.lines();
    let v = lines.next().unwrap_or("").to_string();
    if lines.next() == Some("True") {
        Ok(format!("{v}, can use the graphics card"))
    } else {
        Err((format!("{v}, but it cannot use the graphics card"), fix))
    }
}

fn remotion(s: &Settings) -> Result<String, String> {
    let engine = s.engine().ok_or("The engine folder was not found")?;
    let text = std::fs::read_to_string(engine.join("node_modules/remotion/package.json")).map_err(|_| "Remotion is not installed in the engine folder")?;
    let v: serde_json::Value = serde_json::from_str(&text).map_err(|_| "The Remotion install is damaged")?;
    Ok(format!("Version {}", v["version"].as_str().unwrap_or("unknown")))
}

/// One AI he can connect. Whether he is signed in is what its own program says; the login itself is never looked at.
#[derive(Clone, Debug, Serialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Provider {
    pub id: &'static str,
    pub name: &'static str,
    pub installed: bool,
    pub signed_in: bool,
    pub detail: String,
}

pub fn provider(id: &str, s: &Settings) -> Option<Provider> {
    let (id, name, exe, args): (_, _, _, &[&str]) = match id {
        "claude" => ("claude", "Claude Code", s.claude(), &["auth", "status"]),
        "codex" => ("codex", "ChatGPT", s.codex(), &["login", "status"]),
        _ => return None,
    };
    let no = |detail: &str| Provider { id, name, installed: false, signed_in: false, detail: detail.into() };
    let Some(exe) = exe else { return Some(no("Not installed")) };
    let Ok(version) = ask(&exe, &["--version"], 30) else { return Some(no("Not installed")) };
    let version = version.split_whitespace().find(|w| w.starts_with(|c: char| c.is_ascii_digit())).unwrap_or("").to_string();
    // Claude answers in JSON, also when signed out. Codex answers in words, on either stream.
    let (signed_in, plan) = match ask_all(&exe, args, 30) {
        Ok((ok, text)) if id == "claude" => {
            let v: serde_json::Value = serde_json::from_str(&text).unwrap_or_default();
            (ok && v["loggedIn"] == true, v["subscriptionType"].as_str().map(|p| format!(" on the {p} plan")))
        }
        Ok((ok, text)) => {
            let key = text.contains("API key");
            (ok && text.starts_with("Logged in"), key.then(|| " with an API key".to_string()))
        }
        Err(_) => (false, None),
    };
    let detail = if signed_in { format!("Signed in{}, version {version}", plan.unwrap_or_default()) } else { format!("Not signed in, version {version}") };
    Some(Provider { id, name, installed: true, signed_in, detail })
}

pub fn providers(s: &Settings) -> Vec<Provider> {
    std::thread::scope(|t| {
        let all: Vec<_> = ["claude", "codex"].map(|id| t.spawn(move || provider(id, s))).into();
        all.into_iter().filter_map(|h| h.join().ok().flatten()).collect()
    })
}

fn ai(s: &Settings) -> Answer {
    let all = providers(s);
    let on: Vec<String> = all.iter().filter(|p| p.signed_in).map(|p| format!("{}: {}", p.name, p.detail.to_lowercase())).collect();
    if on.is_empty() {
        return Err(("Neither Claude Code nor ChatGPT is connected".into(), Some("Connect")));
    }
    Ok(on.join(". "))
}

/// Free space on the drive that holds `path`, which may not exist yet.
pub fn free_space(path: &Path) -> Result<u64, String> {
    let there = path.ancestors().find(|p| p.is_dir()).ok_or(format!("The drive for {} was not found", path.display()))?;
    use std::os::windows::ffi::OsStrExt;
    let wide: Vec<u16> = there.as_os_str().encode_wide().chain([0]).collect();
    let mut free = 0u64;
    // The path is a valid, zero-ended string and `free` outlives the call.
    let ok = unsafe { windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW(wide.as_ptr(), &mut free, std::ptr::null_mut(), std::ptr::null_mut()) };
    if ok == 0 {
        return Err(format!("Could not read the free space: {}", std::io::Error::last_os_error()));
    }
    Ok(free)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn missing_tools_are_reported_not_hidden() {
        let s = Settings {
            engine_dir: "C:/nowhere".into(),
            python: "C:/nowhere/python.exe".into(),
            node: "C:/nowhere/node.exe".into(),
            claude: "C:/nowhere/claude.exe".into(),
            codex: "C:/nowhere/codex.exe".into(),
            ..Default::default()
        };
        for id in ["node", "python", "remotion", "whisper", "kokoro", "qwen3", "ai"] {
            let c = run(id, &s);
            assert!(!c.ok && c.fix.is_some() && !c.detail.is_empty(), "{c:?}");
        }
    }

    #[test]
    fn a_program_that_hangs_is_given_up_on() {
        let e = ask(Path::new("powershell.exe"), &["-NoProfile", "-Command", "Start-Sleep 20"], 1).unwrap_err();
        assert_eq!(e, "No answer after 1 seconds");
    }

    #[test]
    fn disk_space_of_a_folder_that_does_not_exist_yet() {
        assert!(free_space(&std::env::temp_dir().join("not made yet/it's")).unwrap() > 0);
    }
}
