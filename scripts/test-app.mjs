// Drives the real app window from outside, with its own settings and projects folder in a temp directory.
//   node scripts/test-app.mjs            everything, about 7 minutes
//   node scripts/test-app.mjs --check    only the System check page, about a minute
//   node scripts/test-app.mjs --pictures makes the screenshots of the README in docs/screenshots, with a made-up project
//   node scripts/test-app.mjs --claude   also lets Claude look for mistakes in the test recording, on your own login
// Screenshots and the temp folder are kept; their path is printed at the end.
import assert from 'node:assert/strict';
import {execFileSync, spawn} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

// A copy with its own identity (npm run test:build), so the VEditor he has open is never touched.
const engine = path.resolve(import.meta.dirname, '../engine');
const EXE = path.resolve(import.meta.dirname, '../src-tauri/target/test/release/veditor.exe');
const PORT = 9377;
const dir = mkdtempSync(path.join(tmpdir(), 'veditor-test-'));
const home = path.join(dir, 'home');
const before = path.join(dir, 'first folder');
const projects = path.join(dir, 'projects');
const shots = path.join(dir, 'shots');
for (const d of [home, shots]) mkdirSync(d);

// Stands in for winget, so the Update button is tested without changing anything on this PC.
const fakes = path.join(dir, 'fakes');
mkdirSync(fakes);
writeFileSync(path.join(fakes, 'winget.cmd'), ['@echo off', 'echo %*>>"%~dp0said.txt"', 'if not "%1"=="list" goto change',
  'if "%3"=="Git.Git" (echo Git Git.Git 2.0 winget) else (echo X %3 1.0 99.1 winget)', 'exit /b 0',
  ':change', 'ping -n 4 127.0.0.1 >nul', 'if "%3"=="Gyan.FFmpeg" exit /b 5', 'exit /b 0'].join('\r\n'));

