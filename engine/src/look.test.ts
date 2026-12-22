// node --test src/look.test.ts
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {contrast, fontFor, lookFromTheme, parseHex, parseHexList, SAFE, subtitleY, themeFromLook, type Look, unpunctuated} from './look.ts';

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
  assert.equal(t.name, 'mine');
  assert.deepEqual([t.colors.primary, t.colors.info, t.colors.alt, t.colors.negative], ['#FF7A00', '#112233', '#445566', '#FF0000']);
  assert.equal(t.colors.tapeText, '#111111');
  assert.deepEqual([t.fonts.title, t.fonts.body, t.fonts.mono, t.motion.enterFrames], ['Oswald', 'Inter', 'JetBrains Mono', 9]);
  assert.equal(contrast('#000000', '#FFFFFF'), 21);
});

test('a ready-made look opens in the editor and comes back unchanged', () => {
  const theme = {
    name: 'paper', titleStyle: 'tape', motion: {enterFrames: 9, exitFrames: 3, staggerFrames: 6},
    colors: {primary: '#F5A623', negative: '#FF4D4D', info: '#5EC8F2', alt: '#9BE15D', text: '#F4F4F2', muted: '#A3A3A8', panel: 'rgba(1,2,3,0.8)', scrim: 'rgba(0,0,0,0.3)', background: '#0B0C10', tape: '#D9D9D6', tapeText: '#1B1C20'},
    fonts: {display: 'Barlow Condensed', body: 'Inter', mono: 'JetBrains Mono', title: 'Permanent Marker'},
  } as const;
  const look = lookFromTheme(theme);
  assert.deepEqual(themeFromLook(look, theme), {...theme, fontFiles: []});
  // One changed colour changes only what follows from it.
  const changed = themeFromLook({...look, colors: {...look.colors, primary: '#FFFFFF'}}, theme);
  assert.deepEqual([changed.colors.tape, changed.colors.tapeText, changed.colors.muted, changed.colors.panel], ['#FFFFFF', '#111111', '#A3A3A8', 'rgba(1,2,3,0.8)']);
  const file = themeFromLook({...look, fonts: {count: 1, heading: {family: 'Mine', source: 'file', file: 'mine.ttf'}}}, theme);
  assert.deepEqual([file.fontFiles, file.fonts.title, file.fonts.body], [[{family: 'Mine', file: 'mine.ttf'}], 'Mine', 'Mine']);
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

test('subtitles without punctuation keep the words whole', () => {
  assert.deepEqual(['world,', '(yes)', 'end.', "don't", 'well-known', '"quoted"', '—', 'Hormozi\'s', 'why?'].map(unpunctuated), ['world', 'yes', 'end', "don't", 'well-known', 'quoted', '', "Hormozi's", 'why']);
});
