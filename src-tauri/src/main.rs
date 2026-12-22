#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod checks;
mod collect;
mod engines;
mod jobs;
mod library;
mod projects;
mod settings;
mod storage;
mod story;
mod tools;
mod words;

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
use serde_json::Value;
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
    codex: Option<PathBuf>,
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
        codex: s.codex(),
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
fn save_settings(app: AppHandle, st: State<App>, settings: Settings) -> Res<Found> {
    allow(&app, Path::new(&settings.output_dir));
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
    let s = st.settings();
    let mut e = projects::create(&s.projects()?, input)?;
    if !s.default_palette.is_empty() || s.default_subtitles.is_some() || s.default_sfx != "track" {
        e.project.extra.insert("sfx".into(), s.default_sfx.clone().into());
        e.project.extra.insert("palette".into(), s.default_palette.clone().into());
        if let Some(look) = s.default_subtitles {
            e.project.extra.insert("subtitles".into(), look);
        }
        e = projects::save(Path::new(&e.path), e.project)?;
    }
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
    env.push(("PATH".into(), settings::path().to_string_lossy().into_owned()));
    env.push(("STUDIO_NODE".into(), node.to_string_lossy().into_owned()));
    // An AI is only ever reached through its own program, on his own login.
    env.push(("STUDIO_LLM".into(), "cli".into()));
    let of_project = project.as_deref().and_then(|p| projects::read(Path::new(p)).ok()).and_then(|e| e.project.extra.get("ai").and_then(|v| v.as_str()).map(String::from)).filter(|a| !a.is_empty());
    env.push(("STUDIO_AI".into(), of_project.unwrap_or_else(|| s.ai.clone())));
    env.push(("STUDIO_AI_FALLBACK".into(), if s.ai_fallback { "1" } else { "0" }.into()));
    for (name, exe) in [("STUDIO_CLAUDE", s.claude()), ("STUDIO_CODEX", s.codex())] {
        if let Some(exe) = exe {
            env.push((name.into(), exe.to_string_lossy().into_owned()));
        }
    }
    env.push(("STUDIO_TRANSCRIPTS".into(), s.transcripts()?.to_string_lossy().into_owned()));
    // Temporary render files are gigabytes on a long video, so they stay in the projects folder too.
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| format!("Could not create {}: {e}", temp.display()))?;
    for name in ["TEMP", "TMP"] {
        env.push((name.into(), temp.to_string_lossy().into_owned()));
    }
    env.push(("STUDIO_CACHE".into(), s.own()?.join("cache").to_string_lossy().into_owned()));
    env.push(("STUDIO_ENGINES".into(), engines::root(s).to_string_lossy().into_owned()));
    env.push(("STUDIO_LOOKS".into(), s.looks()?.to_string_lossy().into_owned()));
    // His media library is asked first for pictures and clips. Picked files are copied into the project unless he chose otherwise.
    // The renderer also only accepts a file from outside the project when this app-owned index knows it.
    env.push(("STUDIO_LIBRARY".into(), s.media_index()?.to_string_lossy().into_owned()));
    env.push(("STUDIO_COPY_PICKED".into(), if s.copy_picked { "1" } else { "0" }.into()));
    env.push(("STUDIO_OUTPUT".into(), s.output_dir.clone()));
    env.push(("STUDIO_REFERENCES".into(), s.reference_dirs.join("\n")));
    env.push(("STUDIO_MAKE_AT_ONCE".into(), s.make_at_once.clamp(1, 4).to_string()));
    env.push(("STUDIO_CHECK".into(), if s.check_animations { "1" } else { "0" }.into()));
    env.push(("STUDIO_CHECK_ROUNDS".into(), s.check_rounds.clamp(1, 5).to_string()));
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

/// Title styles live beside his looks, in `titles/`.
fn title_root(st: &State<App>) -> Res<std::path::PathBuf> {
    let looks = st.settings().looks()?;
    Ok(looks.parent().map(|p| p.join("titles")).unwrap_or_else(|| looks.join("titles")))
}

