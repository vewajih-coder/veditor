// Drives the real app window from outside, with its own settings and projects folder in a temp directory.
//   node scripts/test-app.mjs            everything, about 5 minutes
//   node scripts/test-app.mjs --claude   also lets Claude look for mistakes in the test recording, on your own login
// Screenshots and the temp folder are kept; their path is printed at the end.
import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

// A copy with its own identity (npm run test:build), so the VEditor he has open is never touched.
const EXE = path.resolve(import.meta.dirname, '../src-tauri/target/test/release/veditor.exe');
const PORT = 9377;
const dir = mkdtempSync(path.join(tmpdir(), 'veditor-test-'));
const home = path.join(dir, 'home');
const before = path.join(dir, 'first folder');
const projects = path.join(dir, 'projects');
const shots = path.join(dir, 'shots');
for (const d of [home, shots]) mkdirSync(d);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(what, get, seconds = 30) {
  const end = Date.now() + seconds * 1000;
  for (;;) {
    const v = await Promise.resolve().then(get).catch(() => null);
    if (v) return v;
    if (Date.now() > end) throw new Error(`Timed out waiting for: ${what}`);
    await sleep(200);
  }
}

async function launch() {
  const app = spawn(EXE, [], {
    env: {...process.env, VEDITOR_HOME: home, WEBVIEW2_USER_DATA_FOLDER: path.join(dir, 'webview'), WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT}`},
  });
  const target = await until('the window', async () => (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).find((t) => t.type === 'page' && t.url.includes('tauri')));
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
  const waiting = new Map();
  const problems = [];
  let n = 0;
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) waiting.get(d.id)?.(d);
    if (d.method === 'Runtime.exceptionThrown') problems.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') problems.push(d.params.entry.text);
  };
  ws.onclose = () => waiting.forEach((settle) => settle({error: {message: 'The window was closed'}}));
  const send = (method, params = {}) => new Promise((ok, no) => {
    if (ws.readyState !== WebSocket.OPEN) return no(new Error('The window was closed'));
    const id = ++n;
    waiting.set(id, (d) => (d.error ? no(new Error(d.error.message)) : ok(d.result)));
    ws.send(JSON.stringify({id, method, params}));
  });
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Input.setIgnoreInputEvents', {ignore: true}); // a real click or key in this window would derail the test
  const js = async (code) => {
    const r = await send('Runtime.evaluate', {expression: code, awaitPromise: true, returnByValue: true});
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.exception?.value ?? r.exceptionDetails.text);
    return r.result.value;
  };
  const text = () => js('document.body.innerText');
  const click = (label, within = 'document') => until(`button "${label}"`, () => js(`(() => {
    const open = [...document.querySelectorAll('dialog[open]')].pop();
    const b = [...(open ?? ${within}).querySelectorAll('button')].find((b) => !b.disabled && (b.innerText.trim() === ${JSON.stringify(label)} || b.innerText.trim().startsWith(${JSON.stringify(label + '\n')})));
    b?.click(); return !!b; })()`));
  const type = async (selector, value) => {
    await until(selector, () => js(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e?.focus(); e?.select?.(); return !!e; })()`));
    await send('Input.insertText', {text: value});
  };
  const pick = (selector, value) => until(`${selector} = ${value}`, () => js(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, ${JSON.stringify(value)}); e.dispatchEvent(new Event('change', {bubbles: true})); return e.value === ${JSON.stringify(value)}; })()`));
  const shot = async (name) => {
    await sleep(450);
    writeFileSync(path.join(shots, `${name}.png`), Buffer.from((await send('Page.captureScreenshot')).data, 'base64'));
  };
  const invoke = (cmd, args = {}) => js(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)})`);
  const close = async () => {
    const gone = new Promise((r) => app.once('exit', r));
    execFileSync('taskkill', ['/PID', String(app.pid)], {stdio: 'ignore'}); // asks the window to close, like the X button
    await Promise.race([gone, sleep(15000).then(() => Promise.reject(new Error('The app did not close')))]);
    ws.close();
  };
  return {app, js, text, click, type, pick, shot, invoke, close, send, problems};
}

