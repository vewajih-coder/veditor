//! Background work. One GPU job runs at a time; light jobs may run beside it.
//!
//! A task reports by printing lines that start with `@@` followed by JSON: `progress` (0 to 1), `stage`, `result`.
//! Every other line goes to the job's log. Each task and everything it starts sits in one Windows job object, so
//! cancelling, quitting or a crash of the app never leaves a render running on its own.

use serde::Serialize;
use std::collections::{HashMap, VecDeque};
use std::fs::{self, File};
use std::io::{BufRead, BufReader, Write};
use std::path::PathBuf;
use std::process::{Command, Stdio};
use std::sync::{Arc, Mutex};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Lane {
    Gpu,
    Light,
}

impl Lane {
    fn slots(self) -> usize {
        match self {
            Lane::Gpu => 1,
            Lane::Light => 2,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    Queued,
    Running,
    Done,
    Failed,
    Cancelled,
}

pub struct Spec {
    pub kind: String,
    pub title: String,
    pub lane: Lane,
    pub project: Option<String>,
    pub program: PathBuf,
    pub args: Vec<String>,
    pub cwd: PathBuf,
    pub env: Vec<(String, String)>,
}

#[derive(Clone, Debug, Serialize)]
pub struct Job {
    pub id: u64,
    pub kind: String,
    pub title: String,
    pub lane: Lane,
    pub project: Option<String>,
    pub status: Status,
    pub progress: f64,
    pub stage: String,
    pub result: Option<String>,
    pub error: Option<String>,
    /// The model it stopped for, because it is not on this PC.
    pub missing: Option<String>,
    /// Something he should know although it went on, such as the other AI taking over.
    pub notice: Option<String>,
    pub log: String,
    pub created: u64,
    pub started: Option<u64>,
    pub finished: Option<u64>,
}

#[derive(Default)]
struct Inner {
    next: u64,
    jobs: Vec<Job>,
    waiting: HashMap<u64, Spec>,
    /// Running tasks, until their process has really ended. Dropping the handle ends the whole process tree.
    active: HashMap<u64, (Lane, Option<Tree>)>,
}

pub struct Queue {
    inner: Mutex<Inner>,
    logs: PathBuf,
    changed: Box<dyn Fn(&Job) + Send + Sync>,
}

/// The Windows job object that holds a task and everything it starts. Only ever created, moved and dropped.
struct Tree(#[allow(dead_code)] win32job::Job);
// A kernel handle is not tied to the thread that opened it.
unsafe impl Send for Tree {}

/// Settings, Rendering: keep the computer awake while a task runs. Read by every new task.
pub static KEEP_AWAKE: std::sync::atomic::AtomicBool = std::sync::atomic::AtomicBool::new(true);

/// Asks Windows not to sleep while this task's thread lives (the screen may still turn off). The request ends with the thread,
/// so the computer sleeps as usual once nothing runs. It cannot stop a closed lid set to sleep, an empty battery or a restart.
struct Awake(bool);

impl Awake {
    fn hold() -> Self {
        use windows_sys::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS, ES_SYSTEM_REQUIRED};
        let on = KEEP_AWAKE.load(std::sync::atomic::Ordering::Relaxed);
        // Only this thread's own request; nothing in his power plan changes.
        if on {
            unsafe { SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED) };
        }
        Awake(on)
    }
}

impl Drop for Awake {
    fn drop(&mut self) {
        if self.0 {
            use windows_sys::Win32::System::Power::{SetThreadExecutionState, ES_CONTINUOUS};
            unsafe { SetThreadExecutionState(ES_CONTINUOUS) };
        }
    }
}

fn tree(child: &std::process::Child) -> Result<Tree, String> {
    use std::os::windows::io::AsRawHandle;
    let mut limits = win32job::ExtendedLimitInfo::new();
    limits.limit_kill_on_job_close();
    let job = win32job::Job::create_with_limit_info(&limits).map_err(|e| e.to_string())?;
    job.assign_process(child.as_raw_handle() as isize).map_err(|e| e.to_string())?;
    Ok(Tree(job))
}

/// Start console programs without a console window flashing up.
pub fn quiet(cmd: &mut Command) -> &mut Command {
    use std::os::windows::process::CommandExt;
    cmd.creation_flags(0x0800_0000) // CREATE_NO_WINDOW
}

impl Queue {
    pub fn new(logs: PathBuf, changed: impl Fn(&Job) + Send + Sync + 'static) -> Arc<Self> {
        let _ = fs::create_dir_all(&logs);
        Arc::new(Self { inner: Mutex::new(Inner::default()), logs, changed: Box::new(changed) })
    }

