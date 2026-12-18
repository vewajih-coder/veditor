// node --test src/look.test.ts
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {contrast, fontFor, parseHex, parseHexList, SAFE, subtitleY, themeFromLook, type Look} from './look.ts';

test('pasted hex codes', () => {
  for (const ok of ['#ff7a00', 'FF7A00', ' ff7a00 ']) assert.equal(parseHex(ok), '#FF7A00');
  assert.equal(parseHex('#f70'), '#FF7700');
  for (const bad of ['', '#ff7a0', 'orange', '#ggg', '#ff7a00ff', 'ff7a00; x']) assert.equal(parseHex(bad), null);
  assert.deepEqual(parseHexList('#111, 222\n#FF7A00 nope'), ['#111111', '#222222', '#FF7A00']);
});

test('a look becomes a theme', () => {
  const base = {name: 'b', colors: {negative: '#FF0000'}, fonts: {mono: 'JetBrains Mono'}, titleStyle: 'bar', motion: {enterFrames: 9, exitFrames: 3, staggerFrames: 6}} as never;
  const font = (family: string) => ({family, source: 'google' as const});
  const look: Look = {
    version: 1, id: 'mine', name: 'Mine', base: 'b', inspiration: [{kind: 'link', at: 'https://example.com', note: 'the pacing'}],
    colors: {primary: '#FF7A00', secondary: '#112233', tertiary: '#445566', background: '#050505', text: '#F7F3ED'},
    fonts: {count: 2, heading: font('Oswald'), body: font('Inter')},
    subtitles: {style: 'karaoke', font: font('Inter'), text: '#FFFFFF', active: '#FF7A00', edge: {kind: 'outline', color: '#000000'}, position: {place: 'bottom'}},
  };
  const t = themeFromLook(look, base);
  assert.equal(t.name, 'my:mine');
  assert.deepEqual([t.colors.primary, t.colors.info, t.colors.alt, t.colors.negative], ['#FF7A00', '#112233', '#445566', '#FF0000']);
  assert.equal(t.colors.tapeText, '#111111');
  assert.deepEqual([t.fonts.title, t.fonts.body, t.fonts.mono, t.motion.enterFrames], ['Oswald', 'Inter', 'JetBrains Mono', 9]);
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
});

test('one, two or three fonts', () => {
  const f = (family: string) => ({family, source: 'file' as const, file: family + '.ttf'});
  const uses = ['heading', 'subheading', 'body'] as const;
  const names = (x: Parameters<typeof fontFor>[0]) => uses.map((u) => fontFor(x, u).family);
  assert.deepEqual(names({count: 1, heading: f('A')}), ['A', 'A', 'A']);
  assert.deepEqual(names({count: 2, heading: f('A'), body: f('B')}), ['A', 'B', 'B']);
  assert.deepEqual(names({count: 3, heading: f('A'), subheading: f('B'), body: f('C')}), ['A', 'B', 'C']);
});

test('subtitles stay in the safe zone wherever he puts them', () => {
  for (const format of ['16:9', '9:16'] as const)
    for (const position of [{place: 'bottom'}, {place: 'top'}, {place: 'middle'}, {place: 'lower-third'}, {place: 'custom', y: 0}, {place: 'custom', y: 1}] as const) {
      const y = subtitleY(position, format, 0.1);
      assert.ok(y - 0.05 >= SAFE[format].top - 1e-9 && y + 0.05 <= 1 - SAFE[format].bottom + 1e-9, `${format} ${position.place}`);
    }
});