#[tauri::command(async)]
fn list_title_styles(st: State<App>) -> Res<Vec<serde_json::Value>> {
    Ok(library::title_styles(&title_root(&st)?))
}

#[tauri::command(async)]
fn save_title_style(st: State<App>, style: serde_json::Value) -> Res<String> {
    library::save_title_style(&title_root(&st)?, style)
}

#[tauri::command(async)]
fn look_versions(st: State<App>, id: String) -> Res<Vec<Value>> {
    library::look_versions(&st.settings().looks()?, &id)
}

/// Claude makes or changes a look from a description. The answer is only a proposal: nothing is saved here.
#[tauri::command(async)]
fn ask_look(st: State<App>, look: Value, bases: Value, text: String) -> Res<Job> {
    if text.trim().is_empty() {
        return Err("Say what you would like first.".into());
    }
    let s = st.settings();
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| e.to_string())?;
    let ask = temp.join(format!("look-{}.json", projects::now()));
    settings::write_atomic(&ask, &serde_json::json!({"look": look, "bases": bases, "ask": text.trim()}).to_string())?;
    Ok(st.queue.add(pipeline(&s, "look-ask", "Change a style", Lane::Light, None, &["look-ask", &ask.to_string_lossy()])?))
}

/// What Claude proposed in that task.
#[tauri::command(async)]
fn look_answer(st: State<App>, id: u64) -> Res<Value> {
    let file = st.queue.get(id).filter(|j| j.kind == "look-ask").and_then(|j| j.result).ok_or("There is no answer yet.")?;
    serde_json::from_str(&std::fs::read_to_string(file).map_err(|e| e.to_string())?).map_err(|e| e.to_string())
}

/// "Make a new animation": the AI designs one from his description, a script line or a reference picture, and keeps it in My animations.
/// With `id` it makes that one again with his note. `delete` moves one out to a folder beside them, so it can come back.
#[tauri::command(async)]
fn make_animation(st: State<App>, ask: Value) -> Res<Job> {
    let deleting = ask["delete"].is_string();
    if !deleting && ask["about"].as_str().map_or(true, |a| a.trim().is_empty()) && ask["id"].as_str().is_none() {
        return Err("Say what the animation should show first.".into());
    }
    let s = st.settings();
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| e.to_string())?;
    let file = temp.join(format!("made-{}.json", projects::now()));
    settings::write_atomic(&file, &ask.to_string())?;
    let title = if deleting { "Remove an animation" } else if ask["check"].as_bool() == Some(true) { "Check an animation" } else if ask["id"].is_string() { "Make an animation again" } else { "Make a new animation" };
    Ok(st.queue.add(pipeline(&s, "made", title, if deleting { Lane::Light } else { Lane::Gpu }, None, &["made", &file.to_string_lossy()])?))
}

/// Every animation in My animations, newest first, with the paths of its preview and frames.
#[tauri::command(async)]
fn list_animations(app: AppHandle, st: State<App>) -> Res<Vec<Value>> {
    let root = st.settings().own()?.join("animations");
    allow(&app, &root);
    let mut out: Vec<Value> = std::fs::read_dir(&root).into_iter().flatten().flatten().filter(|e| e.path().join("meta.json").is_file()).filter_map(|e| {
        let dir = e.path();
        let mut m: Value = serde_json::from_str(&std::fs::read_to_string(dir.join("meta.json")).ok()?).ok()?;
        for (k, f) in [("preview", "preview.mp4"), ("still", "middle.jpg")] {
            let p = dir.join(f);
            m[k] = if p.is_file() { p.to_string_lossy().into_owned().into() } else { Value::Null };
        }
        m["folder"] = dir.to_string_lossy().into_owned().into();
        Some(m)
    }).collect();
    out.sort_by_key(|m| std::cmp::Reverse(m["made"].as_u64()));
    Ok(out)
}