    pub fn add(self: &Arc<Self>, spec: Spec) -> Job {
        let job = {
            let mut q = self.inner.lock().unwrap();
            q.next += 1;
            let created = crate::projects::now();
            let id = q.next;
            let job = Job {
                id,
                kind: spec.kind.clone(),
                title: spec.title.clone(),
                lane: spec.lane,
                project: spec.project.clone(),
                status: Status::Queued,
                progress: 0.0,
                stage: "Waiting for its turn".into(),
                result: None,
                error: None,
                missing: None,
                notice: None,
                log: self.logs.join(format!("{created}-{id}-{}.log", spec.kind)).to_string_lossy().into_owned(),
                created,
                started: None,
                finished: None,
            };
            q.jobs.push(job.clone());
            q.waiting.insert(id, spec);
            job
        };
        (self.changed)(&job);
        self.pump();
        job
    }

    pub fn list(&self) -> Vec<Job> {
        self.inner.lock().unwrap().jobs.clone()
    }

    pub fn get(&self, id: u64) -> Option<Job> {
        self.inner.lock().unwrap().jobs.iter().find(|j| j.id == id).cloned()
    }

    /// Anything running or waiting?
    pub fn busy(&self) -> bool {
        let q = self.inner.lock().unwrap();
        !q.active.is_empty() || !q.waiting.is_empty()
    }

    pub fn uses(&self, project: &str) -> bool {
        let q = self.inner.lock().unwrap();
        q.jobs.iter().any(|j| j.project.as_deref() == Some(project) && (q.active.contains_key(&j.id) || q.waiting.contains_key(&j.id)))
    }

    pub fn cancel(self: &Arc<Self>, id: u64) {
        let tree = {
            let mut q = self.inner.lock().unwrap();
            q.waiting.remove(&id);
            q.active.get_mut(&id).and_then(|a| a.1.take())
        };
        self.update(id, |j| {
            if matches!(j.status, Status::Queued | Status::Running) {
                j.status = Status::Cancelled;
                j.stage = "Cancelled".into();
                j.finished = Some(crate::projects::now());
            }
        });
        drop(tree);
        self.pump();
    }

    /// Newest first, so cancelling the running one does not start the next.
    pub fn cancel_all(self: &Arc<Self>) {
        for j in self.list().iter().rev() {
            self.cancel(j.id);
        }
    }

    /// Take finished jobs off the list. Their log files stay.
    pub fn clear(&self) {
        let mut q = self.inner.lock().unwrap();
        q.jobs.retain(|j| matches!(j.status, Status::Queued | Status::Running));
    }

    fn update(&self, id: u64, f: impl FnOnce(&mut Job)) {
        let job = {
            let mut q = self.inner.lock().unwrap();
            let Some(j) = q.jobs.iter_mut().find(|j| j.id == id) else { return };
            f(j);
            j.clone()
        };
        (self.changed)(&job);
    }

    fn pump(self: &Arc<Self>) {
        loop {
            let next = {
                let mut q = self.inner.lock().unwrap();
                let free = |lane: Lane| q.active.values().filter(|a| a.0 == lane).count() < lane.slots();
                let id = q.jobs.iter().find(|j| j.status == Status::Queued && q.waiting.contains_key(&j.id) && free(j.lane)).map(|j| j.id);
                id.map(|id| {
                    let spec = q.waiting.remove(&id).unwrap();
                    q.active.insert(id, (spec.lane, None));
                    (id, spec)
                })
            };
            let Some((id, spec)) = next else { return };
            let me = self.clone();
            std::thread::spawn(move || {
                let _awake = Awake::hold();
                let outcome = me.run(id, spec);
                me.inner.lock().unwrap().active.remove(&id);
                me.update(id, |j| {
                    if j.status != Status::Running {
                        return; // cancelled meanwhile
                    }
                    j.finished = Some(crate::projects::now());
                    match outcome {
                        Ok(()) => (j.status, j.progress, j.stage) = (Status::Done, 1.0, "Done".into()),
                        Err(e) => {
                            crate::log(&format!("job {id} ({}) failed: {e}", j.kind));
                            (j.status, j.stage, j.error) = (Status::Failed, "Failed".into(), Some(e));
                        }
                    }
                });
                me.pump();
            });
        }
    }

