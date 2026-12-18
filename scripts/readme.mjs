// Refreshes the parts of README.md between <!-- auto:name --> and <!-- /auto:name -->. The rest is written by hand.
// Runs before every commit (.githooks/pre-commit). No network.
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const read = (f) => readFileSync(path.join(root, f), 'utf8').replaceAll('\r\n', '\n');
const pkg = JSON.parse(read('package.json'));
const cargo = read('src-tauri/Cargo.toml').match(/^version\s*=\s*"([^"]+)"/m)?.[1];
if (pkg.version !== cargo) console.warn(`README: package.json says ${pkg.version} and Cargo.toml says ${cargo}. Using ${pkg.version}.`);
const {features, phases} = JSON.parse(read('docs/status.json'));

const badge = (alt, text, logo) => {
  const url = (mode) => `https://shieldcn.dev/badge/${text}-ff7a00.svg?variant=branded&amp;size=xs${mode}&amp;logo=${logo}&amp;logoColor=fff`;
  return `  <picture><source media="(prefers-color-scheme: dark)" srcset="${url('')}" /><img alt="${alt}" src="${url('&amp;mode=light')}" /></picture>`;
};
const major = (name) => pkg.dependencies?.[name]?.match(/\d+/)?.[0];
const now = phases.findIndex((p) => p.status === 'now');
const word = {done: 'done', now: 'in progress', next: 'planned'};
const d = new Date();
const today = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

const parts = {
  badges: [
    '<p align="center">',
    badge('Windows 11', 'Windows_11', 'ri:FaWindows'),
    badge('Tauri 2', 'Tauri_2', 'tauri'),
    badge('Rust', 'Rust', 'rust'),
    badge('React', `React_${major('react') ?? ''}`.replace(/_$/, ''), 'react'),
    badge('TypeScript', 'TypeScript', 'typescript'),
    badge('Remotion', 'Remotion', 'lucide:Clapperboard'),
    badge('Python', 'Python', 'python'),
    badge('Claude Code', 'Claude_Code', 'claude'),
    '</p>',
  ],
  status: [
    `> **Version ${pkg.version}, updated ${today}.** ${now < 0 ? `${phases.filter((p) => p.status === 'done').length} of ${phases.length} phases done.` : `Phase ${now + 1} of ${phases.length}, ${phases[now].name}, is in progress.`}`,
    '> Anything marked with a phase below is planned, not built.',
  ],
  features: ['| | Today | Planned |', '|---|---|---|', ...features.map((f) => `| **${f.name}** | ${f.now} | ${f.later} |`)],
  roadmap: phases.map((p, i) => `${i + 1}. **${p.name}** (${word[p.status]}): ${p.what}`),
};

let text = read('README.md');
const before = text;
for (const [name, lines] of Object.entries(parts)) {
  const [open, close] = [`<!-- auto:${name} -->`, `<!-- /auto:${name} -->`];
  const [a, b] = [text.indexOf(open), text.indexOf(close)];
  if (a < 0 || b < a) {
    console.warn(`README: the ${name} marks are missing, so that part was left alone.`);
    continue;
  }
  text = `${text.slice(0, a + open.length)}\n${lines.join('\n')}\n${text.slice(b)}`;
}
if (text !== before) writeFileSync(path.join(root, 'README.md'), text);
