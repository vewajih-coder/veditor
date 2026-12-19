// A picture of one web page, with where some words are on it. Uses the browser that came with Remotion, with an empty profile.
//   node page-shot.mjs '{"url": "...", "find": "words on the page", "out": "page.jpg"}'
// It reads like any visitor: no sign-in, nothing is clicked or accepted. A page that says no stays a no.
import {spawn} from 'node:child_process';
import {existsSync, globSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const {url, find = '', out} = JSON.parse(process.argv[2]);
const fail = (why) => { console.error(why); process.exitCode = 1; };
const exe = globSync('node_modules/.remotion/chrome-headless-shell/**/chrome-headless-shell{,.exe}', {cwd: import.meta.dirname}).map((f) => path.join(import.meta.dirname, f)).find((f) => existsSync(f) && /shell(\.exe)?$/.test(f));
if (!exe) { fail('The browser that draws the videos is missing. Make the test video in System check once, then try again.'); process.exit(); }

const W = 1280, TALL = 4600;
const profile = mkdtempSync(path.join(tmpdir(), 'studio-page-'));
const browser = spawn(exe, ['--headless', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--hide-scrollbars', '--mute-audio', '--no-first-run', 'about:blank'], {stdio: ['ignore', 'ignore', 'pipe']});
try {
  const address = await new Promise((ok, no) => {
    let said = '';
    browser.stderr.on('data', (d) => { said += d; const m = said.match(/listening on (ws:\S+)/); if (m) ok(m[1]); });
    browser.on('exit', () => no(new Error('The browser did not start.')));
  });
  const ws = new WebSocket(address);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('The browser did not answer.')); });
  let n = 0;
  const waiting = new Map(), events = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { waiting.get(d.id)?.(d); waiting.delete(d.id); } else events.get(d.method)?.(d.params); };
  let sessionId;
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++n, (d) => (d.error ? no(new Error(d.error.message)) : ok(d.result))); ws.send(JSON.stringify({id: n, method, params, ...(sessionId ? {sessionId} : {})})); });
  await send('Browser.setDownloadBehavior', {behavior: 'deny'});
  const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
  ({sessionId} = await send('Target.attachToTarget', {targetId, flatten: true}));
  await Promise.all([send('Page.enable'), send('Network.enable'), send('Emulation.setDeviceMetricsOverride', {width: W, height: 900, deviceScaleFactor: 1.5, mobile: false})]);
  let status = 0;
  events.set('Network.responseReceived', (e) => { if (e.type === 'Document' && e.frameId === targetId) status = e.response.status; });
  const loaded = new Promise((ok) => events.set('Page.loadEventFired', ok));
  const went = await send('Page.navigate', {url});
  if (went.errorText) throw new Error(`The page could not be opened (${went.errorText.replace('net::', '')}).`);
  await Promise.race([loaded, new Promise((r) => setTimeout(r, 25000))]);
  if (status >= 400) throw new Error(`The page does not let a program in (it answered ${status}). Open it yourself, take a screenshot and link that file.`);
  const js = async (f, ...args) => { const r = await send('Runtime.evaluate', {expression: `(${f})(${args.map((a) => JSON.stringify(a)).join(',')})`, awaitPromise: true, returnByValue: true}); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? 'The page could not be read.'); return r.result.value; };
  // Pictures that only load when they come into view, then back up.
  await js(async (tall) => { for (let y = 0; y < Math.min(document.documentElement.scrollHeight, tall); y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } scrollTo(0, 0); await new Promise((r) => setTimeout(r, 900)); }, TALL * 2);
  const page = await js((want) => {
    // A cookie bar would cover the words. It is only left out of the picture; nothing is accepted.
    for (const e of document.querySelectorAll('body *')) { const p = getComputedStyle(e).position; if ((p === 'fixed' || p === 'sticky') && /cookie|consent/i.test(e.id + e.className + (e.innerText ?? '').slice(0, 600))) e.style.setProperty('display', 'none', 'important'); }
    const plain = (s) => s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    let text = '';
    const at = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walk.nextNode()) {
      const node = walk.currentNode, box = node.parentElement;
      if (!box || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(box.tagName) || !box.getClientRects().length) continue;
      for (let i = 0; i < node.data.length; i++) {
        const c = node.data[i];
        if (/\s/.test(c)) { if (text.endsWith(' ') || !text) continue; text += ' '; } else text += plain(c);
        at.push([node, i]);
      }
      if (!/^(A|B|I|EM|STRONG|SPAN|SUP|SUB|MARK|CODE)$/.test(box.tagName) && !text.endsWith(' ')) { text += ' '; at.push([node, Math.max(0, node.data.length - 1)]); }
    }
    const words = plain(want).replace(/\s+/g, ' ').trim(), i = words ? text.indexOf(words) : -1;
    const rows = [];
    if (i >= 0) {
      const r = document.createRange();
      r.setStart(...at[i]);
      r.setEnd(at[i + words.length - 1][0], at[i + words.length - 1][1] + 1);
      for (const b of r.getClientRects()) {
        if (b.width < 2 || b.height < 4) continue;
        const row = rows.find((x) => Math.abs(x.y + x.h / 2 - b.y - b.height / 2) < b.height / 2);
        if (!row) rows.push({x: b.x, y: b.y, w: b.width, h: b.height});
        else { const x = Math.min(row.x, b.x), y = Math.min(row.y, b.y); row.w = Math.max(row.x + row.w, b.right) - x; row.h = Math.max(row.y + row.h, b.bottom) - y; row.x = x; row.y = y; }
      }
    }
    return {high: Math.max(document.documentElement.scrollHeight, 900), rows: rows.slice(0, 8), title: document.title};
  }, find);
  // Words far down: the picture starts a little above them.
  const top = page.rows.length ? Math.max(0, Math.min(page.rows[0].y - TALL * 0.6, page.high - TALL)) : 0;
  const high = Math.min(TALL, page.high - top);
  const shot = await send('Page.captureScreenshot', {format: 'jpeg', quality: 88, captureBeyondViewport: true, clip: {x: 0, y: top, width: W, height: high, scale: 1}});
  writeFileSync(out, Buffer.from(shot.data, 'base64'));
  const round = (v) => Math.round(v * 1e5) / 1e5;
  console.log(JSON.stringify({size: [Math.round(W * 1.5), Math.round(high * 1.5)], title: page.title, found: page.rows.map((r) => [round(r.x / W), round((r.y - top) / high), round(r.w / W), round(r.h / high)])}));
  ws.close();
} catch (e) {
  fail(e.message);
} finally {
  const gone = new Promise((r) => browser.once('exit', r));
  browser.kill();
  if (browser.exitCode === null && browser.signalCode === null) await gone;
  try { rmSync(profile, {recursive: true, force: true, maxRetries: 5}); } catch { /* Windows may hold on to it for a moment */ }
}
