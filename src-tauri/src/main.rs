#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod checks;
mod engines;
mod jobs;
mod library;
mod projects;
mod settings;
mod storage;

use checks::Check;
use jobs::{Job, Lane, Queue, Spec, Status};
use projects::{Entry, NewProject, Project};
use serde::Serialize;
use settings::{Settings, WindowBox};
use std::io::Write;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::sync::{Arc, Mutex};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, State, WebviewUrl, WebviewWindowBuilder, WindowEvent};

struct App {
    home: PathBuf,
    settings: Mutex<Settings>,
    queue: Arc<Queue>,
}

type Res<T> = Result<T, String>;

/// One line in the app's own log, kept on this PC only.
pub fn log(line: &str) {
    if cfg!(test) {
        return eprintln!("{line}");
    }
    let dir = settings::home().join("logs");
    let _ = std::fs::create_dir_all(&dir);
    let path = dir.join("app.log");
    if path.metadata().map(|m| m.len() > 2_000_000).unwrap_or(false) {
        let _ = std::fs::rename(&path, dir.join("app.old.log"));
    }
    if let Ok(mut f) = std::fs::OpenOptions::new().create(true).append(true).open(path) {
        let _ = writeln!(f, "{} {line}", projects::now());
    }
}

impl App {
    fn settings(&self) -> Settings {
        self.settings.lock().unwrap().clone()
    }

    fn change(&self, f: impl FnOnce(&mut Settings)) -> Res<Settings> {
        let mut s = self.settings.lock().unwrap();
        let mut new = s.clone();
        f(&mut new);
        settings::save(&self.home, &new)?;
        *s = new.clone();
        Ok(new)
    }
}

/// Let the screens show pictures and videos from this folder.
fn allow(app: &AppHandle, dir: &Path) {
    if dir.as_os_str().is_empty() {
        return;
    }
    if let Err(e) = app.asset_protocol_scope().allow_directory(dir, true) {
        log(&format!("could not allow {}: {e}", dir.display()));
    }
}

/// The settings plus what the app found for every path left empty.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Found {
    version: &'static str,
    settings: Settings,
    home: String,
    suggested_projects: PathBuf,
    fonts: PathBuf,
    voices: Option<PathBuf>,
    models: PathBuf,
    engine: Option<PathBuf>,
    python: Option<PathBuf>,
    node: Option<PathBuf>,
    claude: Option<PathBuf>,
    checks: Vec<&'static str>,
    /// Optional engines that are installed.
    engines: Vec<String>,
    /// Whether Offline mode is on now, chosen or by itself.
    offline: bool,
}

fn found(home: &Path, s: Settings) -> Found {
    Found {
        version: env!("CARGO_PKG_VERSION"),
        home: home.to_string_lossy().into_owned(),
        suggested_projects: settings::suggested_projects(),
        fonts: s.fonts(),
        voices: s.voices().ok(),
        models: s.models(),
        engine: s.engine(),
        python: s.python(),
        node: s.node(),
        claude: s.claude(),
        checks: checks::ALL.to_vec(),
        engines: engines::installed(&s),
        offline: engines::offline(&s),
        settings: s,
    }
}

#[tauri::command(async)]
fn get_settings(st: State<App>) -> Found {
    found(&st.home, st.settings())
}

#[tauri::command(async)]
fn save_settings(st: State<App>, settings: Settings) -> Res<Found> {
    let s = st.change(|s| {
        // The window and the opened projects are the app's to remember, and the projects folder has its own command.
        *s = Settings { window: s.window.clone(), projects_dir: s.projects_dir.clone(), other_projects: s.other_projects.clone(), last_project: s.last_project.clone(), ..settings }
    })?;
    Ok(found(&st.home, s))
}

#[derive(Serialize)]
struct NewPlace {
    found: Found,
    moved: usize,
    /// Projects that could not be moved. They still open from where they are.
    left: Vec<String>,
}