/// The file name of the Urdu font VEditor will use, or nothing when this PC has none.
#[tauri::command(async)]
fn urdu_font(st: State<App>) -> Res<Option<String>> {
    let s = st.settings();
    Ok(library::urdu_font(&s.looks()?, &s.fonts()).map(|p| p.file_name().unwrap().to_string_lossy().into_owned()))
}

#[tauri::command(async)]
fn set_urdu_font(st: State<App>, path: String) -> Res<()> {
    library::set_urdu_font(&st.settings().looks()?, Path::new(&path))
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
fn update_voice(st: State<App>, id: String, name: String, notes: String) -> Res<()> {
    library::update_voice(&st.settings().voices()?, &id, &name, &notes)
}

#[tauri::command(async)]
fn copy_voice(st: State<App>, id: String) -> Res<String> {
    library::copy_voice(&st.settings().voices()?, &id)
}

/// Say a sentence of his in a saved voice. It becomes the voice's sample.
#[tauri::command(async)]
fn say_line(st: State<App>, id: String, line: String) -> Res<Job> {
    let (id, line) = (library::safe_id(&id)?, line.trim());
    if line.is_empty() || line.chars().count() > 400 {
        return Err("Type a sentence of up to 400 letters.".into());
    }
    // "--" keeps a line that starts with a dash from being read as an option.
    Ok(st.queue.add(pipeline(&st.settings(), &format!("say-{id}"), "Say a test sentence", Lane::Gpu, None, &["voice-say", "--", id, line])?))
}

/// One file with a voice in it, to keep or to take to another PC.
#[tauri::command(async)]
fn export_voice(st: State<App>, id: String, to: String) -> Res<Job> {
    Ok(st.queue.add(pipeline(&st.settings(), "voice-export", "Save a voice as a file", Lane::Light, None, &["voice-export", library::safe_id(&id)?, &to])?))
}

#[tauri::command(async)]
fn import_voice(st: State<App>, file: String) -> Res<Job> {
    Ok(st.queue.add(pipeline(&st.settings(), "voice-import", "Add a voice from a file", Lane::Light, None, &["voice-import", &file])?))
}

#[tauri::command(async)]
fn recycle_voice(st: State<App>, id: String) -> Res<()> {
    if st.queue.busy() {
        return Err("A task is running and may be using this voice. Try again when it is done.".into());
    }
    library::recycle(&st.settings().voices()?, &id)
}

#[derive(Serialize)]
struct Heard {
    file: Option<String>,
    job: Option<Job>,
}

/// Two lines in a voice and a way of speaking. Made once, then kept with the other samples until the voice or the way changes.
#[tauri::command(async)]
fn hear_way(st: State<App>, voice: String, way: Value, urdu: bool) -> Res<Heard> {
    use std::hash::{Hash, Hasher};
    if voice.is_empty() || voice.len() > 60 || !voice.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') {
        return Err("Choose a voice first.".into());
    }
    let s = st.settings();
    let id = way["id"].as_str().map(library::safe_id).transpose()?.unwrap_or("plain");
    let dir = s.voices()?.join(&voice);
    let changed = |f: PathBuf| f.metadata().and_then(|m| m.modified()).ok();
    let mut h = std::collections::hash_map::DefaultHasher::new();
    (["speed", "pitch", "gap", "lively"].map(|k| way[k].to_string()), urdu).hash(&mut h);
    for f in ["ref.wav".to_string(), "ref-ur.wav".into(), format!("ways/{id}.wav"), format!("ways/{id}-ur.wav")] {
        changed(dir.join(f)).hash(&mut h);
    }
    let out = s.own()?.join("voices").join("ways").join(format!("{voice}-{id}-{:016x}.wav", h.finish()));
    if out.is_file() {
        return Ok(Heard { file: Some(out.to_string_lossy().into_owned()), job: None });
    }
    let (way_text, out) = (way.to_string(), out.to_string_lossy().into_owned());
    let mut args = vec!["voice-hear", &voice, &way_text, &out];
    if urdu {
        args.push("--urdu");
    }
    let spec = pipeline(&s, &format!("hear-{voice}-{id}"), &format!("Hear a voice, {}", way["label"].as_str().unwrap_or("as it is")), Lane::Gpu, None, &args)?;
    Ok(Heard { file: None, job: Some(st.queue.add(spec)) })
}

