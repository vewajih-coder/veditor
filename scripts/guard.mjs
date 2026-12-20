// Keeps cloned voices and the recordings they are made from out of Git. Runs before every commit and every push (.githooks).
// Sound effects, the trailer and the samples of the built-in voices are not touched by it.
//   node scripts/guard.mjs commit                 what is about to be committed
//   node scripts/guard.mjs push < refs            what is about to be pushed, with every commit on the way
// Private words are not written here: they are read from this PC, from the names of the saved voices and of the Windows account.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const git = (args, input) => execFileSync('git', args, {input, maxBuffer: 1 << 30, stdio: ['pipe', 'pipe', 'inherit']});
const SOUND = /\.(wav|mp3|m4a|aac|flac|ogg|opus|wma|aiff?)$/i;
const FOLDERS = /(^|\/)(_VEditor|my-voices|(old|saved|cloned)[ _-]voices|voice[ _-]tests?|voice[ _-]clones?)(\/|$)/i;
const COPIED = /(^|\/)ref(-ur)?\.(wav|txt)$|(voice[ _-]?clone|clone[ _-]?(of|for|voice)|speaker|voice[ _-]?print)[^/]*\.(wav|mp3|m4a|aac|flac|ogg|opus|npy|npz|pt|pth|bin|safetensors|onnx|json)$|embeddings?\.(npy|npz|pt|pth|bin|safetensors|json)$/i;

/** Where this PC keeps the voices, with every voice id and every recording in there. */
const mine = () => {
  let home = path.join(os.homedir(), 'Videos', 'VEditor');
  try {
    home = JSON.parse(readFileSync(path.join(os.homedir(), '.veditor', 'settings.json'), 'utf8')).projectsDir || home;
  } catch {}
  const places = [process.env.VEDITOR_VOICES, ...['my-voices', 'old voices', 'voice tests'].map((f) => path.join(home, '_VEditor', f))].filter((d) => d && existsSync(d));
  const ids = new Set(), sounds = new Set();
  for (const d of places) {
    for (const f of readdirSync(d, {recursive: true, withFileTypes: true})) {
      if (f.isDirectory() && /^my-[a-z0-9-]{3,}$/.test(f.name)) ids.add(f.name);
      const file = path.join(f.parentPath, f.name);
      if (f.isFile() && SOUND.test(f.name) && statSync(file).size < 3e8) sounds.add(createHash('sha256').update(readFileSync(file)).digest('hex'));
    }
  }
  return {ids: [...ids], sounds};
};

const user = os.userInfo().username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HOME = new RegExp(`Users[\\\\/]+${user}\\b`, 'i');

const wrong = (files) => {
  const {ids, sounds} = mine();
  const out = [];
  for (const {name, oid} of files) {
    if (FOLDERS.test(name)) out.push([name, 'it is in a folder of cloned voices']);
    else if (COPIED.test(name)) out.push([name, 'its name says it belongs to a cloned voice']);
    else {
      const body = git(['cat-file', 'blob', oid]);
      if (SOUND.test(name)) {
        if (sounds.has(createHash('sha256').update(body).digest('hex'))) out.push([name, 'it is one of the voice recordings on this PC']);
      } else if (body.length < 5e6 && !body.subarray(0, 8000).includes(0)) {
        const text = body.toString('utf8');
        if (ids.some((id) => text.includes(id))) out.push([name, 'it names a cloned voice of this PC']);
        if (HOME.test(text)) out.push([name, 'it has the path of your Windows account in it']);
      }
    }
  }
  return out;
};

/** [{oid, name}] from the raw list of changes Git gives, without what was deleted. */
const changes = (raw) => {
  const list = raw.toString().split('\0').map((x) => x.replace(/^\n+/, '')), out = [];
  for (let i = 0; i < list.length; i++) {
    const m = list[i].match(/^:+[\d ]+ [\da-f ]*?([\da-f]{40}) [A-Z]+$/);
    if (m && !/^0+$/.test(m[1])) out.push({oid: m[1], name: list[i + 1]});
  }
  return out;
};
const staged = () => changes(git(['diff', '--cached', '--raw', '--no-renames', '--no-abbrev', '-z']));
/** Every version of every file in the commits the other side does not have yet, also those taken out again later. */
const pushed = () => {
  const tips = readFileSync(0, 'utf8').split('\n').map((l) => l.split(' ')[1]).filter((oid) => oid && !/^0+$/.test(oid));
  return tips.length ? changes(git(['log', '--raw', '--root', '-m', '--no-renames', '--no-abbrev', '--format=', '-z', ...tips, '--not', '--remotes=origin'])) : [];
};

const what = process.argv[2];
const found = wrong(what === 'push' ? pushed() : staged());
if (found.length) {
  console.error(`Stopped, nothing was ${what === 'push' ? 'pushed' : 'committed'}. A cloned voice stays on this PC:`);
  for (const [name, why] of found) console.error(`  ${name}: ${why}`);
  process.exit(1);
}