/// Choose the one folder the app works in, and move what is in the old one when he asks for that.
#[tauri::command(async)]
fn set_projects_dir(app: AppHandle, st: State<App>, path: String, move_existing: bool) -> Res<NewPlace> {
    let new = PathBuf::from(&path);
    let old = st.settings().projects().ok();
    if !new.is_absolute() {
        return Err("Choose a folder for your projects.".into());
    }
    if st.queue.busy() {
        return Err("A task is still running. Wait for it, or cancel it, then change the folder.".into());
    }
    if projects::inside_project(&new) || new.components().any(|c| c.as_os_str() == settings::OWN) {
        return Err("That folder belongs to a project. Choose the folder that should hold all your projects.".into());
    }
    // Making the app's own folder also proves that it can write there.
    std::fs::create_dir_all(new.join(settings::OWN)).map_err(|e| format!("VEditor can not write in {path}: {e}"))?;
    let same = old.as_ref().is_some_and(|o| matches!((o.canonicalize(), new.canonicalize()), (Ok(a), Ok(b)) if a == b));
    let (moved, left) = match &old {
        Some(o) if move_existing && !same => projects::move_all(o, &new),
        _ => (vec![], vec![]),
    };
    let s = st.change(|s| {
        s.projects_dir = path.clone();
        s.other_projects.extend(left.clone());
        if let Some((_, to)) = moved.iter().find(|(from, _)| *from == s.last_project) {
            s.last_project = to.clone();
        }
    })?;
    allow(&app, &new);
    log(&format!("projects folder: {path}, {} moved, {} left", moved.len(), left.len()));
    Ok(NewPlace { found: found(&st.home, s), moved: moved.len(), left })
}

#[tauri::command(async)]
fn run_check(st: State<App>, id: String) -> Check {
    let s = st.settings();
    let mut c = checks::run(&id, &s);
    c.fit = engines::info(&id).map(|e| engines::fit(&e, &engines::pc(&s), c.ok));
    c
}

#[tauri::command(async)]
fn list_projects(st: State<App>) -> Vec<Entry> {
    let s = st.settings();
    // With no folder chosen yet this is an empty path, which holds nothing.
    projects::list(Path::new(&s.projects_dir), &s.other_projects)
}

#[tauri::command(async)]
fn create_project(st: State<App>, input: NewProject) -> Res<Entry> {
    let e = projects::create(&st.settings().projects()?, input)?;
    st.change(|s| s.last_project = e.path.clone())?;
    Ok(e)
}

#[tauri::command(async)]
fn open_project(app: AppHandle, st: State<App>, path: String) -> Res<Entry> {
    let dir = PathBuf::from(&path);
    let e = projects::read(&dir)?;
    allow(&app, &dir);
    st.change(|s| {
        if dir.parent() != Some(Path::new(&s.projects_dir)) && !s.other_projects.contains(&path) {
            s.other_projects.push(path.clone());
        }
        s.last_project = path;
    })?;
    Ok(e)
}

#[tauri::command(async)]
fn save_project(path: String, project: Project) -> Res<Entry> {
    projects::save(Path::new(&path), project)
}

#[tauri::command(async)]
fn recycle_project(st: State<App>, path: String) -> Res<()> {
    if st.queue.uses(&path) {
        return Err("A task is still working on this project. Cancel it first.".into());
    }
    projects::recycle(Path::new(&path))?;
    log(&format!("moved to the Recycle Bin: {path}"));
    st.change(|s| {
        s.other_projects.retain(|p| *p != path);
        if s.last_project == path {
            s.last_project.clear();
        }
    })?;
    Ok(())
}

