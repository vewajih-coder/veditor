// Draws every animation in the sample styles, for looking at: node engine/sheet.mjs <folder> [--styles=vox,ps2] [--only=map,bars] [--tall] [--frame=100] [--moving]
import './this-pc.mjs';
import {mkdirSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderMedia, renderStill, selectComposition} from '@remotion/renderer';

const here = import.meta.dirname, arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1];
const out = path.resolve(process.argv[2]), tall = process.argv.includes('--tall'), frame = Number(arg('frame') ?? 100), only = arg('only')?.split(',');
const outDir = mkdtempSync(path.join(tmpdir(), 'veditor-bundle-'));
const serveUrl = await bundle({entryPoint: path.join(here, 'src', 'story', 'anim', 'sheet-entry.tsx'), publicDir: path.join(here, 'public'), outDir});
const chromiumOptions = {gl: 'angle'}, browser = await openBrowser('chrome', {chromiumOptions});
const base = {frames: 120, tall, busy: arg('busy') ?? 'calm'}, first = await selectComposition({serveUrl, id: 'Sheet', inputProps: base, puppeteerInstance: browser, chromiumOptions});
if (process.argv.includes('--moving')) {
  for (const style of (arg('styles') ?? 'vox,space,ps2').split(',')) {
    const inputProps = {style}, composition = await selectComposition({serveUrl, id: 'Reel', inputProps, puppeteerInstance: browser, chromiumOptions});
    mkdirSync(out, {recursive: true});
    await renderMedia({serveUrl, composition, inputProps, codec: 'h264', crf: 20, scale: 0.5, muted: true, chromiumOptions, outputLocation: path.join(out, `${style}.mp4`), overwrite: true});
    console.log(`${style} rendered`);
  }
}
const jobs = process.argv.includes('--moving') ? [] : (arg('styles') ?? 'vox,space,ps2').split(',').flatMap((style) => first.props.ids.filter((x) => !only || only.includes(x.id)).map((x) => ({style, ...x})));
let failed = 0;
const next = async () => {
  for (let j; (j = jobs.shift()); ) {
    const inputProps = {...base, style: j.style, id: j.id}, dir = path.join(out, `${j.style}${tall ? '-tall' : ''}${arg('busy') ? `-${arg('busy')}` : ''}`);
    mkdirSync(dir, {recursive: true});
    try {
      await renderStill({serveUrl, composition: {...first, props: inputProps}, inputProps, frame, output: path.join(dir, `${j.id}.jpg`), imageFormat: 'jpeg', jpegQuality: 88, scale: 0.5, overwrite: true, puppeteerInstance: browser, chromiumOptions});
    } catch (e) {
      failed++;
      console.log(`${j.style} ${j.id}: ${String(e.message).split('\n')[0]}`);
    }
  }
};
await Promise.all([next(), next()]);
await browser.close({silent: true});
rmSync(outDir, {recursive: true, force: true});
console.log(failed ? `${failed} failed` : 'all drawn');
