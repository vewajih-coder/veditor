// node --test src/styles.test.ts
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {CAPTIONS, contrast, type Look} from './look.ts';
import {proposed} from './proposal.ts';
import {PARTS, styles, type PartName} from './styles.ts';

// fonts.ts itself needs a browser, so its list is read as text.
const list = readFileSync(new URL('./fonts.ts', import.meta.url), 'utf8');
const GOOGLE_FONTS = [...list.slice(list.indexOf('const loaders')).split('};')[0].matchAll(/^\s*(?:'([^']+)'|(\w+)):/gm)].map((m) => m[1] ?? m[2]);

const all = Object.entries(styles);

test('every style is complete and can be told apart', () => {
  assert.ok(all.length >= 48);
  assert.equal(new Set(all.map(([, s]) => s.name)).size, all.length, 'two styles share a name');
  const made = new Map<string, string>();
  for (const [id, s] of all) {
    assert.equal(s.id, id);
    assert.ok(s.about.length > 30 && s.tags.length >= 2, `${id} is not described`);
    for (const k of Object.keys(PARTS) as PartName[]) assert.ok(s.parts[k] in PARTS[k].options, `${id}: no ${k} called ${s.parts[k]}`);
    // More than colours: no two styles are made of the same parts.
    const parts = JSON.stringify(s.parts);
    assert.ok(!made.has(parts), `${id} is the same as ${made.get(parts)}`);
    made.set(parts, id);
    assert.ok(contrast(s.look.colors.text, s.look.colors.background) >= 4.5, `${id} is hard to read`);
    if (s.credit) assert.ok(/^https:/.test(s.credit.url) && s.credit.licence && s.credit.by, `${id}: incomplete credit`);
  }
});

test('every part that can be chosen is used by a style or is a plain one', () => {
  for (const k of Object.keys(PARTS) as PartName[]) assert.ok(new Set(all.map(([, s]) => s.parts[k])).size > 2, k);
});

test('a proposal can only bring things that exist', () => {
  const font = (family: string) => ({family, source: 'google' as const});
  const look: Look = {version: 1, id: '', name: '', kind: 'style', base: 'clean', inspiration: [], colors: {primary: '#FF7A00', secondary: '#112233', tertiary: '#445566', background: '#050505', text: '#F7F3ED'}, fonts: {count: 1, heading: font('Inter')}};
  const {look: got, said} = proposed(look, {name: 'Paper news', base: 'vox', parts: {motion: 'stepped', material: 'lasers'}, colors: {primary: 'red', secondary: '#0af', text: '#F7F3ED', background: '#101010'}, fonts: {count: 2, heading: {family: 'Oswald'}, body: {family: 'Nope'}}, subtitles: {style: 'pill', active: '#7C3AED', position: {place: 'moon'}}, said: 'Done'}, ['Oswald']);
  assert.deepEqual([got.name, got.base, got.parts!.motion, got.parts!.material, got.colors.primary, got.colors.secondary, said], ['Paper news', 'vox', 'stepped', styles.clean.parts.material, '#FF7A00', '#00AAFF', 'Done']);
  assert.deepEqual([got.fonts.heading.family, got.fonts.count === 2 && got.fonts.body.family, got.subtitles!.style, got.subtitles!.position.place], ['Oswald', 'Oswald', 'pill', 'bottom']);
  // Unreadable text, or no answer at all, changes nothing.
  assert.deepEqual(proposed(look, {colors: {text: '#111111', background: '#000000'}}, []).look.colors, look.colors);
  assert.deepEqual(proposed({...look, kind: 'set'}, 'no', []).look, {...look, kind: 'set', about: undefined});
});

test('fonts of styles and captions are ones that can be loaded', () => {
  for (const [id, s] of all) for (const f of Object.values(s.look.fonts)) assert.ok(GOOGLE_FONTS.includes(f), `${id}: ${f}`);
  for (const c of Object.values(CAPTIONS)) if ('wear' in c) assert.ok(GOOGLE_FONTS.includes(c.wear.font), c.wear.font);
});

test('a font with a digit is asked for by the name it is registered under', () => {
  const source = readFileSync(new URL('./fonts.ts', import.meta.url), 'utf8');
  for (const [, family] of source.matchAll(/^ {2}'([^']*\d[^']*)': \(\) =>/gm)) {
    const file = readFileSync(new URL(`../node_modules/@remotion/google-fonts/dist/esm/${family.replaceAll(' ', '')}.mjs`, import.meta.url), 'utf8');
    const real = /var fontFamily = "([^"]+)"/.exec(file)?.[1];
    assert.ok(real === family || source.includes(`'${family}': '${real}'`), `${family} is registered as ${real}`);
  }
});

test('what the planner is told about each kit fits the graphics there are', () => {
  const read = (f: string) => JSON.parse(readFileSync(new URL(`../../shared/${f}`, import.meta.url), 'utf8'));
  const general = new Set<string>(read('scenes.json').types.map((t: any) => t.id));
  const kits = read('kits.json').kits as Record<string, any>;
  assert.deepEqual(Object.keys(kits).sort(), Object.keys(PARTS.kit.options).filter((k) => k !== 'own').sort());
  for (const [id, k] of Object.entries(kits)) {
    for (const t of [...k.never, ...Object.keys(k.looks), ...(k.picture ?? [])]) assert.ok(general.has(t), `${id}: ${t}`);
    assert.ok(!k.never.some((t: string) => k.looks[t]), `${id} describes a graphic it never shows`);
    for (const t of k.own) assert.ok(!general.has(t.id) && general.has(t.plain) && t.label && t.needs.length && t.about, `${id}: ${t.id}`);
    const drawn = readFileSync(new URL(`./story/kits/${id}.tsx`, import.meta.url), 'utf8').match(/scenes: \{([^}]*)\}/)![1];
    for (const t of [...Object.keys(k.looks).filter((x) => x !== 'drawing'), ...k.own.map((x: any) => x.id)]) assert.ok(drawn.includes(`${t}:`), `${id} does not draw ${t}`);
  }
});