/// A task of the Python pipeline, set up with the tools found on this PC.
fn pipeline(s: &Settings, kind: &str, title: &str, lane: Lane, project: Option<String>, args: &[&str]) -> Res<Spec> {
    let engine = s.engine().filter(|e| e.join("render.mjs").is_file()).ok_or("The engine folder was not found. Open System check.")?;
    let python = s.python().filter(|p| p.is_file()).ok_or("The Python environment was not found. Open System check.")?;
    let node = s.node().filter(|p| p.is_file()).ok_or("Node.js was not found. Open System check.")?;
    let mut env: Vec<(String, String)> = [("PYTHONUTF8", "1"), ("PYTHONUNBUFFERED", "1"), ("PYTHONDONTWRITEBYTECODE", "1"), ("PYTHONWARNINGS", "ignore")]
        .map(|(k, v)| (k.into(), v.into()))
        .into();
    env.push(("STUDIO_NODE".into(), node.to_string_lossy().into_owned()));
    // Claude is only ever reached through Claude Code, on his own login.
    env.push(("STUDIO_LLM".into(), "cli".into()));
    if let Some(claude) = s.claude() {
        env.push(("STUDIO_CLAUDE".into(), claude.to_string_lossy().into_owned()));
    }
    // Temporary render files are gigabytes on a long video, so they stay in the projects folder too.
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| format!("Could not create {}: {e}", temp.display()))?;
    for name in ["TEMP", "TMP"] {
        env.push((name.into(), temp.to_string_lossy().into_owned()));
    }
    env.push(("STUDIO_CACHE".into(), s.own()?.join("cache").to_string_lossy().into_owned()));
    env.push(("STUDIO_ENGINES".into(), engines::root(s).to_string_lossy().into_owned()));
    env.push(("STUDIO_LOOKS".into(), s.looks()?.to_string_lossy().into_owned()));
    env.push(("STUDIO_VOICES".into(), s.voices()?.to_string_lossy().into_owned()));
    if !s.models_dir.is_empty() {
        env.push(("HF_HOME".into(), s.models_dir.clone()));
    }
    // An installation he asked for may always go online. Everything else only when Offline mode is off.
    let offline = engines::offline(s) && kind != "fetch-model" && !kind.starts_with("engine-");
    for name in ["STUDIO_OFFLINE", "HF_HUB_OFFLINE"] {
        env.push((name.into(), if offline { "1" } else { "0" }.into()));
    }
    if !s.use_gpu {
        env.push(("CUDA_VISIBLE_DEVICES".into(), "-1".into()));
    }
    let args = ["-m", "studio"].iter().chain(args).map(|a| a.to_string()).collect();
    Ok(Spec { kind: kind.into(), title: title.into(), lane, project, program: python, args, cwd: engine, env })
}

#[tauri::command(async)]
fn make_test_video(st: State<App>) -> Res<Job> {
    let s = st.settings();
    let out = s.own()?.join("test");
    std::fs::create_dir_all(&out).map_err(|e| e.to_string())?;
    let (look, voice) = s.look_and_voice();
    let args = ["sample", "samples/test-10s.json", "--out", &out.to_string_lossy(), "--theme", &look, "--kokoro-voice", &voice];
    Ok(st.queue.add(pipeline(&s, "test-video", "10-second test video", Lane::Gpu, None, &args)?))
}

#[tauri::command(async)]
fn list_looks(st: State<App>) -> Res<Vec<serde_json::Value>> {
    Ok(library::looks(&st.settings().looks()?))
}

#[tauri::command(async)]
fn save_look(st: State<App>, look: serde_json::Value) -> Res<String> {
    library::save_look(&st.settings().looks()?, look)
}

#[tauri::command(async)]
fn recycle_look(st: State<App>, id: String) -> Res<()> {
    library::recycle(&st.settings().looks()?, &id)
}

#[tauri::command(async)]
fn add_font(st: State<App>, path: String) -> Res<String> {
    library::add_font(&st.settings().looks()?, Path::new(&path))
}

#[tauri::command(async)]
fn installed_fonts() -> Vec<String> {
    library::installed_fonts()
}

#[tauri::command(async)]
fn list_voices(app: AppHandle, st: State<App>) -> Res<Vec<serde_json::Value>> {
    let dir = st.settings().voices()?;
    allow(&app, &dir);
    Ok(library::voices(&dir))
}

#[tauri::command(async)]
fn rename_voice(st: State<App>, id: String, name: String) -> Res<()> {
    library::rename_voice(&st.settings().voices()?, &id, &name)
}

#[tauri::command(async)]
fn recycle_voice(st: State<App>, id: String) -> Res<()> {
    if st.queue.busy() {
        return Err("A task is running and may be using this voice. Try again when it is done.".into());
    }
    library::recycle(&st.settings().voices()?, &id)
}

