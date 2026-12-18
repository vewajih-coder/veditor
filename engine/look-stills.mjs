// One real still per look for the app's Looks page. Run again after adding or changing a look:
//   node engine/look-stills.mjs
import {mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const here = import.meta.dirname;
const source = ['src/theme.ts', 'local/themes.ts', 'local/themes-auto-editor.ts'].map((f) => readFileSync(path.join(here, f), 'utf8')).join('\n');
const names = [...new Set([...source.matchAll(/["']?name["']?: ["']([a-z0-9-]+)["']/g)].map((m) => m[1]))];
const out = path.join(here, '..', 'src', 'assets', 'looks');
mkdirSync(out, {recursive: true});
const outDir = mkdtempSync(path.join(tmpdir(), 'veditor-bundle-'));
const serveUrl = await bundle({entryPoint: path.join(here, 'src', 'index.ts'), publicDir: path.join(here, 'public'), outDir});
const browser = await openBrowser('chrome');
for (const theme of names) {
  const inputProps = {
    mode: 'faceless', theme, fps: 30, duration: 4, clips: [],
    overlays: [{type: 'TitleCard', start: 0, end: 4, props: {kicker: theme.replace(/^ae-/, '').replaceAll('-', ' '), title: 'Make It Make Sense', accent: 'Sense'}}],
  };
  const composition = await selectComposition({serveUrl, id: 'Explainer', inputProps, puppeteerInstance: browser});
  await renderStill({serveUrl, composition, inputProps, frame: 60, output: path.join(out, `${theme}.jpg`), imageFormat: 'jpeg', jpegQuality: 82, scale: 0.5, overwrite: true, puppeteerInstance: browser});
}
await browser.close({silent: true});
rmSync(outDir, {recursive: true, force: true});
console.log(names.length, 'looks');
