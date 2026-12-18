//! The System check rows. Each one looks at this PC right now; nothing is remembered from last time.

use crate::jobs::quiet;
use crate::settings::{on_path, Settings};
use serde::Serialize;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

#[derive(Clone, Debug, Serialize)]
pub struct Check {
    pub id: String,
    pub ok: bool,
    pub detail: String,
    /// Label of the Fix button. What it does is decided in `main.rs`, never by the screen.
    pub fix: Option<String>,
}

pub const ALL: [&str; 11] = ["gpu", "disk", "ffmpeg", "node", "python", "remotion", "whisper", "whisperx", "kokoro", "qwen3", "claude"];

/// What was found, or what is wrong plus the label of its Fix button.
type Answer = Result<String, (String, Option<&'static str>)>;

/// Run a program and return what it printed, or a short reason why not.
pub fn ask(program: &Path, args: &[&str], seconds: u64) -> Result<String, String> {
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
    if status.success() {
        return Ok(out);
    }
    let reason = err.lines().rev().find(|l| !l.trim().is_empty()).or(out.lines().last());
    Err(reason.unwrap_or("It stopped with an error").to_string())
}

/// Is this file of a Hugging Face model already on the PC?
fn model_has(s: &Settings, repo: &str, file: &str) -> bool {
    let snapshots = s.models().join("hub").join(format!("models--{}", repo.replace('/', "--"))).join("snapshots");
    let has = |dir: PathBuf| dir.join(file).metadata().map(|m| m.len() > 0).unwrap_or(false);
    std::fs::read_dir(snapshots).map(|d| d.flatten().any(|s| has(s.path()))).unwrap_or(false)
}

/// A speech or voice model: its Python package and its downloaded file.
fn model(s: &Settings, package: &str, name: &str, repo: &str, file: &str) -> Answer {
    let py = s.python().ok_or(("Needs the Python environment first".to_string(), Some("Choose Python")))?;
    let code = format!("from importlib.metadata import version; print(version('{package}'))");
    let v = ask(&py, &["-c", &code], 60).map_err(|_| (format!("{package} is not installed in the Python environment"), Some("Choose Python")))?;
    if model_has(s, repo, file) {
        Ok(format!("{name}, {package} {v}"))
    } else {
        Err((format!("{name} is not downloaded yet"), Some("Download model")))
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
        "whisper" => model(s, "faster-whisper", "Whisper large-v3", "Systran/faster-whisper-large-v3", "model.bin"),
        "whisperx" => on_path("whisperx-transcribe.cmd")
            .or_else(|| dirs::home_dir().map(|h| h.join(".local/bin/whisperx-transcribe.cmd")).filter(|p| p.is_file()))
            .map(|_| "Installed".to_string())
            .ok_or(("The whisperx-transcribe command was not found. Whisper's own word timings are used instead".into(), None)),
        "kokoro" => model(s, "kokoro", "Kokoro 82M", "hexgrad/Kokoro-82M", "kokoro-v1_0.pth"),
        "qwen3" => model(s, "qwen-tts", "Qwen3-TTS 1.7B", "Qwen/Qwen3-TTS-12Hz-1.7B-Base", "model.safetensors"),
        "claude" => claude(s),
        _ => Err((format!("Unknown check: {id}"), None)),
    };
    let (ok, detail, fix) = match answer {
        Ok(d) => (true, d, None),
        Err((d, fix)) => (false, d, fix.map(String::from)),
    };
    Check { id: id.into(), ok, detail, fix }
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

fn claude(s: &Settings) -> Answer {
    let get = Some("Get Claude Code");
    let exe = s.claude().ok_or(("Claude Code was not found".to_string(), get))?;
    let version = ask(&exe, &["--version"], 30).map_err(|e| (e, get))?;
    let version = version.split_whitespace().next().unwrap_or("");
    let status = ask(&exe, &["auth", "status"], 30).ok().and_then(|o| serde_json::from_str::<serde_json::Value>(&o).ok());
    match status {
        Some(v) if v["loggedIn"] == true => {
            let plan = v["subscriptionType"].as_str().map(|p| format!(" on the {p} plan")).unwrap_or_default();
            Ok(format!("Signed in{plan}, version {version}"))
        }
        _ => Err(("Claude Code is not signed in".into(), Some("Sign in"))),
    }
}

/// Free space on the drive that holds `path`, which may not exist yet.
fn free_space(path: &Path) -> Result<u64, String> {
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
            ..Default::default()
        };
        for id in ["node", "python", "remotion", "whisper", "kokoro", "qwen3", "claude"] {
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