/// What the microphone recorded, kept in the temp folder until the voice is made. The body is the sound itself.
#[tauri::command(async)]
fn keep_recording(st: State<App>, request: tauri::ipc::Request) -> Res<String> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else { return Err("The recording did not arrive.".into()) };
    let dir = st.settings().own()?.join("temp");
    std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let file = (0..).map(|i| dir.join(format!("phrase-{}-{i}.webm", projects::now()))).find(|f| !f.exists()).unwrap();
    std::fs::write(&file, bytes).map_err(|e| format!("Could not keep the recording: {e}"))?;
    Ok(file.to_string_lossy().into_owned())
}

#[derive(serde::Deserialize, Serialize)]
struct Part {
    file: String,
    /// What is said in it. Empty: it is written down first.
    #[serde(default)]
    text: String,
}

#[tauri::command(async)]
fn clone_voice(st: State<App>, name: String, parts: Vec<Part>) -> Res<Job> {
    let name = name.trim();
    if name.is_empty() {
        return Err("Give the voice a name.".into());
    }
    if parts.is_empty() || parts.iter().any(|p| !Path::new(&p.file).is_file()) {
        return Err("Record yourself or choose a recording first.".into());
    }
    let s = st.settings();
    let id = library::new_id(&s.voices()?, name);
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| e.to_string())?;
    let ask = temp.join(format!("{id}.json"));
    settings::write_atomic(&ask, &serde_json::json!({"id": id, "name": name, "parts": parts}).to_string())?;
    let spec = pipeline(&s, &format!("clone-{id}"), &format!("Clone a voice, {name}"), Lane::Gpu, None, &["clone", &ask.to_string_lossy()])?;
    Ok(st.queue.add(spec))
}

/// The 30-second project every phase is tested with.
#[tauri::command(async)]
fn make_sample_project(st: State<App>) -> Res<Job> {
    let s = st.settings();
    let (look, voice) = s.look_and_voice();
    // Built once with no project, so missing tools are reported before a folder is made.
    pipeline(&s, "sample", "", Lane::Gpu, None, &[])?;
    let new = NewProject { name: "Sample, why the kettle goes quiet".into(), mode: "script".into(), formats: vec!["16:9".into()], look: look.clone(), voice: voice.clone(), minutes: Some(0.5), ..Default::default() };
    let mut e = projects::create(&s.projects()?, new)?;
    e.project.stage = "export".into(); // it goes straight to a finished video
    e.project.extra.insert("test".into(), true.into()); // Clean up offers to remove it
    let e = projects::save(Path::new(&e.path), e.project)?;
    let args = ["sample", "samples/sample-30s.json", "--out", &e.path, "--theme", &look, "--kokoro-voice", &voice];
    Ok(st.queue.add(pipeline(&s, "sample", "30-second sample project", Lane::Gpu, Some(e.path.clone()), &args)?))
}

#[tauri::command(async)]
fn read_head(path: String) -> Res<serde_json::Value> {
    projects::head(Path::new(&path))
}

#[tauri::command(async)]
fn save_head(path: String, cut: serde_json::Value) -> Res<()> {
    projects::save_head(Path::new(&path), &cut)
}

/// One step of the Talking head page. `file` is only for adding a recording.
#[tauri::command(async)]
fn run_head(st: State<App>, path: String, step: String, file: Option<String>) -> Res<Job> {
    let (title, lane) = match step.as_str() {
        "add" => ("Add footage", Lane::Gpu),
        "prepare" => ("Make the preview", Lane::Gpu),
        "transcript" => ("Transcript", Lane::Gpu),
        "takes" => ("Find mistakes", Lane::Light),
        "render" => ("Cut the video", Lane::Gpu),
        _ => return Err("There is no such step.".into()),
    };
    let name = projects::read(Path::new(&path))?.project.name;
    // Two steps at once could change the same files.
    if st.queue.uses(&path) {
        return Err("This project already has a task running. Wait for it, or cancel it.".into());
    }
    let s = st.settings();
    let mut args = vec!["head", step.as_str(), path.as_str()];
    let file = file.unwrap_or_default();
    if step == "add" {
        if !Path::new(&file).is_absolute() {
            return Err("Choose a video file.".into());
        }
        args.push(&file);
    }
    Ok(st.queue.add(pipeline(&s, &format!("head-{step}"), &format!("{title}, {name}"), lane, Some(path.clone()), &args)?))
}

fn junk(st: &App) -> Vec<storage::Item> {
    storage::list(&st.settings(), &st.home, |p| st.queue.uses(p), st.queue.busy())
}

