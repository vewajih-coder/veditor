// Renders one composition and reports progress to the app as "@@{json}" lines.
// node render.mjs '{"composition","props","public","out","scale","concurrency","videoBitrate","span":[a,b],"thumb"}'
// node render.mjs '{"videos","public","span"}'   videos: a json file, [{"composition","props","out","range":[a,b],"alpha":"prores"|"webm"|null,"videoBitrate"}]
// node render.mjs '{"stills","public","span"}'   stills: a json file, [{"composition","props":{},"frame","out","scale"}]
import './this-pc.mjs';
import {createHash} from 'node:crypto';
import {copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';

const job = JSON.parse(process.argv[2]);
const here = path.dirname(fileURLToPath(import.meta.url));
const [a, b] = job.span ?? [0, 1];
const say = (p, stage) => console.log('@@' + JSON.stringify({progress: Number((a + (b - a) * p).toFixed(4)), stage}));

const files = (dir, rel = '') => readdirSync(path.join(dir, rel), {withFileTypes: true}).flatMap((e) => {
  const p = path.join(rel, e.name);
  return e.isDirectory() ? files(dir, p) : [p];
});
/** The same file under a second name, so footage is not copied again for every render. Copies when the drive differs. */
const link = (from, to) => {
  for (const f of files(from)) {
    const dest = path.join(to, f);
    mkdirSync(path.dirname(dest), {recursive: true});
    try { linkSync(path.join(from, f), dest); } catch { copyFileSync(path.join(from, f), dest); }
  }
};
const entryPoint = path.join(here, 'src', 'index.ts');

/** The graphics, prepared once and kept in STUDIO_CACHE until a file of the engine changes. */
async function prepared(cache) {
  const key = createHash('sha256');
  for (const d of ['src', 'local']) if (existsSync(path.join(here, d))) for (const f of files(path.join(here, d)).sort()) {
    const s = statSync(path.join(here, d, f));
    key.update(`${d}/${f} ${s.size} ${s.mtimeMs}\n`);
  }
  key.update(readFileSync(path.join(here, 'package-lock.json')));
  const name = `bundle-${key.digest('hex').slice(0, 16)}`;
  const dir = path.join(cache, name);
  if (existsSync(path.join(dir, 'index.html'))) return dir;
  mkdirSync(cache, {recursive: true});
  // Older bundles go. One that another render is still making (a few animations are made at a time) stays until it is old.
  for (const old of readdirSync(cache)) {
    if (!old.startsWith('bundle-') || old.startsWith(name)) continue;
    if (old.includes('.making') && Date.now() - statSync(path.join(cache, old)).mtimeMs < 30 * 60e3) continue;
    rmSync(path.join(cache, old), {recursive: true, force: true});
  }
  const empty = mkdtempSync(path.join(tmpdir(), 'veditor-bundle-empty-'));
  const making = `${dir}.making-${process.pid}`;
  await bundle({entryPoint, publicDir: empty, outDir: making});
  rmSync(empty, {recursive: true, force: true});
  try {
    renameSync(making, dir); // only a complete one gets the real name
  } catch (e) {
    // Another render finished the same bundle first: use that one.
    if (!existsSync(path.join(dir, 'index.html'))) throw e;
    rmSync(making, {recursive: true, force: true});
  }
  return dir;
}

const CODEC = {
  // Both keep what is transparent, so they need frames that do too.
  prores: {codec: 'prores', proResProfile: '4444', pixelFormat: 'yuva444p10le', imageFormat: 'png'},
  webm: {codec: 'vp9', pixelFormat: 'yuva420p', imageFormat: 'png', crf: 18},
  none: {codec: 'h264', pixelFormat: 'yuv420p', imageFormat: 'jpeg', jpegQuality: 95},
};

const outDir = mkdtempSync(path.join(tmpdir(), 'veditor-bundle-'));
// Write beside the final file and rename at the end, so a cancelled render never leaves a broken video behind.
let browser;
const partial = job.out?.replace(/(\.[^.]+)$/, '.partial$1');
try {
  say(0, 'Preparing the graphics');
  // A render reaches nothing but the page it draws and the free fonts: every other address resolves to nothing. Animations the
  // AI wrote (engine/local/made) are checked before they are saved; this keeps them, and anything else, from going online.
  // gl 'angle': WebGL on the graphics card, which the 3D styles need (the software fallback can lose its context).
  const opening = openBrowser('chrome', {chromiumOptions: {gl: 'angle', flags: {'host-resolver-rules': 'MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1, EXCLUDE fonts.googleapis.com, EXCLUDE fonts.gstatic.com', 'force-webrtc-ip-handling-policy': 'disable_non_proxied_udp', 'webrtc-ip-handling-policy': 'disable_non_proxied_udp'}}});
  opening.catch(() => {}); // reported below, where it is awaited
  let serveUrl = outDir;
  if (process.env.STUDIO_CACHE) {
    link(await prepared(process.env.STUDIO_CACHE), outDir);
    link(job.public, path.join(outDir, 'public'));
  } else {
    serveUrl = await bundle({entryPoint, publicDir: job.public, outDir});
  }
  const puppeteerInstance = (browser = await opening);
  if (job.stills) await pictures(JSON.parse(readFileSync(job.stills, 'utf8')), serveUrl, puppeteerInstance);
  else if (job.videos) await videos(JSON.parse(readFileSync(job.videos, 'utf8')), serveUrl, puppeteerInstance);
  else await video(serveUrl, puppeteerInstance);
  say(1, 'Done');
} finally {
  await browser?.close({silent: true}).catch(() => {});
  rmSync(outDir, {recursive: true, force: true});
  if (partial) rmSync(partial, {force: true});
}

/** Single frames, such as the cards of a storyboard. A few at a time: each one is a page of its own. */
async function pictures(list, serveUrl, puppeteerInstance) {
  let next = 0, done = 0;
  const one = async () => {
    while (next < list.length) {
      const {composition: id, props: inputProps, frame, out, scale = 0.5} = list[next++];
      const composition = await selectComposition({serveUrl, id, inputProps, puppeteerInstance});
      mkdirSync(path.dirname(out), {recursive: true});
      const making = out.replace(/(\.[^.]+)$/, '.partial$1');
      await renderStill({serveUrl, puppeteerInstance, composition, inputProps, output: making, frame: Math.min(frame, composition.durationInFrames - 1), imageFormat: 'jpeg', jpegQuality: 88, scale, overwrite: true});
      renameSync(making, out);
      say(0.1 + (0.9 * ++done) / list.length, `Drawing picture ${done} of ${list.length}`);
    }
  };
  await Promise.all([one(), one(), one()]);
}

/** The files of one export, one after the other: each one already uses the whole processor. */
async function videos(list, serveUrl, puppeteerInstance) {
  const long = list.map((v) => v.range[1] - v.range[0] + 1), all = long.reduce((x, y) => x + y, 0);
  let before = 0;
  for (const [i, v] of list.entries()) {
    const inputProps = JSON.parse(readFileSync(v.props, 'utf8'));
    const composition = await selectComposition({serveUrl, id: v.composition, inputProps, puppeteerInstance});
    mkdirSync(path.dirname(v.out), {recursive: true});
    let last = -1;
    await renderMedia({
      serveUrl, puppeteerInstance, composition, inputProps, outputLocation: v.out, overwrite: true, frameRange: v.range, colorSpace: 'bt709',
      ...CODEC[v.alpha ?? 'none'],
      muted: !v.sound && !inputProps.voice && (!!v.alpha || !inputProps.footage || !!inputProps.only?.includes('base')),
      ...(v.alpha ? {} : {audioBitrate: '320k', ...(v.videoBitrate ? {videoBitrate: v.videoBitrate} : {crf: 16})}),
      onProgress: ({progress, renderedFrames}) => {
        const pct = Math.floor(progress * 100);
        if (pct === last) return;
        last = pct;
        say(0.05 + (0.95 * (before + long[i] * progress)) / all, `${list.length > 1 ? `File ${i + 1} of ${list.length}: ` : ''}frame ${renderedFrames} of ${long[i]}`);
      },
    });
    before += long[i];
  }
}

async function video(serveUrl, puppeteerInstance) {
  const inputProps = JSON.parse(readFileSync(job.props, 'utf8'));
  const composition = await selectComposition({serveUrl, id: job.composition, inputProps, puppeteerInstance});
  let last = -1;
  await renderMedia({
    serveUrl,
    puppeteerInstance,
    composition,
    inputProps,
    codec: 'h264',
    imageFormat: 'jpeg',
    outputLocation: partial,
    overwrite: true,
    scale: job.scale ?? 1,
    concurrency: job.concurrency ?? null,
    ...(job.videoBitrate ? {videoBitrate: job.videoBitrate} : {}),
    onProgress: ({progress, renderedFrames}) => {
      const pct = Math.floor(progress * 100);
      if (pct === last) return;
      last = pct;
      say(0.12 + progress * 0.85, `Rendering frame ${renderedFrames} of ${composition.durationInFrames}`);
    },
  });
  renameSync(partial, job.out);
  if (job.thumb) {
    await renderStill({serveUrl, puppeteerInstance, composition, inputProps, output: job.thumb, frame: Math.floor(Math.min(composition.fps * 2.5, composition.durationInFrames * 0.4)), imageFormat: 'jpeg', scale: 0.5, overwrite: true});
  }
}