/// Keeps a recording of him speaking in one way, for his cloned voice to copy.
#[tauri::command(async)]
fn record_way(st: State<App>, voice: String, way: String, label: String, part: Part) -> Res<Job> {
    let (voice, way) = (library::safe_id(&voice)?, library::safe_id(&way)?);
    if !Path::new(&part.file).is_file() {
        return Err("Record yourself or choose a recording first.".into());
    }
    let s = st.settings();
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| e.to_string())?;
    let ask = temp.join(format!("way-{voice}-{way}.json"));
    settings::write_atomic(&ask, &serde_json::json!({"voice": voice, "way": way, "file": part.file, "text": part.text, "language": part.language}).to_string())?;
    Ok(st.queue.add(pipeline(&s, &format!("way-{voice}-{way}"), &format!("Keep a way of speaking, {label}"), Lane::Gpu, None, &["voice-way", &ask.to_string_lossy()])?))
}

#[tauri::command(async)]
fn forget_way(st: State<App>, voice: String, way: String) -> Res<()> {
    library::forget_way(&st.settings().voices()?, &voice, &way, |f| trash::delete(f).map_err(|e| e.to_string()))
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
    /// "Urdu" when it is not English.
    #[serde(default)]
    language: String,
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

/// A task that changes the research, script or storyboard files. Looking for pictures only writes its own list.
fn rewriting(st: &App, path: &str) -> bool {
    st.queue.list().iter().any(|j| j.project.as_deref() == Some(path) && j.finished.is_none() && j.kind != "story-suggest")
}

#[tauri::command(async)]
fn read_story(path: String) -> Res<Value> {
    story::read(Path::new(&path))
}

#[tauri::command(async)]
fn save_story(st: State<App>, path: String, name: String, data: Value) -> Res<()> {
    if rewriting(&st, &path) {
        return Err("A task is changing this right now. Wait for it, or cancel it.".into());
    }
    story::save(Path::new(&path), &name, &data)
}

/// One step of the Research, Script and Storyboard pages. `ask` holds what he typed for it.
#[tauri::command(async)]
fn run_story(st: State<App>, path: String, step: String, cut: String, ask: Value) -> Res<Job> {
    let title = match step.as_str() {
        "take" => "Read your script",
        "research" => "Research",
        "dig" => "Dig deeper",
        "script" => "Write the script",
        "section" => "Rewrite a section",
        "check" => "Check the facts",
        "board" => "Make the storyboard",
        "redo" => "Change scenes",
        "change" => "Make your change",
        "analyze" => "Analyze everything",
        "approve" => "Approve the plan",
        "make" => "Make it from the plan",
        "newanim" => "Make a new animation",
        "pictures" => "Draw the pictures",
        "suggest" => "Look for pictures and videos",
        "match" => "Put your pictures in their places",
        "page" => "Take a picture of the page",
        "film" => "Make the moving tracks",
        "voice" => "Change the voice",
        "sounds" => "Change the music and sounds",
        "revise" => "Change what you noted",
        "look" => "Look the video over",
        "flash" => "Check for flashing",
        "export" => "Export",
        "social" => "Write the social posts",
        _ => return Err("There is no such step.".into()),
    };
    if !["main", "vertical", "both"].contains(&cut.as_str()) {
        return Err("There is no such version.".into());
    }
    let project = projects::read(Path::new(&path))?.project;
    let only_now = ask["ai"].as_str().filter(|a| ["claude", "codex"].contains(a)).map(String::from);
    if st.queue.uses(&path) {
        return Err("This project already has a task running. Wait for it, or cancel it.".into());
    }
    let recordings = matches!(step.as_str(), "research" | "check") && project.extra.get("sources").is_some_and(story::has_recordings)
        // Speaking, cutting the recording and drawing every frame.
        || ["film", "voice", "flash", "export"].contains(&step.as_str())
        || step == "take" && ask["media"].as_str().is_some_and(|m| !m.is_empty());
    let mut spec = pipeline(&st.settings(), &format!("story-{step}"), &format!("{title}, {}", project.name), if recordings { Lane::Gpu } else { Lane::Light }, Some(path.clone()), &["story", &step, &path, &cut])?;
    if let Some(ai) = only_now {
        // The last one counts: this step only, not the project.
        spec.env.push(("STUDIO_AI".into(), ai));
    }
    story::ask(Path::new(&path), &ask)?;
    Ok(st.queue.add(spec))
}

#[tauri::command(async)]
fn restore_film(st: State<App>, path: String, cut: String, version: u64) -> Res<()> {
    if rewriting(&st, &path) {
        return Err("A task is changing this right now. Wait for it, or cancel it.".into());
    }
    story::restore(Path::new(&path), &cut, version)
}

/// Copy pictures and videos into the project. With `take_away` the originals go to the Recycle Bin afterwards.
#[tauri::command(async)]
fn add_media(path: String, files: Vec<String>, take_away: bool, link: String, licence: String, scene: String) -> Res<story::Added> {
    story::add(Path::new(&path), &files, take_away, &link, &licence, &scene, |f| trash::delete(f).map_err(|e| e.to_string()))
}

#[tauri::command(async)]
fn media_folder(app: AppHandle, st: State<App>) -> Vec<story::Found> {
    let dir = PathBuf::from(st.settings().media_dir);
    allow(&app, &dir);
    story::in_folder(&dir, story::kind, 200)
}

/// Index his media library: new and changed files only. A quiet task; the library itself is only read.
#[tauri::command(async)]
fn index_library(st: State<App>) -> Res<Job> {
    let s = st.settings();
    let roots = s.library_roots();
    if roots.is_empty() {
        return Err("Choose a media folder first.".into());
    }
    let data = s.media_index()?;
    std::fs::create_dir_all(&data).map_err(|e| e.to_string())?;
    let data = data.to_string_lossy().into_owned();
    let args: Vec<&str> = ["library", data.as_str()].into_iter().chain(roots.iter().map(String::as_str)).collect();
    Ok(st.queue.add(pipeline(&s, "library-index", "Get to know your media library", Lane::Light, None, &args)?))
}

/// What the index knows of his media library, for the search box in a scene.
#[tauri::command(async)]
fn read_library(app: AppHandle, st: State<App>) -> Res<Value> {
    let s = st.settings();
    let data = s.media_index()?;
    allow(&app, &data.join("thumbs"));
    for r in s.library_roots() {
        allow(&app, Path::new(&r));
    }
    Ok(collect::library(&data))
}

/// Use a library file where it is, without a copy. Only a file the library index knows.
#[tauri::command(async)]
fn use_in_place(st: State<App>, path: String, file: String, scene: String, reason: String) -> Res<Value> {
    let index = st.settings().media_index()?;
    if !collect::indexed(&index, Path::new(&file)) {
        return Err("Only files of your media library can be used where they are.".into());
    }
    story::link_in_place(Path::new(&path), &file, &scene, &reason)
}

/// Copy every picture and clip of the project into its images folder, named by what each shows. Nothing is moved.
#[tauri::command(async)]
fn collect_media(st: State<App>, path: String) -> Res<collect::Collected> {
    let index = st.settings().media_index().ok().map(|d| d.join("index.json"));
    collect::collect(Path::new(&path), index.as_deref())
}

/// The music or the sound effects in the folder he chose for them.
#[tauri::command(async)]
fn sound_folder(app: AppHandle, st: State<App>, what: String) -> Vec<story::Found> {
    let s = st.settings();
    let dir = PathBuf::from(if what == "music" { s.music_dir } else { s.sounds_dir });
    allow(&app, &dir);
    story::in_folder(&dir, story::sound, 1000)
}

/// Only web pages: a path or another kind of address could start a program.
#[tauri::command(async)]
fn open_link(url: String) -> Res<()> {
    let low = url.to_lowercase();
    if !(low.starts_with("https://") || low.starts_with("http://")) || url.contains(|c: char| c.is_control() || c.is_whitespace() || c == '"') {
        return Err("That is not a web address.".into());
    }
    tauri_plugin_opener::open_url(url, None::<&str>).map_err(|e| e.to_string())
}

fn junk(st: &App) -> Vec<storage::Item> {
    storage::list(&st.settings(), &st.home, st.settings().engine().as_deref(), |p| st.queue.uses(p), st.queue.busy())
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

#[tauri::command(async)]
fn list_providers(st: State<App>) -> Vec<checks::Provider> {
    checks::providers(&st.settings())
}

/// Opens the maker's own sign-in or installer in a window of its own. The app sees nothing of what happens in it.
#[tauri::command(async)]
fn connect_provider(st: State<App>, id: String, install: bool) -> Res<()> {
    use std::os::windows::process::CommandExt;
    let s = st.settings();
    let (exe, login, from): (_, &[&str], _) = match id.as_str() {
        "claude" => (s.claude(), &["auth", "login"], "https://claude.ai/install.ps1"),
        "codex" => (s.codex(), &["login"], "https://chatgpt.com/codex/install.ps1"),
        _ => return Err("There is no such provider.".into()),
    };
    let mut c = if install {
        let mut c = Command::new("powershell.exe");
        c.args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-NoExit", "-Command", &format!("irm {from} | iex; Write-Host; Write-Host 'You can close this window and go back to VEditor.'")]);
        c
    } else {
        let mut c = Command::new(exe.ok_or("Install it first.")?);
        c.args(login);
        c
    };
    c.creation_flags(0x10); // CREATE_NEW_CONSOLE: it asks questions only he can answer
    c.spawn().map_err(|e| format!("Could not open it: {e}"))?;
    Ok(())
}

/// The transcripts of the Transcribe page, newest first.
#[tauri::command(async)]
fn list_transcripts(st: State<App>) -> Res<Vec<Value>> {
    Ok(words::list(&st.settings().transcripts()?))
}

#[tauri::command(async)]
fn transcribe_file(app: AppHandle, st: State<App>, media: String, language: String, names: String) -> Res<Job> {
    let s = st.settings();
    let from = PathBuf::from(&media);
    if !from.is_absolute() || !from.is_file() {
        return Err("Choose a video or sound file.".into());
    }
    if !["", "en", "ur"].contains(&language.as_str()) {
        return Err("There is no such language.".into());
    }
    allow(&app, from.parent().unwrap());
    let name = from.file_stem().unwrap_or_default().to_string_lossy().into_owned();
    let root = s.transcripts()?;
    let folder = root.join(library::new_id(&root, &name));
    let temp = s.own()?.join("temp");
    std::fs::create_dir_all(&temp).map_err(|e| e.to_string())?;
    let ask = temp.join(format!("words-{}.json", projects::now()));
    settings::write_atomic(&ask, &serde_json::json!({"folder": folder, "name": name, "media": media, "language": language, "names": names.trim()}).to_string())?;
    Ok(st.queue.add(pipeline(&s, "transcribe", &format!("Transcribe {name}"), Lane::Gpu, None, &["words", &ask.to_string_lossy()])?))
}

/// Saves his corrections, then writes the subtitle and text files again.
#[tauri::command(async)]
fn save_transcript(st: State<App>, id: String, name: String, words: Value) -> Res<Job> {
    let s = st.settings();
    let folder = words::save(&s.transcripts()?, &id, &name, words)?;
    Ok(st.queue.add(pipeline(&s, "transcript-files", &format!("Save {}", name.trim()), Lane::Light, None, &["words-files", &folder.to_string_lossy()])?))
}

#[tauri::command(async)]
fn recycle_transcript(st: State<App>, id: String) -> Res<()> {
    library::recycle(&st.settings().transcripts()?, &id)
}

/// Install, Update and Repair on System check. Returns a job when there is something to wait for.
#[tauri::command(async)]
fn set_up(st: State<App>, id: String, how: String) -> Res<Option<Job>> {
    let s = st.settings();
    let unfinished: Vec<String> = st.queue.list().into_iter().filter(|j| j.finished.is_none()).map(|j| j.kind).collect();
    let twice = |kind: &str| if unfinished.iter().any(|k| k == kind) { Err("That one is already on its way.".to_string()) } else { Ok(()) };
    match id.as_str() {
        "gpu" => {
            tauri_plugin_opener::open_url("https://www.nvidia.com/en-us/drivers/", None::<&str>).map_err(|e| e.to_string())?;
            return Ok(None);
        }
        "claude" | "codex" if how != "update" => {
            connect_provider(st, id, true)?;
            return Ok(None);
        }
        "whisper" | "kokoro" | "qwen3" => {
            let e = can_run(&s, &id)?;
            if st.queue.list().iter().any(|j| j.finished.is_none() && j.kind == "fetch-model" && j.title.ends_with(&e.name)) {
                return Err("That one is already on its way.".into());
            }
            return Ok(Some(st.queue.add(pipeline(&s, "fetch-model", &format!("Install {}", e.name), Lane::Light, None, &["fetch-model", &id])?)));
        }
        "whisperx" | "kokoro-cpu" | "whisper-small" | "omnivoice" | "sound-effects" | "clap" | "ast" => return install_engine(st, id, how == "agreed").map(Some),
        _ => {}
    }
    twice(&format!("tool-{id}"))?;
    // A running task may be using the tool. Other installations just wait their turn.
    if unfinished.iter().any(|k| !k.starts_with("tool-")) {
        return Err("Wait until the running tasks are done, then try again.".into());
    }
    Ok(Some(st.queue.add(tools::task(&s, &id, &how, &st.home)?)))
}

/// Asks the maker for the newest version. Only his click gets here.
#[tauri::command(async)]
fn newest(st: State<App>, id: String, current: String) -> Res<tools::Newest> {
    tools::newest(&id, &current, &st.settings())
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
fn install_engine(st: State<App>, id: String, agreed: bool) -> Res<Job> {
    let s = st.settings();
    let e = can_run(&s, &id)?;
    if !e.optional && id != "whisperx" {
        return Err("That engine is not an optional one.".into());
    }
    if engines::has_rules(&id) && !agreed {
        return Err(format!("Read the rules of {} and tick that you understand them first.", e.name));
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
            allow(app.handle(), Path::new(&first.output_dir));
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
            list_providers,
            connect_provider,
            list_transcripts,
            transcribe_file,
            save_transcript,
            recycle_transcript,
            get_settings, save_settings, set_projects_dir, run_check, list_projects, create_project, open_project, save_project, recycle_project,
            make_test_video, make_sample_project, list_looks, save_look, recycle_look, list_title_styles, save_title_style, look_versions, ask_look, look_answer, make_animation, list_animations, urdu_font, set_urdu_font, add_font, installed_fonts, list_voices, update_voice, copy_voice, say_line, export_voice, import_voice, recycle_voice, hear_way, record_way, forget_way, keep_recording, clone_voice, list_engines, install_engine, remove_engine, list_junk, clean_junk, read_head, save_head, run_head, read_story, save_story, run_story, restore_film, add_media, media_folder, index_library, read_library, use_in_place, collect_media, sound_folder, open_link, set_up, newest, list_jobs, cancel_job, clear_jobs, job_log, reveal, diagnostics, quit
        ])
        .run(tauri::generate_context!())
        .expect("VEditor could not start");
}