#[tauri::command(async)]
fn list_junk(st: State<App>) -> Vec<storage::Item> {
    junk(&st)
}

/// Moves what was ticked to the Recycle Bin, if it is still on the list.
#[tauri::command(async)]
fn clean_junk(st: State<App>, paths: Vec<String>) -> storage::Cleaned {
    let done = storage::clean(&junk(&st), &paths, |p| trash::delete(p).map_err(|e| e.to_string()));
    let _ = std::fs::create_dir_all(st.home.join("logs/tasks"));
    st.queue.clear(); // finished tasks point at files that may be gone now
    log(&format!("cleaned up {} items, {} bytes, {} failed", done.count, done.bytes, done.failed.len()));
    done
}

/// What each Fix button does. Returns a job when there is something to wait for.
#[tauri::command(async)]
fn fix(st: State<App>, id: String) -> Res<Option<Job>> {
    let s = st.settings();
    let open = |url: &str| tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string());
    match id.as_str() {
        "gpu" => open("https://www.nvidia.com/en-us/drivers/")?,
        "ffmpeg" => open("https://www.gyan.dev/ffmpeg/builds/")?,
        "node" => open("https://nodejs.org/en/download")?,
        "claude" => match s.claude() {
            None => open("https://code.claude.com/docs/en/setup")?,
            // In its own window, because signing in asks questions only he can answer.
            Some(exe) => {
                use std::os::windows::process::CommandExt;
                let mut c = Command::new(exe);
                c.args(["auth", "login"]).creation_flags(0x10); // CREATE_NEW_CONSOLE
                c.spawn().map_err(|e| format!("Could not open the sign-in: {e}"))?;
            }
        },
        "remotion" => {
            let engine = s.engine().ok_or("Choose the engine folder in Settings.")?;
            let node = s.node().ok_or("Node.js was not found.")?;
            let npm = node.parent().map(|d| d.join("node_modules/npm/bin/npm-cli.js")).filter(|p| p.is_file()).ok_or("npm was not found next to Node.js.")?;
            let args = vec![npm.to_string_lossy().into_owned(), "ci".into(), "--no-audit".into(), "--no-fund".into()];
            let spec = Spec { kind: "install-remotion".into(), title: "Install Remotion".into(), lane: Lane::Light, project: None, program: node, args, cwd: engine, env: vec![] };
            return Ok(Some(st.queue.add(spec)));
        }
        "whisper" | "kokoro" | "qwen3" => {
            can_run(&s, &id)?;
            return Ok(Some(st.queue.add(pipeline(&s, "fetch-model", &format!("Install {id}"), Lane::Light, None, &["fetch-model", &id])?)));
        }
        _ => return Err("Change this one in Settings.".into()),
    }
    Ok(None)
}

fn can_run(s: &Settings, id: &str) -> Res<engines::Info> {
    let e = engines::info(id).ok_or("There is no engine with that name.")?;
    let f = engines::fit(&e, &engines::pc(s), false);
    if f.level == "no" { Err(format!("{} can not run on this PC. {}. {}", e.name, f.title, f.why)) } else { Ok(e) }
}

/// Every speech and voice engine, and whether it works on this PC.
#[tauri::command(async)]
fn list_engines(st: State<App>, only: Option<Vec<String>>) -> engines::Report {
    let s = st.settings();
    let jobs = st.queue.list();
    engines::tidy(&s, |id| jobs.iter().any(|j| j.finished.is_none() && j.kind == format!("engine-{id}")));
    engines::report(&s, &only.unwrap_or_default())
}

/// Only his click on Install gets here.
#[tauri::command(async)]
fn install_engine(st: State<App>, id: String) -> Res<Job> {
    let s = st.settings();
    let e = can_run(&s, &id)?;
    if !e.optional {
        return Err("That engine is not an optional one.".into());
    }
    let kind = format!("engine-{id}");
    if st.queue.list().iter().any(|j| j.kind == kind && j.finished.is_none()) {
        return Err(format!("{} is already being installed.", e.name));
    }
    Ok(st.queue.add(pipeline(&s, &kind, &format!("Install {}", e.name), Lane::Light, None, &["engine-install", &id, &e.size_gb.to_string()])?))
}