const PICTURES = process.argv.includes('--pictures');
const mic = path.join(dir, 'mic.wav');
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
    env: {...process.env, PATH: PICTURES ? process.env.PATH : `${fakes};${process.env.PATH}`, VEDITOR_HOME: home, WEBVIEW2_USER_DATA_FOLDER: path.join(dir, 'webview'), // The microphone is a sound file, so cloning a voice is tested with the real recorder.
      WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${PORT} --autoplay-policy=no-user-gesture-required --use-fake-ui-for-media-stream --use-fake-device-for-media-stream --use-file-for-fake-audio-capture="${mic}"`},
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
    // The window of a line asks for the next take until there is none, so one missing take is how it should be.
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error' && !/takes(%2F|%5C|\/|\\)[^/]*\.wav/i.test(d.params.entry.url ?? '')) problems.push(`${d.params.entry.text} ${d.params.entry.url ?? ''}`);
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
  /** A click on anything, also things that are not found by their text. */
  const press = (selector) => until(selector, () => js(`(() => { const all = document.querySelectorAll('dialog[open]'); const b = (all[all.length - 1] ?? document).querySelector(${JSON.stringify(selector)}); if (!b || b.disabled) return false; b.click(); return true; })()`));
  const invoke = (cmd, args = {}) => js(`window.__TAURI_INTERNALS__.invoke(${JSON.stringify(cmd)}, ${JSON.stringify(args)})`);
  const close = async () => {
    const gone = new Promise((r) => app.once('exit', r));
    execFileSync('taskkill', ['/PID', String(app.pid)], {stdio: 'ignore'}); // asks the window to close, like the X button
    await Promise.race([gone, sleep(15000).then(() => Promise.reject(new Error('The app did not close')))]);
    ws.close();
  };
  return {app, js, text, click, press, type, pick, shot, invoke, close, send, problems};
}

const probe = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], {encoding: 'utf8'}));
const job = async (a, id) => (await a.invoke('list_jobs')).find((j) => j.id === id);
const visible = (a) => a.invoke('plugin:window|is_visible', {label: 'main'});
const passed = (t) => console.log(`ok  ${t}`);

// The same Python the app finds by itself.
const PYTHON = process.env.STUDIO_PYTHON ?? path.resolve(engine, '../../explainer-studio/pipeline/.venv/Scripts/python.exe');
const said = JSON.parse(execFileSync(PYTHON, ['../scripts/make-phrases.py', mic], {cwd: engine, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], env: {...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONUTF8: '1'}}).trim().split('\n').pop());

/** A small made-up project from start to end, photographed on every page. Nothing in it is his. */
async function pictures() {
  const out = path.resolve(import.meta.dirname, '../docs/screenshots');
  const shot = async (name) => {
    await a.js(`document.querySelector('.toast button')?.click()`);
    await sleep(500);
    await a.shot(name);
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', path.join(shots, `${name}.png`), '-vf', 'scale=1440:-1:flags=lanczos', path.join(out, `${name}.png`)]);
  };
  const button = (page) => a.js(`[...document.querySelectorAll('button.nav')].find((b) => b.getAttribute('aria-label') === ${JSON.stringify(page)} || b.innerText.trim() === ${JSON.stringify(page)}).click()`);
  await a.click('Check for updates');
  await until('every answer', async () => !/Asking for/.test(await a.text()), 180);
  await shot('system-check');

  const NAME = 'Why ships go the long way', here = path.join(before, NAME);
  await button('Home');
  await a.click('New video');
  await a.type('dialog input', NAME);
  await a.click('Script or transcript');
  await a.type('dialog textarea', 'For curious people. Calm, with one clear picture per idea.');
  await shot('new-video');
  await a.click('Create project');
  await until('its brief', async () => (await a.js(`document.querySelector('main h1').innerText`)) === 'Brief');
  await a.click('Vox 1');
  await until('the style', () => JSON.parse(readFileSync(path.join(here, 'project.json'), 'utf8')).look === 'vox');
  await a.click('George');
  await until('the voice', () => JSON.parse(readFileSync(path.join(here, 'project.json'), 'utf8')).voice === 'bm_george');
  await a.js(`[...document.querySelectorAll('main h2, main h3')].find((h) => h.innerText.trim() === 'Style').scrollIntoView()`);
  await shot('brief');
  await a.click('Go to Script');
  await a.type('.take textarea', 'Why do some ships go the long way round? From Singapore they can sail around the whole of Africa to reach Rotterdam. That is thousands of miles more than the short way. It is longer and slower, and sometimes it is still cheaper.');
  await a.click('Use these words');
  await until('what it found', async () => /Found a plain script/.test(await a.text()), 60);
  const script = JSON.parse(readFileSync(path.join(here, 'script', 'script.json'), 'utf8'));
  const lines = script.sections.flatMap((s) => s.lines);
  await a.invoke('save_story', {path: here, name: 'script', data: {...script, locked: Date.now()}});
  const scenes = [
    ['title', 't3', {text: 'Why ships go the long way', accent: 'long way', picture: {src: 'art:ship'}}, 'The question, beside a ship cut out of a photo'],
    ['map', 't1', {title: 'Around the Cape', places: [{name: 'Singapore', lat: 1.3, lon: 103.8, at: 0.4}, {lat: -8, lon: 80, at: 0.9}, {lat: -36.5, lon: 24, at: 1.3}, {lat: 2, lon: -13, at: 1.7}, {lat: 37, lon: -12, at: 2.1}, {name: 'Rotterdam', lat: 51.9, lon: 4.5, at: 2.5}]}, 'Red yarn from pin to pin on a paper map'],
    ['bars', 't1', {title: 'Nautical miles, roughly', bars: [{label: 'Through Suez', value: 8300}, {label: 'Around the Cape', value: 11800}]}, 'Two strips of paper, one clearly longer'],
    ['quote', 't1', {text: 'Longer, slower, and sometimes still cheaper', picture: {src: 'art:globe'}}, 'The answer as a cutting beside a globe'],
  ].map(([type, track, props, idea], n) => ({id: `c00000${n + 1}`, lines: [lines[n].id], text: lines[n].text, start: n * 4, end: n * 4 + 4, type, track, props, idea, state: 'open', note: '', warn: '', stills: {}}));
  assert.equal(lines.length, 4);
  await a.invoke('save_story', {path: here, name: 'board', data: {made: Date.now(), approved: null, scenes}});
  await button('Home');
  await a.js('location.reload()').catch(() => {});
  await until('the project', async () => (await a.text()).includes(NAME));
  await a.click(NAME);
  await a.click('Storyboard');
  await a.click('Draw them again');
  await until('the pictures', () => a.js(`(() => { const i = [...document.querySelectorAll('.scene-view img')]; return i.length === 4 && i.every((x) => x.naturalWidth > 100); })()`), 240);
  await until('quiet', async () => !(await a.invoke('list_jobs')).some((x) => !x.finished), 120);
  await a.js(`document.querySelector('[data-scene="c000001"]').scrollIntoView()`);
  await shot('storyboard');
  await a.click('Approve all');
  await a.click('Animate and preview');
  await a.click('Make the moving tracks');
  await until('the preview', () => a.js(`!!document.querySelector('.screen .__remotion-player')`), 400);
  await until('the task to end', () => a.js(`!document.querySelector('.film .gate p').innerText.startsWith('You can watch')`), 300);
  const film = JSON.parse(readFileSync(path.join(here, 'tracks', 'film.json'), 'utf8'));
  const frame = Math.round((film.scenes[1].end - 0.4) * 30);
  await a.js(`(() => { const e = document.querySelector('.transport input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, ${frame}); e.dispatchEvent(new Event('input', {bubbles: true})); })()`);
  await sleep(1500);
  await a.js(`(() => { const r = document.querySelector('.screen').getBoundingClientRect(); document.querySelector('.screen').dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: r.left + r.width * 0.44, clientY: r.top + r.height * 0.68})); })()`);
  await a.type('.write-note textarea', 'Let the yarn go a little slower around the Cape');
  await a.js(`document.querySelector('.screen').scrollIntoView({block: 'start'})`);
  await shot('preview');
  await a.click('Cancel', `document.querySelector('.write-note')`).catch(() => {});
  await a.click('Check for flashing');
  await until('the check', () => JSON.parse(readFileSync(path.join(here, 'tracks', 'film.json'), 'utf8')).check, 300);
  await until('the next button', async () => /Approve everything/.test(await a.text()), 60);
  await a.click('Approve everything');
  await a.click('Go to export');
  await until('the export page', async () => (await a.js(`document.querySelector('main h1').innerText`)) === 'Export');
  await until('its choices', async () => /Premiere timeline/.test(await a.text()));
  await shot('export');

  // The recording for Transcribe is the video's own voice.
  const heard = path.join(dir, 'A trip around the Cape.wav');
  execFileSync('ffmpeg', ['-v', 'error', '-i', path.join(here, film.sound), heard]);
  const words = await a.invoke('transcribe_file', {media: heard, language: 'en', names: ''});
  await until('the transcript', async () => (await job(a, words.id)).finished, 300);
  await button('Transcribe');
  await until('the words', () => a.js(`document.querySelectorAll('main audio, main video').length > 0`));
  await shot('transcribe');
  await button('Styles');
  await until('the doors', () => a.js(`document.querySelectorAll('.door').length === 2`));
  await sleep(1500);
  await shot('styles-doors');
  await a.click('Use built-in styles');
  await a.type('.filter input', '3D motion');
  await until('only those', () => a.js(`(() => { const n = document.querySelectorAll('.item').length; return n > 0 && n < 8; })()`));
  await a.js(`document.querySelector('.item').click()`);
  await sleep(4500);
  await shot('styles');
  await button('Animations');
  await until('the elements', () => a.js(`document.querySelectorAll('main video, main canvas, main .element-none, main img').length > 0`));
  await sleep(3500);
  await shot('animations');
  await a.click('What the AI reads');
  await sleep(1500);
  await shot('what-the-ai-reads');
  await button('Voices');
  await until('the voices', async () => /Record my voice/.test(await a.text()));
  await shot('voices');
  await button('Settings');
  await a.click('Rendering');
  await until('its answers', async () => ((await a.text()).match(/Ready/g) ?? []).length >= 3, 60);
  await shot('settings');
  await button('Home');
  await until('this PC', async () => /GB memory/.test(await a.text()));
  await shot('home');
  assert.deepEqual(a.problems, []);
  await a.close().catch(() => {});
  console.log(`Screenshots are in ${out}. Kept in ${dir}`);
  process.exit(0);
}

let a = await launch();
try {
  // First start: it asks for the projects folder, then the check opens by itself.
  await until('the welcome', async () => (await a.text()).includes('Choose your projects folder'));
  await a.shot('0-welcome');
  await assert.rejects(a.invoke('make_sample_project'), /projects folder/);
  await assert.rejects(a.invoke('set_projects_dir', {path: 'projects', moveExisting: false}));
  await a.invoke('set_projects_dir', {path: before, moveExisting: false});
  await a.js('location.reload()').catch(() => {});
  await until('all checks', async () => /Everything VEditor needs is here|to look at/.test(await a.text()), 120);
  console.log((await a.js(`[...document.querySelectorAll('.checks li')].map((l) => l.innerText.replaceAll('\\n', ' | ')).join('\\n')`)));
  assert.equal(await a.js(`document.querySelectorAll('.checks .fit').length`), JSON.parse(readFileSync(path.resolve(engine, '../shared/engines.json'), 'utf8')).engines.length, 'an engine does not say whether it works on this PC');
  await a.shot('1-system-check');
  passed('system check opens on first start');
  if (PICTURES) await pictures();

  // Updates: the makers are asked for real, only winget is a stand-in.
  const row = (name) => `[...document.querySelectorAll('.checks li')].find((l) => l.querySelector('b').innerText === ${JSON.stringify(name)})`;
  assert.match(await a.js(`${row('Node.js')}.innerText`), /Installed/);
  await a.click('Check for updates');
  await until('every answer', async () => /updates? ready/.test(await a.text()) && !/Asking for/.test(await a.text()), 120);
  assert.match(await a.js(`${row('Node.js')}.innerText`), /New: 99\.1/);
  assert.match(await a.js(`${row('Git')}.innerText`), /This is the newest version/);
  assert.match(await a.js(`${row('Kokoro')}.innerText`), /newest version|The maker changed|New:/);
  assert.doesNotMatch(await a.text(), /did not answer/);
  await a.js(`${row('Node.js')}.querySelector('.turn').click()`);
  await until('its place', async () => /node\.exe/.test(await a.js(`${row('Node.js')}.innerText`)));
  await a.shot('1-system-check-updates');
  await a.click('Update', row('Node.js'));
  await a.click('Update', row('FFmpeg'));
  await until('the progress', () => a.js(`!!${row('Node.js')}.querySelector('.bar')`));
  await a.shot('1-system-check-updating');
  await until('the update of Node.js', async () => (await a.invoke('list_jobs')).some((j) => j.title === 'Update Node.js' && j.status === 'done'), 60);
  await until('the reason it failed', async () => /stopped with code 5/.test(await a.js(`${row('FFmpeg')}.innerText`)), 60);
  const asked = readFileSync(path.join(fakes, 'said.txt'), 'utf8');
  assert.match(asked, /upgrade --id OpenJS\.NodeJS --exact --source winget/);
  await until('all checks again', async () => /Everything VEditor needs is here|to look at/.test(await a.text()), 120);
  await a.js(`${row('Remotion')}.querySelector('.turn').click()`);
  await a.click('Repair', row('Remotion'));
  await a.shot('1-system-check-repair');
  await a.click('Not now');
  await assert.rejects(a.invoke('set_up', {id: 'disk', how: 'install'}), /no button/);
  passed('updates asked for, one installed, one that failed says why, repair asks first');
  if (process.argv.includes('--check')) {
    assert.deepEqual(a.problems, []);
    await a.close().catch(() => {});
    console.log(`All passed. Kept in ${dir}`);
    process.exit(0);
  }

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
  assert.ok(!/Style|Voice/.test(await a.js(`document.querySelector('dialog').innerText`)), 'New video still asks for a style or a voice');
  await a.click('9:16 vertical');
  await a.shot('4-new-video');
  await a.click('Create project');
  await until('the brief', () => a.js(`!document.querySelector('dialog') && !!document.querySelector('.brief textarea')`));
  await a.type('.brief .form textarea', 'Calm, for beginners');
  // The style is a card that moves; its picture stands still until it is chosen.
  await until('the cards', () => a.js(`document.querySelectorAll('.look-card img').length >= 6`));
  await a.press('.look-card:not(.add) > button[aria-pressed="false"]');
  await until('a moving card', () => a.js(`document.querySelectorAll('.look-card.on .__remotion-player').length === 1`));
  const styled = await a.js(`document.querySelector('.look-card.on b').innerText`);
  await a.click('Others');
  await a.click('Studio gold');
  await sleep(1500);
  await a.js(`document.querySelector('.brief-part').scrollIntoView()`);
  await a.shot('4a-brief-looks');
  await a.js(`document.querySelectorAll('.brief-part')[1].scrollIntoView()`);
  await a.shot('4a-brief-colours');
  await a.click('Home');
  const file = path.join(before, 'Why 9 16 wins', 'project.json');
  const saved = await until('the save', () => { const p = JSON.parse(readFileSync(file, 'utf8')); return p.direction && p; });
  assert.equal(saved.direction, 'Calm, for beginners');
  assert.deepEqual([saved.mode, saved.formats, saved.name, saved.palette], ['footage', ['16:9', '9:16'], 'Why 9:16 wins?', 'studio-gold']);
  assert.ok(styled && saved.look && saved.look !== 'studio-gold', 'the style went with the colours');
  assert.deepEqual(readdirSync(path.dirname(file)).sort(), ['assets', 'audio', 'notes', 'project.json', 'renders', 'research', 'script', 'sources', 'storyboard', 'tracks', 'versions']);
  passed('project made, edited and saved');

  // A topic has lengths: landscape up to 20 minutes, vertical for a platform.
  await a.click('New video');
  await a.type('dialog input', 'Lengths');
  await a.click('9:16 vertical');
  await a.type('dialog input[type=number]', '25');
  await until('the limit', async () => /Between 0.25 and 20 minutes/.test(await a.text()));
  await a.type('dialog input[type=number]', '12');
  await a.click('YouTube Shorts');
  await a.click('3 min');
  await a.js(`[...document.querySelectorAll('dialog input[type=number]')].pop().id = 'own-length'`);
  await a.type('#own-length', '4');
  await until('the warning', async () => /not as a Short/.test(await a.text()));
  await a.shot('4b-new-video-lengths');
  await a.click('3 min');
  await a.click('Create project');
  await until('the brief of a topic', () => a.js(`!document.querySelector('dialog') && document.querySelector('.brief')?.innerText.includes('Vertical video for')`));
  const timed = JSON.parse(readFileSync(path.join(before, 'Lengths', 'project.json'), 'utf8'));
  assert.deepEqual([timed.minutes, timed.vertical, timed.look, timed.voice], [12, {platform: 'shorts', minutes: 3}, '', '']);
  // Every voice can be heard, and one is chosen.
  await a.press('[aria-label="Play George"]');
  await until('it to play', () => a.js(`!!document.querySelector('[aria-label="Stop George"]')`));
  await a.click('George');
  await until('the voice to be saved', () => JSON.parse(readFileSync(path.join(before, 'Lengths', 'project.json'), 'utf8')).voice === 'bm_george');
  await a.js(`document.querySelectorAll('.brief-part')[2].scrollIntoView()`);
  assert.ok(await a.js(`[...document.querySelectorAll('.clone-card .btn')].map((b) => b.innerText).join()`) === 'Record my voice,Use a recording', 'the Brief does not offer to clone a voice');
  await a.shot('4c-brief-voices');
  await assert.rejects(a.invoke('create_project', {input: {name: 'Long', mode: 'topic', formats: ['16:9'], look: '', voice: '', minutes: 21}}), /20 minutes/);
  await a.invoke('recycle_project', {path: path.join(before, 'Lengths')});
  await a.click('Home');
  await until('home', async () => (await a.text()).includes('This PC'));
  passed('lengths, platforms and voices');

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

  // Transcribe: every word of a file, corrected, then used for animations with its times.
  await a.click('Transcribe');
  await until('the empty page', async () => /Make a word-by-word transcript/.test(await a.text()));
  await a.shot('5e-transcribe-empty');
  const heard = await a.invoke('transcribe_file', {media: take, language: 'en', names: ''});
  await until('the transcript', async () => { const j = await job(a, heard.id); if (j.status === 'failed') throw new Error(j.error); return j.finished; }, 300);
  await until('its lines', () => a.js(`document.querySelectorAll('.lines .said').length >= 5`));
  await a.shot('5f-transcribe');
  await a.js(`document.querySelector('.lines .said').click()`);
  await a.type('.lines textarea', 'Corrected by hand');
  await a.js(`document.querySelector('.lines textarea').blur()`);
  await a.click('Use for animations');
  await until('the new project', async () => (await a.js(`document.querySelector('main h1').innerText`)) === 'Brief', 60);
  const words = path.join(projects, 'my recording & notes', 'script', 'script.json');
  const timed2 = await until('the words in it', () => JSON.parse(readFileSync(words, 'utf8')), 60);
  assert.equal(timed2.timed.kind, 'words');
  assert.match(timed2.sections[0].lines[0].text, /^Corrected by hand/);
  await a.click('Script');
  await until('the script', async () => /a time for every word/.test(await a.text()));
  await a.shot('5g-script-timed');
  // A plain script, pasted.
  await a.click('New video');
  await a.type('dialog input', 'Plain words');
  await a.click('Script or transcript');
  await a.click('Create project');
  await until('its brief', async () => (await a.js(`document.querySelector('main h1').innerText`)) === 'Brief' && /Plain words/.test(await a.text()));
  await a.press('.look-card:not(.add) > button[aria-pressed="false"]');
  await a.click('Go to Script');
  await a.type('.take textarea', 'Kettles are loud at first. Then they go quiet, just before the water boils.');
  await a.click('Use these words');
  await until('what it found', async () => /Found a plain script/.test(await a.text()), 60);
  await a.shot('5h-script-plain');
  // A storyboard written by hand, so no AI is needed: drawn, a picture linked, a note, approved.
  const plain = path.join(projects, 'Plain words');
  const said1 = JSON.parse(readFileSync(path.join(plain, 'script', 'script.json'), 'utf8'));
  const lines = said1.sections.flatMap((s) => s.lines);
  await a.invoke('save_story', {path: plain, name: 'script', data: {...said1, locked: Date.now()}});
  const scene = (id, type, props, n) => ({id, lines: [lines[0].id], text: lines[0].text, start: n * 4, end: n * 4 + 4, type, track: type === 'image' ? 't4b' : 't3', props, idea: 'For the test', state: 'open', note: '', warn: '', stills: {}});
  await a.invoke('save_story', {path: plain, name: 'board', data: {made: Date.now(), approved: null, scenes: [scene('c000001', 'title', {text: 'Why kettles go quiet'}, 0), scene('c000002', 'image', {search: 'steel kettle', caption: 'A kettle'}, 1)]}});
  const pics = path.join(dir, 'my pictures');
  mkdirSync(pics);
  execFileSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=orange:s=1280x720', '-frames:v', '1', path.join(pics, 'kettle.jpg')]);
  const now = (await a.invoke('get_settings')).settings;
  await a.invoke('save_settings', {settings: {...now, mediaDir: pics}});
  await a.click('Home');
  await a.js('location.reload()').catch(() => {});
  await until('the project on the home page', async () => /Plain words/.test(await a.text()));
  await a.click('Plain words');
  await a.click('Storyboard');
  await a.click('Draw them again');
  await until('both pictures', () => a.js(`(() => { const i = [...document.querySelectorAll('.scene-view img')]; return i.length === 2 && i.every((x) => x.naturalWidth > 100); })()`), 180);
  await a.shot('5i-storyboard');
  await a.press('.suggestions.small button');
  await until('the notice', async () => /will be copied into this project/.test(await a.text()));
  await a.shot('5j-link-file');
  await a.click('Copy and link');
  const board = () => JSON.parse(readFileSync(path.join(plain, 'storyboard', 'board.json'), 'utf8'));
  await until('the picture in the scene', () => board().scenes[1].props.src && board().scenes[1].stills['16:9'], 180);
  assert.ok(existsSync(path.join(pics, 'kettle.jpg')) && existsSync(path.join(plain, board().scenes[1].props.src)));
  await until('Change it to be free again', () => a.js(`(() => { const b = document.querySelector('.scene').querySelectorAll('footer .btn')[1]; if (b.disabled) return false; b.click(); return true; })()`));
  await a.type('.scene footer ~ textarea, .scene-words > textarea', 'Shorter');
  await until('the button for it', async () => /Change it with/.test(await a.text()));
  await a.click('Remove the note');
  // The camera of the picture, then a scene with several pictures, one of them linked.
  await a.click('Camera');
  await until('the picture in the dialog', () => a.js(`document.querySelector('dialog .focus img')?.naturalWidth > 100`));
  await a.js(`(() => { const e = document.querySelector('dialog .focus'), r = e.getBoundingClientRect(); e.dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: r.left + r.width * 0.7, clientY: r.top + r.height * 0.4})); })()`);
  await a.pick('dialog select', 'closer');
  await a.js(`[...document.querySelectorAll('dialog select')][1].id = 'mark'`);
  await a.pick('#mark', 'circle');
  await a.shot('5j-camera');
  await a.click('Use this');
  await until('the camera', () => { const p = board().scenes[1].props; return p.move === 'closer' && p.mark === 'circle' && Math.abs(p.focus[0] - 0.7) < 0.01 && p.size[0] === 1280 && p; });
  await until('it drawn', () => a.js(`(() => { const b = [...document.querySelectorAll('.finder .btn')].find((x) => x.innerText.trim() === 'Camera'); return !!b && !b.disabled; })()`), 180);
  await a.click('Home');
  // The drawing starts a moment after the dialog closes, so it has to be quiet for a while.
  let quiet = 0;
  await until('its drawing to end', async () => (quiet = (await a.invoke('list_jobs')).some((x) => !x.finished) ? 0 : quiet + 1) > 12, 180);
  const several = board();
  const pic = several.scenes[1].props;
  several.scenes.push({...several.scenes[1], id: 'c000003', type: 'gallery', start: 8, end: 12, props: {pictures: [{search: 'steel kettle', caption: 'One'}, {search: 'old kettle', caption: 'Two'}]}, stills: {}}, ...(process.argv.includes('--claude') ? [{...several.scenes[1], id: 'c000004', type: 'page', start: 12, end: 16, props: {url: 'https://example.com/', find: 'for use in', caption: 'The page itself'}, stills: {}}] : []));
  await a.invoke('save_story', {path: plain, name: 'board', data: several});
  await a.click('Plain words');
  await a.click('Storyboard');
  await a.click('Draw them again');
  await until('all pictures', () => board().scenes.every((s) => s.stills?.['16:9']), 180);
  // The last picture is in the file a moment before its task ends, and nothing can be saved until then.
  await until('the drawing to end', async () => !(await a.invoke('list_jobs')).some((x) => !x.finished), 60);
  await until('the second place', () => a.js(`(() => { const e = document.querySelector('[data-place="c000003/pictures.1"]'); const b = e && [...e.querySelectorAll('.suggestions button')].find((x) => /In this project/.test(x.innerText)); if (!b) return false; b.click(); return true; })()`));
  await until('the picture in the second place', () => board().scenes[2].props.pictures[1].src === pic.src && !board().scenes[2].props.pictures[0].src);
  await until('it drawn', () => a.js(`![...document.querySelectorAll('.finder .btn')].some((b) => b.disabled)`), 180);
  if (process.argv.includes('--claude')) {
    await a.click('Take the picture');
    await until('the page with its words', () => board().scenes[3].props.found?.length === 1 && board().scenes[3].props.src, 120);
    await until('it drawn', () => a.js(`![...document.querySelectorAll('.finder .btn')].some((b) => b.disabled)`), 180);
  }
  await a.js(`document.querySelector('[data-scene="c000003"]').scrollIntoView()`);
  await a.shot('5j-several-pictures');
  await a.click('Approve all');
  await until('the approval', () => board().approved && board().scenes.every((s) => s.state === 'approved'));
  await a.shot('5k-storyboard-approved');
  // It moves: a voice reads it, then notes, name titles, subtitles, the voice itself and every version back again.
  const tracksOf = () => JSON.parse(readFileSync(path.join(plain, 'tracks', 'film.json'), 'utf8'));
  const tabOf = (name) => until(name, () => a.js(`(() => { const b = [...document.querySelectorAll('.film [role=tab]')].find((x) => x.innerText.startsWith(${JSON.stringify(name)})); b?.click(); return !!b; })()`));
  const free = () => until('the task to end', () => a.js(`!document.querySelector('.film .gate p').innerText.startsWith('You can watch')`), 300);
  await a.click('Brief');
  await a.click('George');
  await until('the voice', () => JSON.parse(readFileSync(path.join(plain, 'project.json'), 'utf8')).voice === 'bm_george');
  await a.click('Off'); // no sounds of its own while the tracks are made: choosing them asks the AI
  await until('no sound effects', () => JSON.parse(readFileSync(path.join(plain, 'project.json'), 'utf8')).sfx === 'off');
  await a.js(`[...document.querySelectorAll('h2')].find((h) => h.innerText === 'Sound effects').scrollIntoView()`);
  await a.shot('5l-brief-sounds');
  await a.click('Storyboard');
  await a.click('Animate and preview');
  await a.click('Make the moving tracks');
  await until('the preview', () => a.js(`!!document.querySelector('.screen .__remotion-player')`), 300);
  await free();
  const first = tracksOf();
  assert.ok(first.version === 1 && first.sound && first.lines.every((l) => l.take) && first.words.length >= 10, 'no voice in the tracks');
  await a.press('.transport button');
  await until('it to play', () => a.js(`Number(document.querySelector('.transport input').value) > 20`));
  await a.press('.transport button');
  await a.shot('5m-animate');
  await a.js(`(() => { const r = document.querySelector('.screen').getBoundingClientRect(); document.querySelector('.screen').dispatchEvent(new MouseEvent('click', {bubbles: true, clientX: r.left + r.width * 0.3, clientY: r.top + r.height * 0.6})); })()`);
  await a.type('.write-note textarea', 'Make this title blue');
  await a.shot('5n-note');
  await a.click('Add the note');
  const note = await until('the note', () => tracksOf().notes[0]);
  assert.ok(note.text === 'Make this title blue' && note.scene && Math.abs(note.spot[0] - 0.3) < 0.01 && Math.abs(note.spot[1] - 0.6) < 0.01, JSON.stringify(note));
  if (process.argv.includes('--claude')) {
    await a.click('Change it with Claude');
    await until('the change', () => tracksOf().notes[0].state !== 'open', 300);
    await free();
    const second = tracksOf();
    assert.deepEqual([second.version, second.notes[0].state], [2, 'applied']);
    assert.match(second.scenes.find((s) => s.id === note.scene).props.colours?.text ?? '', /^#/);
    await a.shot('5n-blue');
    assert.deepEqual(second.scenes.filter((s) => s.id !== note.scene), first.scenes.filter((s) => s.id !== note.scene), 'another scene changed');
    await a.click('Undo');
    await until('the first version', () => tracksOf().version === 1 && tracksOf().notes[0].state === 'undone');
    await tabOf('Notes');
    await a.shot('5o-undone');
  } else await (tabOf('Notes').then(() => a.press('[aria-label="Remove this note"]')));
  await until('no open note', () => !tracksOf().notes.some((n) => n.state === 'open'));
  await tabOf('Voice');
  await a.js(`(() => { const r = document.querySelector('.slider input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, '1.25'); r.dispatchEvent(new Event('input', {bubbles: true})); })()`);
  await a.click('Use these');
  const faster = await until('the faster voice', () => { const f = tracksOf(); return f.voice.speed === 1.25 && f; }, 120);
  await free();
  assert.ok(faster.lines.at(-1).end < first.lines.at(-1).end - 0.5 && faster.scenes[1].start < first.scenes[1].start + 0.01, 'the graphics did not follow the voice');
  await a.shot('5p-voice');
  // One line of its own: slower, with a pause before it and a word that is stressed.
  await a.press(`.film-lines li:nth-child(2) .icon-btn`);
  await a.js(`document.querySelector('.stress button').click()`);
  const slide = (n, v) => a.js(`(() => { const r = document.querySelectorAll('dialog .slider input')[${n}]; Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, '${v}'); r.dispatchEvent(new Event('input', {bubbles: true})); })()`);
  await slide(0, 0.8);
  await slide(2, 0.6);
  await a.shot('5p-line');
  await a.click('Use this');
  const single = await until('the line of its own', () => { const f = tracksOf(); return f.lines[1].say && f; }, 120);
  await free();
  assert.deepEqual(single.lines[1].say, {speed: 0.8, before: 0.6, strong: [0]});
  const long = (f, i) => f.lines[i].end - f.lines[i].start;
  assert.ok(Math.abs(long(single, 1) / long(faster, 1) - 1.25) < 0.05 && Math.abs(long(single, 0) - long(faster, 0)) < 0.05, `the wrong line changed: ${long(single, 1)} ${long(faster, 1)}`);
  assert.ok(Math.abs(single.lines[1].start - single.lines[0].end - (faster.lines[1].start - faster.lines[0].end) - 0.6) < 0.05, 'the pause is not there');
  // Music with a beat of 120, lower under the voice, sounds, and the cuts on the beat.
  const music = path.join(dir, 'music');
  mkdirSync(music, {recursive: true});
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'aevalsrc=0.7*sin(2*PI*110*t)*exp(-mod(t\\,0.5)*30):d=40', path.join(music, 'Steady beat.wav')]);
  await a.invoke('save_settings', {settings: {...now, mediaDir: pics, musicDir: music}});
  await tabOf('Music and sounds');
  await a.click('Choose music');
  await until('his music', () => a.js(`document.querySelector('.sound-files li span')?.innerText === 'Steady beat.wav'`));
  await a.shot('5p-music');
  await a.js(`document.querySelector('.sound-files .link').click()`);
  const tune = await until('the music', () => tracksOf().music, 120);
  await free();
  assert.ok(Math.abs(tune.bpm - 120) < 0.1 && existsSync(path.join(plain, tune.file)) && existsSync(path.join(music, 'Steady beat.wav')), JSON.stringify({...tune, beats: 0}));
  await a.click('On their own track');
  await until('the sounds to be on', () => JSON.parse(readFileSync(path.join(plain, 'project.json'), 'utf8')).sfx === 'track');
  if (process.argv.includes('--claude')) await a.click('Suggest sounds');
  else await a.invoke('run_story', {path: plain, step: 'sounds', cut: 'main', ask: {suggest: true, simple: true}});
  await until('the suggestion', () => /suggested|made for the scenes/.test(tracksOf().why), 240);
  await free();
  await a.click('Add one at this moment');
  await a.js(`document.querySelector('dialog .film-lines .link').click()`);
  await until('his own sound', () => tracksOf().effects.some((e) => e.name === 'Whoosh' && !e.suggested), 120);
  await free();
  if (await a.js(`[...document.querySelectorAll('.link')].some((b) => b.innerText === 'Put the cuts on the beat')`)) {
    await a.click('Put the cuts on the beat');
    await until('the cuts', () => /on the beat/.test(tracksOf().why), 120);
    await free();
  }
  for (const s of tracksOf().scenes.slice(1)) assert.ok(Math.abs(s.start * 2 - Math.round(s.start * 2)) < 0.06, `a cut at ${s.start} is off the beat`);
  await a.press('.transport button');
  await sleep(2500);
  await a.press('.transport button');
  await a.shot('5p-sounds');
  await tabOf('Name titles');
  await a.click('Add one at this moment');
  await a.type('.name-title input', 'Sam Reed');
  await until('the name', () => tracksOf().names[0]?.name === 'Sam Reed');
  await a.shot('5q-names');
  await tabOf('Subtitles');
  await a.type('.stage-side .field input', 'Kettels');
  await until('the word that looks like it', async () => /did you mean Kettels/.test(await a.text()));
  await a.click('Correct it');
  await until('the correction', () => tracksOf().words[0].word === 'Kettels' && /^Kettels/.test(tracksOf().lines[0].shown));
  await a.shot('5r-subtitles');
  await tabOf('Everything');
  await a.click('Check for flashing');
  await until('the check', () => tracksOf().check, 300);
  await free();
  assert.deepEqual(tracksOf().check.flashes, []);
  await a.click('Approve everything');
  await a.click('Go to export');
  await until('the export page', async () => (await a.js(`document.querySelector('main h1').innerText`)) === 'Export');
  assert.ok(['t3', 't4b', 't5', 'sounds', 'names', 'captions'].every((t) => tracksOf().approved[t]), JSON.stringify(tracksOf().approved));
  // The whole video, the titles on their own with a transparent background, and a Premiere timeline.
  await a.js(`document.querySelector('[role=switch][aria-label="Premiere timeline"]').click()`);
  await a.click('Titles');
  await a.shot('5s-export');
  await a.js(`document.querySelector('.gate .btn.main').click()`);
  const exportsOf = () => { try { return JSON.parse(readFileSync(path.join(plain, 'renders', 'exports.json'), 'utf8')); } catch { return []; } };
  await until('the export', async () => {
    const j = (await a.invoke('list_jobs')).findLast((x) => x.kind === 'story-export');
    if (j?.status === 'failed') throw new Error(j.error);
    return exportsOf().length === 1;
  }, 900);
  await until('the page to be free', () => a.js(`!document.querySelector('.gate .btn.main').disabled`), 60);
  const made = exportsOf()[0];
  for (const what of ['video', 't3', 'premiere', 'words']) assert.ok(made.files.some((f) => f.what === what && existsSync(path.join(made.folder, f.file))), what);
  for (const f of ['Sound.wav', 'Music.wav', 'Sound effects.wav']) assert.ok(Math.abs(probe(path.join(made.folder, 'Premiere', f)) - tracksOf().duration) < 0.05, f);
  assert.deepEqual(made.flashes, []);
  await until('the finished video', () => a.js(`(() => { const v = document.querySelector('.export video'); return v?.readyState >= 1 && Math.abs(v.duration - ${tracksOf().duration}) < 0.2; })()`));
  await a.shot('5t-exported');
  await a.invoke('save_settings', {settings: {...now}});
  // Research, with facts written here: ticking one off takes the approval back.
  await a.click('New video');
  await a.type('dialog input', 'Facts');
  await a.click('Create project');
  await until('the brief', async () => /Why|Facts/.test(await a.js(`document.querySelector('main .page-head').innerText`)) && (await a.js(`document.querySelector('main h1').innerText`)) === 'Brief');
  const facts = path.join(projects, 'Facts');
  const fact = (id, claim) => ({id, claim, number: '', kind: 'measured', source: 'A page', publisher: 'A publisher', url: 'https://example.com', date: '2026', note: '', his: false, use: true});
  await a.invoke('save_story', {path: facts, name: 'research', data: {made: 1, summary: 'In short', facts: [fact('f1', 'The first fact'), fact('f2', 'The second fact')], hooks: ['An opening line'], hook: null, metaphor: 'Like a crowd', useMetaphor: true, outline: [{name: 'Start', seconds: 10, points: ['One'], facts: ['f1']}], gaps: ['What is missing'], approved: 5}});
  await a.click('Home');
  await a.click('Facts');
  await a.click('Research');
  await until('the facts', () => a.js(`document.querySelectorAll('.facts li').length === 2`));
  await a.js(`document.querySelector('.facts input[type=checkbox]').click()`);
  await until('it saved', () => { const r = JSON.parse(readFileSync(path.join(facts, 'research', 'research.json'), 'utf8')); return !r.facts[0].use && r.approved === null; });
  await a.shot('5l-research');
  for (const d of ['Facts', 'Plain words', 'my recording & notes']) await a.invoke('recycle_project', {path: path.join(projects, d)});
  await a.click('Home');
  passed('transcript corrected and used, script pasted, pictures drawn and linked, storyboard approved, then moving: voice, note, name title, subtitles, flash check');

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
  await a.click('Styles');
  await until('the styles', () => a.js(`document.querySelectorAll('.item').length >= 48`));
  await a.shot('6c-styles');
  await a.type('.filter input', 'kurzgesagt');
  await until('only those', () => a.js(`(() => { const n = document.querySelectorAll('.item').length; return n > 0 && n < 8; })()`));
  await a.click('Colours and fonts');
  await until('the sets', () => a.js(`(() => { const i = [...document.querySelectorAll('.item')].find((i) => i.innerText.startsWith('Paper red')); i?.click(); return !!i; })()`));
  await a.shot('6c-sets');
  // Change a built-in look, take it back, then keep a changed one as his own.
  const saves = path.join(projects, '_VEditor', 'looks');
  const look = (id) => JSON.parse(readFileSync(path.join(saves, id, 'look.json'), 'utf8'));
  await a.click('Edit');
  await a.type('[aria-label="Primary hex code"]', '#12AB34');
  await a.press('[aria-label="Restore Primary"]');
  await a.type('[aria-label="Primary hex code"]', '#12AB34');
  await a.click('Save changes');
  await until('the change', () => look('paper-red').theme.colors.primary === '#12AB34');
  await until('it on the page', async () => (await a.text()).includes('#12AB34') && /changed by you/.test(await a.text()));
  await a.click('Edit');
  await a.click('Restore the original');
  await a.click('Restore');
  await until('the original', async () => !(await a.text()).includes('#12AB34') && !existsSync(path.join(saves, 'paper-red')));
  await a.click('Styles', "document.querySelector('main')");
  await a.js(`(() => { const i = document.querySelector('.filter input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ''); i.dispatchEvent(new Event('input', {bubbles: true})); })()`);
  await a.click('Make your own style');
  await a.type('dialog input', 'Test look');
  await a.pick('dialog .parts select', await a.js(`[...document.querySelector('dialog .parts select').options].pop().value`));
  await a.shot('6c-style-editor');
  await a.click('Colours');
  await a.type('[aria-label="Paste several hex codes"]', '#ff7a00 22c55e, #38BDF8');
  await a.click('Fonts');
  await a.click('2');
  await until('the preview', () => a.js(`!!document.querySelector('.look-live .__remotion-player')`));
  await sleep(1200);
  await a.click('9:16');
  await a.shot('6c-look-editor');
  await a.click('Save style');
  await until('the new look', () => look('my-test-look').theme);
  assert.deepEqual([look('my-test-look').colors.primary, look('my-test-look').colors.secondary, look('my-test-look').theme.colors.alt, look('my-test-look').fonts.count, look('my-test-look').kind], ['#FF7A00', '#22C55E', '#38BDF8', 2, 'style']);
  assert.ok(look('my-test-look').parts.backdrop, 'the parts are not saved');
  await until('it in the list', () => a.js(`document.querySelector('.item .item-text')?.innerText.startsWith('Test look')`));
  await sleep(800);
  await a.shot('6c-looks-own');
  await a.click('Use for new videos');
  await until('the default style', () => JSON.parse(readFileSync(path.join(home, 'settings.json'), 'utf8')).defaultLook === 'my-test-look');
  await a.click('Voices');
  await a.click('Hear it');
  await until('the voice', async () => (await a.text()).includes('Stop'));
  // The optional engine is offered right here. It is not pressed: that would download it.
  await until('the install button', () => a.js(`[...document.querySelectorAll('.offer .btn')].some((b) => b.innerText === 'Install' && !b.disabled)`));
  await a.shot('6d-voices');
  // Clone a voice: record three phrases, make it, hear it, rename it, delete it.
  await a.click('Record my voice');
  await a.type('dialog input', 'Pretend George');
  // The phrases are there in Urdu too, and English is asked for again before recording.
  await a.click('Urdu');
  await until('Urdu phrases', () => a.js(`/[\u0600-\u06ff]{3}/.test(document.querySelector('.read-this').innerText)`));
  await a.shot('6e-clone-urdu');
  await a.click('English');
  await until('English phrases', () => a.js(`/^[A-Z]/.test(document.querySelector('.read-this').innerText)`));
  let opened;
  for (const [i, end] of said.entries()) {
    await a.click('Record');
    opened ??= Date.now();
    if (i === 0) await a.shot('6f-clone');
    await sleep(opened + (end + 0.8) * 1000 - Date.now());
    await a.click('Stop');
    await until('the take', () => a.js(`document.querySelectorAll('.dots .done').length === ${i + 1}`));
    if (i < said.length - 1) await a.click('Next phrase');
  }
  await a.js(`document.querySelector('dialog .check-line input').click()`);
  await a.click('Make the voice');
  await until('the cloned voice', async () => /is ready. Have a listen/.test(await a.text()), 240);
  const clone = path.join(projects, '_VEditor', 'my-voices', 'my-pretend-george');
  assert.ok(probe(path.join(clone, 'ref.wav')) > 9 && probe(path.join(clone, 'test.wav')) > 3);
  await a.shot('6g-clone-ready');
  await a.click('Use this voice');
  await until('it in the list', () => a.js(`document.querySelector('.item.on')?.innerText.startsWith('Pretend George')`));
  await a.click('Name and notes');
  await a.type('.voice-edit input', 'Second George');
  await a.type('.voice-edit textarea', 'Only for tests');
  await a.click('Save');
  await until('the new name', () => a.js(`document.querySelector('.item.on')?.innerText.startsWith('Second George')`));
  await a.type('[aria-label="Test sentence"]', 'The kettle goes quiet just before it boils.');
  const sound = readFileSync(path.join(clone, 'test.wav'));
  await a.click('Say it');
  await until('the new sample', () => !sound.equals(readFileSync(path.join(clone, 'test.wav'))), 180);
  await until('it to say so', async () => /Press Hear it to listen/.test(await a.text()));
  await a.shot('6h-own-voice');
  // A way of speaking: heard in this voice, recorded for it, then heard again from that recording.
  const ways = path.join(projects, '_VEditor', 'voices', 'ways');
  const samples = () => (existsSync(ways) ? readdirSync(ways).filter((f) => f.startsWith('my-pretend-george-calm-')) : []);
  await a.press('[aria-label="Hear Calm"]');
  await until('calm in this voice', () => samples().length === 1 && a.js(`!!document.querySelector('[aria-label="Stop Calm"]')`), 180);
  await a.js(`document.querySelector('.voice-list.ways').scrollIntoView({block: 'center'})`);
  await a.shot('6i-ways');
  await a.press('[aria-label="Record Calm yourself"]');
  await until('what to read', () => a.js(`document.querySelector('dialog[open] .read-this')?.innerText.length > 40`));
  await a.shot('6j-way-record');
  await a.click('Close');
  const way = await a.invoke('record_way', {voice: 'my-pretend-george', way: 'calm', label: 'Calm', part: {file: path.join(clone, 'ref.wav'), text: '', language: 'English'}});
  await until('the recording of the way', async () => { const x = await job(a, way.id); if (x.status === 'failed') throw new Error(x.error); return x.finished; }, 180);
  assert.ok(existsSync(path.join(clone, 'ways', 'calm.wav')) && readFileSync(path.join(clone, 'ways', 'calm.txt'), 'utf8').length > 20);
  await until('its mark', () => a.js(`!!document.querySelector('[aria-label="Record Calm yourself"].has')`));
  const fresh = await a.invoke('hear_way', {voice: 'my-pretend-george', way: {id: 'calm', label: 'Calm', speed: 0.92, pitch: 0, gap: 0.5, lively: 0.3}, urdu: false});
  assert.ok(fresh.job && !fresh.file, 'the new recording was not used');
  await a.invoke('cancel_job', {id: fresh.job.id});
  await assert.rejects(a.invoke('hear_way', {voice: '../x', way: null, urdu: false}), /voice first/);
  // A copy, and the voice as a file and back.
  await a.click('Duplicate');
  await until('the copy', () => readdirSync(path.dirname(clone)).length === 2);
  const zip = path.join(dir, 'voice.zip');
  const ended = async (j) => until(j.title, async () => { const x = await job(a, j.id); return x.finished && x; }, 120);
  assert.equal((await ended(await a.invoke('export_voice', {id: 'my-pretend-george', to: zip}))).status, 'done');
  const back = await ended(await a.invoke('import_voice', {file: zip}));
  assert.equal(back.status, 'done', back.error);
  await until('all three', () => readdirSync(path.dirname(clone)).length === 3);
  for (const d of readdirSync(path.dirname(clone))) if (d !== 'my-pretend-george') await a.invoke('recycle_voice', {id: d});
  await a.js(`[...document.querySelectorAll('.item')].find((i) => i.innerText.startsWith('Second George')).click()`);
  await a.click('Delete');
  await a.js(`[...document.querySelectorAll('dialog[open] .btn')].find((b) => b.innerText === 'Delete').click()`);
  await until('it to go', () => !existsSync(clone));
  passed('a voice recorded, cloned, renamed, tested, copied, saved as a file and deleted');
  await a.click('Media');
  await until('a finished video', () => a.js(`document.querySelector('main video')?.duration > 29`));
  await a.shot('6e-media');
  passed('styles, colours and fonts, voices and media');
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
  // Nothing here is downloaded: it only has to say what each engine is and whether it fits.
  await a.click('Optional engines');
  await until('the optional engines', async () => /Kokoro \(CPU\)/.test(await a.text()), 60);
  assert.equal(await a.js(`[...document.querySelectorAll('.engine footer .btn')].filter((b) => b.innerText === 'Install' && !b.disabled).length`), 4);
  await assert.rejects(a.invoke('install_engine', {id: 'kokoro', agreed: false}), /not an optional one/);
  await a.shot('9e-optional-engines');
  await a.click('Models');
  await until('the models', async () => /Works well on this PC/.test(await a.text()), 60);
  assert.equal(await a.js(`document.querySelector('[role=switch][aria-label="Offline mode"], input[aria-label="Offline mode"]')?.matches(':checked, [aria-checked=true]')`), true);
  await a.shot('9f-models');
  const kept = (await a.invoke('get_settings')).settings;
  mkdirSync(path.join(dir, 'no models'), {recursive: true});
  await a.invoke('save_settings', {settings: {...kept, modelsDir: path.join(dir, 'no models'), offline: true}});
  await a.invoke('make_test_video');
  await a.js(`document.querySelector('aside button.tasks').click()`);
  await until('the missing model', async () => /This model isn't installed on this PC: Kokoro/.test(await a.text()), 90);
  await until('its install button', () => a.js(`[...document.querySelectorAll('dialog .offer .btn')].some((b) => b.innerText === 'Install' && !b.disabled)`));
  await a.shot('9g-missing-model');
  await a.click('Close');
  // Urdu without its model: the rules come first, nothing is loaded before they are ticked, and there is a way back.
  const anew = async () => { await a.js(`location.reload()`); await sleep(1000); await until('the app again', () => a.js(`!!document.querySelector('aside button.tasks')`)); };
  await anew();
  await a.click('New video');
  await a.click('Urdu');
  await until('the rules', async () => /Not for commercial, paid, client or monetized videos/.test(await a.text()) && /Only clone your own voice/.test(await a.text()));
  const load = `[...document.querySelectorAll('dialog[open] .btn')].find((b) => b.innerText.trim() === 'I understand, download')`;
  assert.equal(await a.js(`${load}.disabled`), true);
  await a.press('.check-line input');
  await until('it can be downloaded', () => a.js(`!${load}.disabled`), 60);
  await a.shot('9i-urdu-model');
  await a.click('Choose another language');
  await until('the form again', () => a.js(`document.querySelectorAll('dialog[open]').length === 1`));
  await a.click('Cancel');
  await assert.rejects(a.invoke('install_engine', {id: 'omnivoice', agreed: false}), /rules/i);
  await a.invoke('save_settings', {settings: kept});
  await anew();
  await a.click('Settings');
  assert.ok(!existsSync(path.join(dir, 'no models', 'hub')) && !existsSync(path.join(dir, 'no models', 'veditor-engines')));
  passed('offline mode: a missing model is named, with its Install button, and nothing is downloaded');
  await a.click('AI provider');
  await until('both cards', () => a.js(`document.querySelectorAll('.provider').length === 2 && ![...document.querySelectorAll('.provider')].some((p) => /Looking/.test(p.innerText))`), 60);
  await a.shot('9h-ai-provider');
  await a.click('Folders');
  await until('the folders', async () => (await a.text()).includes(projects));
  await a.shot('9a-settings-folders');
  // Clean up: only the cancelled test project goes. Its finished twin and the real project stay.
  await a.click('Storage');
  await until('the sizes', async () => /Test projects/.test(await a.text()));
  await until('the test project in the list', () => a.js(`(() => { const t = document.querySelector('.tick[title=${JSON.stringify(sample.project).replaceAll('\\', '\\\\')}] input'); t?.click(); return !!t; })()`));
  await until('the size of the models', async () => /Models on this PC[\s\S]*GB in all/.test(await a.text()), 60);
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
