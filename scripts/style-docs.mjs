// What each style with its own graphics shows, as pages to read: docs/styles/<style>.md, from shared/kits.json.
//   node scripts/style-docs.mjs
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..'), read = (f) => JSON.parse(readFileSync(path.join(root, 'shared', f), 'utf8'));
const {styles} = await import('../engine/src/styles.ts');
const labels = Object.fromEntries(read('scenes.json').types.map((t) => [t.id, t.label])), out = path.join(root, 'docs', 'styles');
mkdirSync(out, {recursive: true});
for (const [id, k] of Object.entries(read('kits.json').kits)) {
  const used = Object.values(styles).filter((s) => s.parts.kit === id);
  writeFileSync(path.join(out, `${id}.md`), [
    `# ${k.name}`, '', ...used.slice(0, 1).map((s) => `![${s.name}](../../src/assets/looks/${s.id}.jpg)\n`), k.about, '',
    '| Graphic | How it looks in this style |', '| --- | --- |', ...Object.entries(k.looks).map(([t, look]) => `| ${labels[t]} | ${look[0].toUpperCase()}${look.slice(1)} |`), '',
    ...(k.own.length ? ['Only in this style:', '', ...k.own.map((t) => `- **${t.label}**: ${t.about.split(' props:')[0]}`), ''] : []),
    ...(k.never.length ? [`Never used here: ${k.never.map((t) => labels[t].toLowerCase()).join(', ')}.`, ''] : []),
    `Drawn in \`engine/src/story/kits/${id}.tsx\`. Made from \`shared/kits.json\` by \`node scripts/style-docs.mjs\`.`, '',
  ].join('\n'));
}