#[tauri::command(async)]
fn remove_engine(st: State<App>, id: String) -> Res<()> {
    if st.queue.busy() {
        return Err("A task is running and may be using it. Try again when it is done.".into());
    }
    engines::remove(&st.settings(), &id)
}

#[tauri::command]
fn list_jobs(st: State<App>) -> Vec<Job> {
    st.queue.list()
}

#[tauri::command(async)]
fn cancel_job(st: State<App>, id: u64) {
    st.queue.cancel(id);
}

#[tauri::command]
fn clear_jobs(st: State<App>) -> Vec<Job> {
    st.queue.clear();
    st.queue.list()
}

#[tauri::command(async)]
fn job_log(st: State<App>, id: u64) -> Res<String> {
    let j = st.queue.get(id).ok_or("That task is no longer listed.")?;
    Ok(std::fs::read(&j.log).map(|b| String::from_utf8_lossy(&b).into_owned()).unwrap_or_else(|_| "Nothing written yet.".into()))
}

/// Show a folder in Explorer, or a file selected inside its folder.
#[tauri::command(async)]
fn reveal(path: String) -> Res<()> {
    let p = Path::new(&path);
    if p.is_dir() {
        // Handed to Explorer as a folder, never "opened", so a path can not start a program.
        Command::new("explorer.exe").arg(p).spawn().map(|_| ()).map_err(|e| e.to_string())
    } else if p.exists() {
        tauri_plugin_opener::reveal_item_in_dir(p).map_err(|e| e.to_string())
    } else {
        Err(format!("{path} is not there any more."))
    }
}

#[tauri::command(async)]
fn diagnostics(st: State<App>) -> String {
    let s = st.settings();
    let f = found(&st.home, s.clone());
    let mut out = format!(
        "VEditor {}\n\nengine: {:?}\npython: {:?}\nnode: {:?}\nclaude: {:?}\ngpu on: {}\n\nSystem check\n",
        env!("CARGO_PKG_VERSION"), f.engine, f.python, f.node, f.claude, s.use_gpu
    );
    let rows: Vec<Check> = std::thread::scope(|sc| {
        let s = &s;
        let all: Vec<_> = checks::ALL.iter().map(|id| sc.spawn(move || checks::run(id, s))).collect();
        all.into_iter().filter_map(|t| t.join().ok()).collect()
    });
    for c in rows {
        out += &format!("  {} {}: {}\n", if c.ok { "OK " } else { "FIX" }, c.id, c.detail);
    }
    out += "\nTasks\n";
    for j in st.queue.list() {
        out += &format!("  {:?} {} {}\n", j.status, j.title, j.error.unwrap_or_default());
    }
    let text = std::fs::read_to_string(st.home.join("logs/app.log")).unwrap_or_default();
    let lines: Vec<&str> = text.lines().collect();
    out + "\nApp log, last lines\n" + &lines[lines.len().saturating_sub(40)..].join("\n")
}

fn remember_window(app: &AppHandle) {
    let (Some(w), st) = (app.get_webview_window("main"), app.state::<App>()) else { return };
    if w.is_minimized().unwrap_or(true) || !w.is_visible().unwrap_or(false) {
        return;
    }
    let maximized = w.is_maximized().unwrap_or(false);
    let (Ok(p), Ok(size)) = (w.outer_position(), w.inner_size()) else { return };
    let saved = st.change(|s| {
        s.window = if maximized {
            WindowBox { maximized, ..s.window.clone() } // keep the size to go back to
        } else {
            WindowBox { x: p.x, y: p.y, width: size.width, height: size.height, maximized }
        }
    });
    if let Err(e) = saved {
        log(&e);
    }
}

fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.show();
        let _ = w.unminimize();
        let _ = w.set_focus();
    }
    tray(app);
}

/// The tray icon is there while something runs, or while the window is tucked away.
fn tray(app: &AppHandle) {
    let (Some(t), Some(st)) = (app.tray_by_id("main"), app.try_state::<App>()) else { return };
    let hidden = app.get_webview_window("main").map(|w| !w.is_visible().unwrap_or(true)).unwrap_or(false);
    let jobs = st.queue.list();
    let running = jobs.iter().find(|j| j.status == Status::Running);
    let _ = t.set_visible(running.is_some() || hidden);
    let tip = running.map(|j| format!("{}: {:.0}%", j.title, j.progress * 100.0)).unwrap_or("VEditor".into());
    let _ = t.set_tooltip(Some(tip));
}

