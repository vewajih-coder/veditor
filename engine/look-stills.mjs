// One real still per style, and per set of colours and fonts, for the app's cards. Run again after changing one:
//   node engine/look-stills.mjs [name …]
import './this-pc.mjs';
import {mkdirSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {bundle} from '@remotion/bundler';
import {styles} from './src/styles.ts';
import {openBrowser, renderStill, selectComposition} from '@remotion/renderer';

const here = import.meta.dirname;
const source = ['src/theme.ts', 'local/themes.ts', 'local/themes-auto-editor.ts'].map((f) => readFileSync(path.join(here, f), 'utf8')).join('\n');
const sets = [...new Set([...source.matchAll(/["']?name["']?: ["']([a-z0-9-]+)["']/g)].map((m) => m[1]))];
// A style in its own colours, and every set of colours and fonts on the plainest style.
const only = process.argv.slice(2);
const pictures = [...Object.keys(styles).map((theme) => ({name: theme, inputProps: {theme}})), ...sets.map((palette) => ({name: palette, inputProps: {theme: 'clean', palette}}))].filter((p) => !only.length || only.includes(p.name));
const out = path.join(here, '..', 'src', 'assets', 'looks');
mkdirSync(out, {recursive: true});
const outDir = mkdtempSync(path.join(tmpdir(), 'veditor-bundle-'));
const serveUrl = await bundle({entryPoint: path.join(here, 'src', 'index.ts'), publicDir: path.join(here, 'public'), outDir});
const browser = await openBrowser('chrome');
for (const {name, inputProps} of pictures) {
  const composition = await selectComposition({serveUrl, id: 'LookSample', inputProps, puppeteerInstance: browser});
  await renderStill({serveUrl, composition, inputProps, frame: composition.props.still, output: path.join(out, `${name}.jpg`), imageFormat: 'jpeg', jpegQuality: 80, scale: 0.25, overwrite: true, puppeteerInstance: browser});
}
await browser.close({silent: true});
rmSync(outDir, {recursive: true, force: true});
console.log(pictures.length, 'pictures');
