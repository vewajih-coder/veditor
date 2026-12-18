// Startup time, memory and idle work of the built app, with its own settings and projects in a temp folder.
//   node scripts/measure.mjs [path to an exe]
// Run it with nothing else working: the numbers are only comparable on a quiet laptop.
import {execFileSync, spawn} from 'node:child_process';
import {mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {cpus, tmpdir} from 'node:os';
import path from 'node:path';

const exe = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, '../src-tauri/target/release/veditor.exe'));
const PORT = 9378;
const RUNS = 6;
const dir = mkdtempSync(path.join(tmpdir(), 'veditor-measure-'));
const [home, projects] = ['home', 'projects'].map((d) => path.join(dir, d));
mkdirSync(home);
for (let i = 1; i <= 12; i++) {
  mkdirSync(path.join(projects, `Video ${i}`), {recursive: true});
  writeFileSync(path.join(projects, `Video ${i}`, 'project.json'), JSON.stringify({app: 'veditor', version: 1, name: `Video ${i}`, mode: 'topic', formats: ['16:9'], minutes: 5, look: 'amber-night', voice: 'am_michael', captions: true, tracks: [], stage: 'brief', direction: '', created: i, modified: i}));
}
writeFileSync(path.join(home, 'settings.json'), JSON.stringify({projectsDir: projects, checkedOnce: true}));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ps = (code) => execFileSync('powershell', ['-NoProfile', '-Command', code], {encoding: 'utf8'}).trim();
/** Private memory in MB and processor seconds used so far, for the app and everything it started. */
const usage = (pid) => JSON.parse(ps(`
  $all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId; $ids = @(${pid})
  do { $n = $ids.Count; $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId } | ForEach-Object { $_.ProcessId }) | Select-Object -Unique) } while ($ids.Count -gt $n)
  $mem = (Get-CimInstance Win32_PerfRawData_PerfProc_Process | Where-Object { $ids -contains $_.IDProcess } | Measure-Object WorkingSetPrivate -Sum).Sum
  $cpu = (Get-Process -Id $ids -ErrorAction SilentlyContinue | ForEach-Object { $_.TotalProcessorTime.TotalSeconds } | Measure-Object -Sum).Sum
  @{mb = [math]::Round($mem / 1MB); cpu = $cpu; count = $ids.Count} | ConvertTo-Json -Compress`));

async function start() {
  const t0 = performance.now();
  const app = spawn(exe, [], {env: {...process.env, VEDITOR_HOME: home, WEBVIEW2_USER_DATA_FOLDER: path.join(dir, 'webview'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`}});
  let page;
  while (!page) {
    page = await fetch(`http://127.0.0.1:${PORT}/json`).then((r) => r.json()).then((l) => l.find((x) => x.type === 'page' && x.url.includes('tauri'))).catch(() => undefined);
    if (!page) await sleep(15);
    if (performance.now() - t0 > 30000) throw new Error('The window did not open');
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  const answers = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); answers.get(d.id)?.(d.result?.result?.value); };
  const js = (expression) => new Promise((r) => { answers.set(++n, r); ws.send(JSON.stringify({id: n, method: 'Runtime.evaluate', params: {expression, awaitPromise: true, returnByValue: true}})); });
  // Ready means: the Home page with its picture and the list of projects.
  while (!(await js(`document.querySelector('.hero img')?.complete && document.body.innerText.includes('Video 12')`))) await sleep(10);
  return {app, js, ready: Math.round(performance.now() - t0), stop: async () => { const gone = new Promise((r) => app.once('exit', r)); execFileSync('taskkill', ['/PID', String(app.pid)], {stdio: 'ignore'}); await gone; ws.close(); await sleep(700); }};
}

const times = [];
for (let i = 0; i < RUNS; i++) {
  const a = await start();
  times.push(a.ready);
  if (i === RUNS - 1) {
    await sleep(8000);
    const one = usage(a.app.pid);
    const t = performance.now();
    await sleep(15000);
    const two = usage(a.app.pid);
    const busy = ((two.cpu - one.cpu) / ((performance.now() - t) / 1000)) * 100;
    console.log(`memory on Home: ${two.mb} MB in ${two.count} processes`);
    console.log(`idle on Home: ${busy.toFixed(1)}% of one core (${cpus().length} threads in this PC)`);
  }
  await a.stop();
}
console.log(`start to Home: first ${times[0]} ms, then ${times.slice(1).join(', ')} ms`);
console.log(`program size: ${(statSync(exe).size / 1e6).toFixed(1)} MB`);
rmSync(dir, {recursive: true, force: true, maxRetries: 10, retryDelay: 300});
process.exit();