/// The screens ask first when something is still running; this is the answer "stop it and quit".
#[tauri::command]
fn quit(app: AppHandle) {
    remember_window(&app);
    app.state::<App>().queue.cancel_all();
    app.exit(0);
}

fn build_window(app: &tauri::App) -> tauri::Result<()> {
    let b = app.state::<App>().settings().window;
    let w = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        .title("VEditor")
        .inner_size(1280.0, 820.0)
        .min_inner_size(1000.0, 640.0)
        .decorations(false) // the screens draw the title bar
        .data_directory(app.state::<App>().home.join("webview"))
        .background_color(tauri::window::Color(5, 5, 5, 255))
        .center()
        .visible(false)
        .build()?;
    // Put it back where it was, unless that screen is no longer connected.
    let on_screen = w.available_monitors()?.iter().any(|m| {
        let (p, s) = (m.position(), m.size());
        let (right, bottom) = (p.x + s.width as i32, p.y + s.height as i32);
        (p.x - 100..right - 100).contains(&b.x) && (p.y - 10..bottom - 60).contains(&b.y)
    });
    if b.width > 0 && on_screen {
        w.set_position(PhysicalPosition::new(b.x, b.y))?;
        w.set_size(PhysicalSize::new(b.width, b.height))?;
    }
    if b.maximized {
        w.maximize()?;
    }
    w.show()
}

fn main() {
    let home = settings::home();
    std::panic::set_hook(Box::new(|p| log(&format!("crash: {p}"))));
    let first = settings::load(&home);

    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| show(app)))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| {
            let handle = app.handle().clone();
            let queue = Queue::new(home.join("logs/tasks"), move |job| {
                let _ = handle.emit("job", job);
                let h = handle.clone();
                let _ = handle.run_on_main_thread(move || tray(&h));
            });
            allow(app.handle(), Path::new(&first.projects_dir));
            // A render that was stopped halfway leaves its temporary files. Nothing is running yet, so they can go.
            if let Ok(own) = first.own() {
                std::thread::spawn(move || std::fs::remove_dir_all(own.join("temp")));
            }
            for p in &first.other_projects {
                allow(app.handle(), Path::new(p));
            }
            app.manage(App { home, settings: Mutex::new(first), queue });

            let open = MenuItem::with_id(app, "open", "Open VEditor", true, None::<&str>)?;
            let quit = MenuItem::with_id(app, "quit", "Quit", true, None::<&str>)?;
            TrayIconBuilder::with_id("main")
                .icon(tauri::include_image!("icons/tray.png"))
                .menu(&Menu::with_items(app, &[&open, &quit])?)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, e| match e.id().as_ref() {
                    "open" => show(app),
                    _ if app.state::<App>().queue.busy() => {
                        show(app);
                        let _ = app.emit("ask-quit", ());
                    }
                    _ => app.exit(0),
                })
                .on_tray_icon_event(|t, e| {
                    if let TrayIconEvent::Click { button: MouseButton::Left, .. } = e {
                        show(t.app_handle());
                    }
                })
                .build(app)?
                .set_visible(false)?;
            build_window(app)?;
            log("started");
            Ok(())
        })
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                let app = w.app_handle();
                remember_window(app);
                if app.state::<App>().queue.busy() {
                    // Work goes on in the tray.
                    api.prevent_close();
                    let _ = w.hide();
                    tray(app);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_settings, save_settings, set_projects_dir, run_check, list_projects, create_project, open_project, save_project, recycle_project,
            make_test_video, make_sample_project, list_looks, save_look, recycle_look, add_font, installed_fonts, list_voices, rename_voice, recycle_voice, keep_recording, clone_voice, list_engines, install_engine, remove_engine, list_junk, clean_junk, read_head, save_head, run_head, fix, list_jobs, cancel_job, clear_jobs, job_log, reveal, diagnostics, quit
        ])
        .run(tauri::generate_context!())
        .expect("VEditor could not start");
}
