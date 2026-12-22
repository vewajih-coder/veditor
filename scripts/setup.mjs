// Makes the Windows setup file: npm run setup:build
// It installs for one person, without administrator rights, and holds only files that are in git.
// Looks of your own in engine/local are built into the window, so a setup file for others is made from a fresh clone.
// With --mine it is made from this folder anyway, for this PC only.
import {execFileSync, execSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {homedir, userInfo} from 'node:os';
import path from 'node:path';
import {empty} from '../engine/make-local.mjs';

const root = path.resolve(import.meta.dirname, '..'), mine = process.argv.includes('--mine');
const target = path.join(root, 'src-tauri', 'target', mine ? 'setup-mine' : 'setup'), stage = path.join(root, 'src-tauri', 'target', 'stage');
const {version} = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));
const stop = (why) => { console.error(why); process.exit(1); };
const inside = (dir) => (existsSync(dir) ? readdirSync(dir, {recursive: true}).map((f) => String(f).replaceAll('\\', '/')).filter((f) => statSync(path.join(dir, f)).isFile()) : []);

if (!mine) {
  const own = inside(path.join(root, 'engine', 'local')).filter((f) => empty[f] === undefined || readFileSync(path.join(root, 'engine', 'local', f), 'utf8').replace(/\r/g, '') !== empty[f]);
  const stills = readdirSync(path.join(root, 'src', 'assets', 'looks')).filter((f) => f.startsWith('ae-'));
  if (own.length || stills.length) stop(`This folder has looks of your own (${[...own, ...stills].slice(0, 5).join(', ')}). Make the setup file in a fresh clone, or use --mine for this PC only.`);
}

rmSync(stage, {recursive: true, force: true});
const listed = execFileSync('git', ['ls-files', '-z', 'engine', 'shared'], {cwd: root, encoding: 'utf8'}).split('\0').filter((f) => f && !f.startsWith('engine/tests/') && !/\.test\.ts$/.test(f));
for (const f of listed) { mkdirSync(path.dirname(path.join(stage, f)), {recursive: true}); copyFileSync(path.join(root, f), path.join(stage, f)); }

// Rust writes the folders it was built in into the program. They are nobody's business.
const cargo = process.env.CARGO_HOME || path.join(homedir(), '.cargo'), flags = [[homedir(), 'home'], [cargo, 'cargo'], [root, 'veditor']].map(([a, b]) => `--remap-path-prefix=${a}=${b}`);
execSync(`npx tauri build --bundles nsis --config src-tauri/setup.conf.json -- --target-dir "${target}"`, {cwd: root, stdio: 'inherit', env: {...process.env, CARGO_ENCODED_RUSTFLAGS: flags.join('\x1f')}});

// Nothing in it may name the person or the folder it was made in.
const user = userInfo().username, never = [user, homedir(), root].flatMap((t) => [t, t.replaceAll('\\', '/'), t.replaceAll('\\', '\\\\')]);
const look = [path.join(target, 'release', 'veditor.exe'), ...inside(stage).map((f) => path.join(stage, f))];
for (const f of look) {
  const all = readFileSync(f), low = [all.toString('latin1').toLowerCase(), all.toString('utf16le').toLowerCase()];
  const found = never.find((t) => low.some((l) => l.includes(t.toLowerCase())));
  if (found && !mine) stop(`${f} has "${found}" in it. The setup file was not kept.`);
}
const made = path.join(target, 'release', 'bundle', 'nsis', `VEditor_${version}_x64-setup.exe`), out = path.join(root, 'src-tauri', 'target', `VEditor-${version}-setup${mine ? '-mine' : ''}.exe`);
copyFileSync(made, out);
const sum = createHash('sha256').update(readFileSync(out)).digest('hex');
writeFileSync(`${out}.sha256`, `${sum}  ${path.basename(out)}\n`);
console.log(`${out}\n${(statSync(out).size / 1e6).toFixed(1)} MB, ${listed.length} engine files\nSHA-256 ${sum}`);