const probe = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], {encoding: 'utf8'}));
const job = async (a, id) => (await a.invoke('list_jobs')).find((j) => j.id === id);
const visible = (a) => a.invoke('plugin:window|is_visible', {label: 'main'});
const passed = (t) => console.log(`ok  ${t}`);

let a = await launch();
try {
  // First start: it asks for the projects folder, then the check opens by itself.
  await until('the welcome', async () => (await a.text()).includes('Choose your projects folder'));
  await a.shot('0-welcome');
  await assert.rejects(a.invoke('make_sample_project'), /projects folder/);
  await assert.rejects(a.invoke('set_projects_dir', {path: 'projects', moveExisting: false}));
  await a.invoke('set_projects_dir', {path: before, moveExisting: false});
  await a.js('location.reload()').catch(() => {});
  await until('all checks', async () => /Everything is ready|to look at/.test(await a.text()), 120);
  console.log((await a.js(`[...document.querySelectorAll('.checks li')].map((l) => l.innerText.replaceAll('\\n', ' | ')).join('\\n')`)));
  await a.shot('1-system-check');
  passed('system check opens on first start');

  await a.click('Make a 10-second test video');
  await until('progress', async () => (await a.js(`document.querySelector('.test-progress .bar')?.ariaValueNow`)) > 40, 90);
  await a.shot('2-test-running');
  const seconds = await until('the test video playing in the window', () => a.js(`(() => { const v = document.querySelector('.test video'); return v && v.readyState > 0 && v.duration; })()`), 180);
  assert.ok(seconds >= 9.9 && seconds <= 11, `test video is ${seconds} s`);
  passed(`test video made and shown, ${seconds.toFixed(1)} s`);

  // A project, saved while typing and leaving straight away.
  await a.click('Home');
  await until('this PC on the home page', async () => /GB memory/.test(await a.text()));
  await a.shot('3-home-empty');
  await a.click('New video');
  await a.type('dialog input', 'Why 9:16 wins?');
  await a.click('My footage');
  assert.ok(await a.js(`[...document.querySelectorAll('dialog button')].find((b) => b.innerText === 'Create project').disabled`), 'it did not ask for a look');
  await a.pick('dialog select', 'studio-gold');
  await a.click('9:16 vertical');
  await a.shot('4-new-video');
  await a.click('Create project');
  await until('the brief', async () => (await a.text()).includes('Direction'));
  await a.type('textarea', 'Calm, for beginners');
  await a.click('Home');
  const file = path.join(before, 'Why 9 16 wins', 'project.json');
  const saved = await until('the save', () => { const p = JSON.parse(readFileSync(file, 'utf8')); return p.direction && p; });
  assert.equal(saved.direction, 'Calm, for beginners');
  assert.deepEqual([saved.mode, saved.formats, saved.name, saved.look], ['footage', ['16:9', '9:16'], 'Why 9:16 wins?', 'studio-gold']);
  assert.deepEqual(readdirSync(path.dirname(file)).sort(), ['assets', 'audio', 'notes', 'project.json', 'renders', 'research', 'script', 'sources', 'storyboard', 'tracks', 'versions']);
  passed('project made, edited and saved');

  // Another projects folder, taking the project along.
  await assert.rejects(a.invoke('set_projects_dir', {path: path.dirname(file), moveExisting: true}), /belongs to a project/);
  const place = await a.invoke('set_projects_dir', {path: projects, moveExisting: true});
  assert.deepEqual([place.moved, place.left], [1, []]);
  assert.ok(!existsSync(file) && existsSync(path.join(projects, 'Why 9 16 wins', 'project.json')));
  assert.ok(existsSync(path.join(projects, '_VEditor', 'test', 'renders', 'video.mp4')));
  await a.js('location.reload()').catch(() => {});
  await until('the moved project', async () => (await a.text()).includes('Why 9:16 wins?'));
  passed('projects folder changed, project moved');

  // Two GPU tasks: the second waits. Cancelling the first while it renders leaves nothing behind.
  const sample = await a.invoke('make_sample_project');
  const second = await a.invoke('make_test_video');
  await until('the render', async () => /Rendering/.test((await job(a, sample.id)).stage), 120);
  assert.equal((await job(a, second.id)).status, 'queued');
  await a.js(`document.querySelector('.tasks').click()`);
  await a.shot('5-tasks');
  await a.click('Close');
  await a.invoke('cancel_job', {id: sample.id});
  await until('the second task', async () => (await job(a, second.id)).status === 'running');
  await a.invoke('cancel_job', {id: second.id});
  await until('no render left', () => {
    const list = execFileSync('powershell', ['-NoProfile', '-Command', `@(Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*explainer-studio-app*engine*' -and $_.Name -match '^(node|python|ffmpeg|remotion|chrome)' }).Count`], {encoding: 'utf8'});
    return Number(list) === 0;
  }, 20);
  assert.ok(!existsSync(path.join(sample.project, 'renders', 'video.mp4')));
  passed('one GPU task at a time; cancel stops the whole render');

  // Talking head: a recording with pauses, a restart and a remark.
  const take = path.join(dir, 'my recording & notes.mp4');
  const engine = path.resolve(import.meta.dirname, '../engine');
  const spoken = JSON.parse(execFileSync((await a.invoke('get_settings')).python, ['../scripts/make-footage.py', take], {cwd: engine, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: {...process.env, PYTHONDONTWRITEBYTECODE: '1'}}).trim().split('\n').pop());
  const own = readFileSync(take);
  const film = path.join(projects, 'Why 9 16 wins');
  const step = async (name, file) => {
    const j = await a.invoke('run_head', {path: film, step: name, file});
    const end = await until(name, async () => { const x = await job(a, j.id); return x.finished && x; }, 300);
    assert.equal(end.status, 'done', `${name}: ${end.error}`);
    return end;
  };
  const head = () => JSON.parse(readFileSync(path.join(film, 'tracks', 'head.json'), 'utf8'));
  await a.click('Projects');
  await a.js(`(async () => { for (let i = 0; i < 50; i++) { const e = [...document.querySelectorAll('.item')].find((i) => i.innerText.startsWith('Why 9:16')); if (e) return e.click(); await new Promise((r) => setTimeout(r, 100)); } })()`);
  await a.click('Open project');
  await a.click('Talking head');
  await until('the empty page', async () => /Add your recording/.test(await a.text()));
  await a.shot('5a-head-empty');
  await assert.rejects(a.invoke('run_head', {path: film, step: 'add', file: 'notes.mp4'}), /Choose a video/);
  await step('add', take);
  assert.ok(own.equals(readFileSync(take)) && own.equals(readFileSync(path.join(film, 'sources', 'my recording & notes.mp4'))), 'the copy differs');
  const pieces = await until('the cuts to be saved', () => { const c = head().pieces; return c.length && c; });
  const lost = spoken.filter((s) => !pieces.some(([x, y]) => x / 30 <= s && y / 30 >= s + 0.01));
  assert.ok(spoken.length > 800 && !lost.length, `speech was cut at ${lost.slice(0, 20)} s`);
  assert.ok(pieces.length >= 6 && pieces.reduce((n, [x, y]) => n + y - x, 0) / 30 < probe(take) - 5, 'pauses were left in');
  await until('the preview to play', () => a.js(`document.querySelector('.head-top video')?.readyState > 1`));
  await step('transcript');
  await until('the lines', async () => (await a.js(`document.querySelectorAll('.lines li').length`)) >= 5);
  if (process.argv.includes('--claude')) {
    await step('takes');
    await until('what Claude marked', async () => (await a.js(`document.querySelectorAll('.lines .why').length`)) >= 2);
    const off = await a.js(`[...document.querySelectorAll('.lines li.off p')].map((p) => p.textContent).join(' | ')`);
    console.log('    Claude cut:', off);
    assert.match(off, /try that again/);
    assert.ok(!/right under the water|steam|welcome/i.test(off), 'a good line was cut');
  } else {
    await a.js(`[...document.querySelectorAll('.lines li')].filter((l) => /try that again/i.test(l.textContent)).forEach((l) => l.querySelector('.btn').click())`);
  }
  const fewer = await until('the line to go', () => { const c = head(); return c.removed.length && c.pieces.length < pieces.length && c; });
  // Cut a part by hand with the mouse, then take it back.
  const was = JSON.stringify(head().pieces);
  await a.js(`(() => { const w = document.querySelector('.wave'); const b = w.getBoundingClientRect(); w.setPointerCapture = () => {};
    const go = (type, x) => w.dispatchEvent(new PointerEvent(type, {bubbles: true, pointerId: 1, clientX: b.left + b.width * x, clientY: b.top + 60})); go('pointerdown', 0.06); go('pointermove', 0.12); go('pointerup', 0.12); })()`);
  await a.shot('5b-head');
  await a.click('Cut this part');
  await until('the part to go', () => JSON.stringify(head().pieces) !== was);
  await a.click('Undo');
  await until('the part to come back', () => JSON.stringify(head().pieces) === was);
  // Playing jumps over what is cut.
  const gap = head().pieces[0][1] / 30;
  await a.js(`(() => { const v = document.querySelector('.head-top video'); v.muted = true; v.currentTime = ${gap - 0.4}; return v.play(); })()`);
  const next = head().pieces[1][0] / 30;
  await until('it to jump over the pause', async () => { const t = await a.js(`document.querySelector('.head-top video').currentTime`); return t >= next - 0.05; }, (next - gap) / 2 + 1.5);
  await a.js(`document.querySelector('.head-top video').pause()`);
  await a.click('Cut the video');
  const cut = path.join(film, 'renders', 'talking-head.mp4');
  await until('the cut video on the page', () => a.js(`document.querySelector('.result video')?.duration > 1`), 180);
  const frames = head().pieces.reduce((n, [x, y]) => n + y - x, 0);
  assert.ok(Math.abs(probe(cut) - frames / 30) < 0.06, `${probe(cut)} s for ${frames} frames`);
  for (const ext of ['xml', 'srt']) assert.ok(existsSync(cut.replace('mp4', ext)), `no ${ext}`);
  assert.ok(!/try that again/i.test(readFileSync(cut.replace('mp4', 'srt'), 'utf8').replace(/\s+/g, ' ')));
  await until('it up to date', async () => /Up to date with your cuts/.test(await a.text()));
  await a.js(`document.querySelector('.words').scrollIntoView()`);
  await a.shot('5c-head-lines');
  await a.js(`document.querySelector('.result').scrollIntoView()`);
  await a.shot('5d-head-result');
  // Leaving and coming back finds everything as it was.
  await a.click('Home');
  await a.js('location.reload()').catch(() => {});
  await until('home again', async () => (await a.text()).includes('Pick up where'));
  assert.equal(JSON.stringify(head().pieces), JSON.stringify(fewer.pieces));
  passed(`talking head: ${probe(take).toFixed(1)} s in, ${probe(cut).toFixed(1)} s out, ${head().pieces.length - 1} cuts, no speech lost`);

  // The 30-second sample, with the window closed while it works.
  const again = await a.invoke('make_sample_project');
  await until('it running', async () => (await job(a, again.id)).status === 'running');
  await a.js(`document.querySelector('.titlebar .close').click()`);
  await until('the window to hide', async () => !(await visible(a)));
  assert.equal(a.app.exitCode, null, 'the app quit while a task was running');
  const done = await until('the sample', async () => { const j = await job(a, again.id); return j.finished && j; }, 240);
  assert.equal(done.status, 'done', done.error);
  const len = probe(done.result);
  assert.ok(len >= 29.9 && len < 31.5, `sample is ${len} s`);
  passed(`30-second sample rendered in ${Math.round((done.finished - done.started) / 1000)} s with the window closed, ${len.toFixed(1)} s long`);
  // Starting the app a second time brings the hidden window back instead of opening another.
  spawn(EXE, [], {env: {...process.env, VEDITOR_HOME: home, WEBVIEW2_USER_DATA_FOLDER: path.join(dir, 'webview')}});
  await until('the window to come back', () => visible(a));
  await a.shot('6-home');

  assert.deepEqual(a.problems, []);
  await a.close();
  a = await launch();
  await until('the projects after a restart', async () => (await a.text()).includes('Why 9:16 wins?'));
  await a.click('Projects');
  await until('the finished project first', async () => /Rendered/.test(await a.text()));
  await a.shot('6b-projects');
  await a.click('Looks');
  await until('the looks', () => a.js(`(() => { const i = [...document.querySelectorAll('.item')].find((i) => i.innerText.startsWith('Paper red')); i?.click(); return !!i; })()`));
  await a.shot('6c-looks');
  await a.click('Use for new videos');
  await until('the default look', () => JSON.parse(readFileSync(path.join(home, 'settings.json'), 'utf8')).defaultLook === 'paper-red');
  await a.click('Voices');
  await a.click('Hear it');
  await until('the voice', () => a.js(`document.querySelector('audio')?.duration > 2`), 90);
  await a.shot('6d-voices');
  await a.click('Media');
  await until('a finished video', () => a.js(`document.querySelector('main video')?.duration > 29`));
  await a.shot('6e-media');
  passed('looks, voices and media');
  await a.click('Projects');
  await a.click('Open project');
  await until('the Export stage', async () => (await a.js(`document.querySelector('main h1').innerText`)) === 'Export');
  await until('the finished video', () => a.js(`document.querySelector('main video')?.duration > 29`));
  await a.shot('7-project-export');
  await a.click('Brief');
  await a.shot('8-project-brief');
  await a.click('Home');
  await a.click('Settings');
  await a.shot('9-settings');
  await a.click('Folders');
  await until('the folders', async () => (await a.text()).includes(projects));
  await a.shot('9a-settings-folders');
  // Clean up: only the cancelled test project goes. Its finished twin and the real project stay.
  await a.click('Storage');
  await until('the sizes', async () => /Test projects/.test(await a.text()));
  await until('the test project in the list', () => a.js(`(() => { const t = document.querySelector('.tick[title=${JSON.stringify(sample.project).replaceAll('\\', '\\\\')}] input'); t?.click(); return !!t; })()`));
  await a.shot('9d-settings-storage');
  await a.js(`[...document.querySelectorAll('.cleanup .btn')].find((b) => b.innerText.startsWith('Clean up')).click()`);
  await a.click('Move to Recycle Bin');
  await until('the test project to go', () => !existsSync(sample.project));
  await until('the message', async () => /moved to the Recycle Bin/.test(await a.text()));
  assert.ok(existsSync(done.result) && existsSync(path.join(projects, 'Why 9 16 wins', 'project.json')));
  passed('clean up moves only what is ticked');
  await a.click('Rendering');
  await a.shot('9b-settings-rendering');
  await a.js(`document.querySelector('[aria-label="Shrink the sidebar"]').click()`);
  await until('icons only', () => a.js(`document.querySelector('aside').offsetWidth < 90`));
  await a.shot('9c-small-sidebar');
  passed('projects reopen after a restart');
  assert.deepEqual(a.problems, []);
  await a.close();
  const w = JSON.parse(readFileSync(path.join(home, 'settings.json'), 'utf8')).window;
  assert.ok(w.width > 0 && w.height > 0);
  passed('window place remembered');
  assert.deepEqual(readdirSync(home).sort(), ['logs', 'settings.json', 'webview']);
  assert.deepEqual(readdirSync(path.join(projects, '_VEditor', 'temp')).filter((f) => f.startsWith('veditor-bundle-')), []);
  passed('only settings, logs and window data outside the projects folder');
  console.log('\nAll passed.');
} catch (e) {
  console.error('FAILED', e, a.problems);
  await a.shot('failed').catch(() => {});
  a.app.kill();
  process.exitCode = 1;
}
console.log('Projects:', existsSync(projects) ? readdirSync(projects) : 'none');
console.log('Kept in', dir);
process.exit();
