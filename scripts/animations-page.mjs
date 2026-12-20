// Writes docs/ANIMATIONS.md and its picture of every style, from what is really in the code. Run: node scripts/animations-page.mjs
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (p) => path.join(root, p);
const {styles} = await import(pathToFileURL(at('engine/src/styles.ts')).href);
const all = Object.values(styles);
const scenes = JSON.parse(readFileSync(at('shared/scenes.json'), 'utf8')).types;
const kits = JSON.parse(readFileSync(at('shared/kits.json'), 'utf8')).kits;
const code = readFileSync(at('engine/src/story/anim/animations.tsx'), 'utf8');
const groups = [...code.slice(code.indexOf('export const GROUPS'), code.indexOf('/** Every animation made of')).matchAll(/^ {2}\['([^']+)', \{(.*)\}\],$/gm)]
  .map(([, name, list]) => [name, [...list.matchAll(/(\w+): \['([^']+)'/g)].map(([, id, label]) => [id, label])]);
const registry = readFileSync(at('engine/src/components/registry.tsx'), 'utf8');
const older = [...registry.slice(registry.indexOf('registry: Record'), registry.indexOf('};')).matchAll(/^ {2}(\w+): (\w+)\./gm)].map((m) => m[1]).filter((n) => !n.startsWith('UH') && n !== 'SafeZone');
const own = new Set(Object.values(kits).flatMap((k) => k.own.map((t) => t.id)));
const usable = new Set([...scenes.map((t) => t.id), ...own]);
const total = groups.reduce((n, [, l]) => n + l.length, 0), now = groups.flatMap(([, l]) => l).filter(([id]) => usable.has(id)).length;
const first = (s) => s.replace(/ props:.*/s, '').trim();

writeFileSync(at('docs/ANIMATIONS.md'), `# Every style and animation

<!-- Written by scripts/animations-page.mjs from the code. Do not edit by hand. -->

What is really in VEditor today. A **style** is how things are drawn and move. An **animation** shows one kind of content.

| | How many | Can a storyboard use them today? |
|---|---|---|
| Styles | ${all.length} | Yes, all |
| Animations for every style | ${scenes.length} | Yes |
| Animations only some styles have | ${own.size} | Yes, in those styles |
| New animations, drawn as a sample in three styles | ${total} | **${now} of them, in their present form. The other ${total - now} not yet** |
| Older graphics from the first version | ${older.length} | **No.** They are in the code and not connected to the storyboard |

## The ${all.length} styles

![Every style](images/all-styles.webp)

${all.map((s) => `- **${s.name}**: ${s.about}`).join('\n')}

## The ${scenes.length} animations a storyboard can use

${scenes.map((t) => `- **${t.id}**: ${first(t.about)}`).join('\n')}

Some styles add their own: ${Object.entries(kits).filter(([, k]) => k.own.length).map(([, k]) => k.own.map((t) => t.id).join(' and ')).filter((x, i, l) => l.indexOf(x) === i).join(', ')}.

## The ${total} new animations

Drawn as a sample in three styles. Every style is meant to draw all of them.

![Every animation in three styles](images/all-animations.webp)

${groups.map(([g, l]) => `- **${g} (${l.length}):** ${l.map(([id, label]) => (usable.has(id) ? label : `${label} (not yet)`)).join(', ')}`).join('\n')}

## The ${older.length} older graphics, not connected

In \`engine/src/components\`: ${older.join(', ')}.
`);
execFileSync(process.env.PYTHON ?? 'python', ['-c', `
import sys
from PIL import Image, ImageDraw, ImageFont
root, cols, w, h = sys.argv[1], 6, 300, 169
items = [x.split('|') for x in sys.argv[2:]]
rows = -(-len(items) // cols)
sheet = Image.new('RGB', (cols * (w + 10) + 10, rows * (h + 40) + 10), '#111111')
d = ImageDraw.Draw(sheet)
f = ImageFont.load_default(size=18)
for n, (id, name) in enumerate(items):
    x, y = 10 + n % cols * (w + 10), 10 + n // cols * (h + 40)
    sheet.paste(Image.open(f'{root}/src/assets/looks/{id}.jpg').convert('RGB').resize((w, h)), (x, y))
    d.text((x, y + h + 6), name, fill='#f2ede4', font=f)
sheet.save(f'{root}/docs/images/all-styles.webp', quality=78)
`, root, ...all.map((s) => `${s.id}|${s.name}`)], {stdio: 'inherit'});
console.log({styles: all.length, scenes: scenes.length, own: own.size, anims: total, now, older: older.length});