    fn run(self: &Arc<Self>, id: u64, spec: Spec) -> Result<(), String> {
        let mut log_path = None;
        self.update(id, |j| {
            if j.status == Status::Queued {
                log_path = Some(j.log.clone());
                (j.status, j.stage, j.started) = (Status::Running, "Starting".into(), Some(crate::projects::now()));
            }
        });
        let Some(log_path) = log_path else { return Ok(()) }; // cancelled before it began
        let mut log = File::create(&log_path).map_err(|e| format!("Could not write the log: {e}"))?;
        let _ = writeln!(log, "{} {}\nin {}\n", spec.program.display(), spec.args.join(" "), spec.cwd.display());
        let log = Arc::new(Mutex::new(log));

        let mut cmd = Command::new(&spec.program);
        cmd.args(&spec.args).current_dir(&spec.cwd).envs(spec.env).stdin(Stdio::null()).stdout(Stdio::piped()).stderr(Stdio::piped());
        let mut child = quiet(&mut cmd).spawn().map_err(|e| format!("Could not start {}: {e}", spec.program.display()))?;
        match tree(&child) {
            Ok(t) => {
                let mut q = self.inner.lock().unwrap();
                let cancelled = q.jobs.iter().any(|j| j.id == id && j.status == Status::Cancelled);
                if let (false, Some(a)) = (cancelled, q.active.get_mut(&id)) {
                    a.1 = Some(t);
                } // otherwise `t` drops here and ends a task that was cancelled while starting
            }
            Err(e) => {
                let _ = child.kill();
                return Err(format!("Could not take charge of the task: {e}"));
            }
        }

        let tail = Arc::new(Mutex::new(VecDeque::<String>::new()));
        let err_reader = {
            let (stderr, log, tail) = (child.stderr.take().unwrap(), log.clone(), tail.clone());
            std::thread::spawn(move || read_lines(stderr, |line| keep(&log, &tail, line)))
        };
        read_lines(child.stdout.take().unwrap(), |line| {
            let news = line.strip_prefix("@@").and_then(|j| serde_json::from_str::<serde_json::Value>(j).ok());
            match news {
                Some(n) => self.update(id, |j| {
                    if j.status != Status::Running {
                        return;
                    }
                    if let Some(p) = n["progress"].as_f64() {
                        j.progress = p.clamp(0.0, 1.0);
                    }
                    if let Some(s) = n["stage"].as_str() {
                        j.stage = s.into();
                    }
                    if let Some(r) = n["result"].as_str() {
                        j.result = Some(r.into());
                    }
                    if let Some(m) = n["missing"].as_str() {
                        j.missing = Some(m.into());
                    }
                    if let Some(m) = n["notice"].as_str() {
                        j.notice = Some(m.into());
                    }
                }),
                None => keep(&log, &tail, line),
            }
        });
        let _ = err_reader.join();
        let status = child.wait().map_err(|e| e.to_string())?;
        if status.success() {
            return Ok(());
        }
        let tail = tail.lock().unwrap();
        let last = tail.iter().rev().find(|l| !l.trim().is_empty()).cloned();
        Err(last.unwrap_or_else(|| format!("It stopped with code {}", status.code().unwrap_or(-1))))
    }
}

fn keep(log: &Mutex<File>, tail: &Mutex<VecDeque<String>>, line: &str) {
    let _ = writeln!(log.lock().unwrap(), "{line}");
    let mut t = tail.lock().unwrap();
    t.push_back(line.chars().take(400).collect());
    if t.len() > 40 {
        t.pop_front();
    }
}

/// Like `lines()`, but text that is not UTF-8 does not end the reading.
fn read_lines(from: impl std::io::Read, mut each: impl FnMut(&str)) {
    let mut r = BufReader::new(from);
    let mut buf = Vec::new();
    while matches!(r.read_until(b'\n', &mut buf), Ok(n) if n > 0) {
        each(String::from_utf8_lossy(&buf).trim_end_matches(['\r', '\n']));
        buf.clear();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{Duration, Instant};

    fn ps(title: &str, lane: Lane, script: &str) -> Spec {
        Spec {
            kind: "test".into(),
            title: title.into(),
            lane,
            project: None,
            program: "powershell.exe".into(),
            args: vec!["-NoProfile".into(), "-Command".into(), script.into()],
            cwd: std::env::temp_dir(),
            env: vec![],
        }
    }

    fn wait(q: &Queue, id: u64, what: impl Fn(&Job) -> bool) -> Job {
        let t = Instant::now();
        loop {
            let j = q.get(id).unwrap();
            if what(&j) {
                return j;
            }
            assert!(t.elapsed() < Duration::from_secs(40), "timed out: {j:?}");
            std::thread::sleep(Duration::from_millis(30));
        }
    }

    fn over(j: &Job) -> bool {
        j.finished.is_some()
    }

    #[test]
    fn reports_progress_result_and_errors() {
        let d = tempfile::tempdir().unwrap();
        let q = Queue::new(d.path().into(), |_| {});
        let ok = q.add(ps("ok", Lane::Light, r#"'plain'; '@@{"progress":0.5,"stage":"Half"}'; '@@{"result":"C:/x.mp4"}'"#));
        let bad = q.add(ps("bad", Lane::Light, r#"'@@{"missing":"qwen3"}'; [Console]::Error.WriteLine('the reason'); exit 3"#));
        let ok = wait(&q, ok.id, over);
        assert_eq!((ok.status, ok.result.as_deref(), ok.progress), (Status::Done, Some("C:/x.mp4"), 1.0));
        assert!(fs::read_to_string(&ok.log).unwrap().contains("plain"));
        let bad = wait(&q, bad.id, over);
        assert_eq!((bad.status, bad.error.as_deref(), bad.missing.as_deref()), (Status::Failed, Some("the reason"), Some("qwen3")));
    }

    #[test]
    fn one_gpu_job_at_a_time_and_light_jobs_beside_it() {
        let d = tempfile::tempdir().unwrap();
        let q = Queue::new(d.path().into(), |_| {});
        let a = q.add(ps("a", Lane::Gpu, "Start-Sleep 6"));
        let b = q.add(ps("b", Lane::Gpu, "exit 0"));
        let c = q.add(ps("c", Lane::Light, "exit 0"));
        let c = wait(&q, c.id, over);
        assert_eq!(q.get(b.id).unwrap().status, Status::Queued);
        let b = wait(&q, b.id, over);
        let a = q.get(a.id).unwrap();
        assert!(b.started >= a.finished, "b started before a had finished");
        assert!(c.finished < a.finished);
    }

    #[test]
    fn cancelling_ends_the_whole_tree_and_frees_the_gpu() {
        let d = tempfile::tempdir().unwrap();
        let q = Queue::new(d.path().into(), |_| {});
        let up = d.path().join("up.txt");
        let marker = d.path().join("outlived.txt");
        // The task starts another process, which writes the second file if it outlives the cancel.
        let script = format!(
            "powershell -NoProfile -Command \"Set-Content -LiteralPath '{}' up; Start-Sleep 4; Set-Content -LiteralPath '{}' alive\"",
            up.display(),
            marker.display()
        );
        let a = q.add(ps("a", Lane::Gpu, &script));
        let b = q.add(ps("b", Lane::Gpu, "exit 0"));
        wait(&q, a.id, |_| up.exists());
        q.cancel(a.id);
        assert_eq!(q.get(a.id).unwrap().status, Status::Cancelled);
        assert_eq!(wait(&q, b.id, over).status, Status::Done);
        std::thread::sleep(Duration::from_secs(5));
        assert!(!marker.exists(), "a process started by the task survived");
        assert!(!q.busy());
    }

    #[test]
    fn a_waiting_job_can_be_cancelled() {
        let d = tempfile::tempdir().unwrap();
        let q = Queue::new(d.path().into(), |_| {});
        q.add(ps("a", Lane::Gpu, "Start-Sleep 20"));
        let b = q.add(ps("b", Lane::Gpu, "exit 0"));
        q.cancel(b.id);
        let b = q.get(b.id).unwrap();
        assert_eq!((b.status, b.started), (Status::Cancelled, None));
        q.cancel_all();
    }
}
