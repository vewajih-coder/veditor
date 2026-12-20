import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {beatsOn, crossing, level, loops, heard, speech, under, type Music} from './sound.ts';

const check = JSON.parse(readFileSync(new URL('../../../shared/sound-check.json', import.meta.url), 'utf8'));
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.002, `${a} is not ${b}`);

test('the preview and the Premiere tracks are equally loud', () => {
  const m = check.music as Music, said = speech(check.words), rounds = loops(m, check.duration);
  for (const [t, v] of check.level) near(level(m, said, t, check.duration), v);
  assert.equal(rounds.length, check.loops.length);
  check.loops.forEach((at: number, i: number) => near(rounds[i].at, at));
  for (const [i, t, v] of check.crossing) near(crossing(rounds[i], t), v);
  const beats = beatsOn(m, check.duration);
  assert.equal(beats.length, check.beats.length);
  check.beats.forEach((b: number, i: number) => near(beats[i], b));
});

test('the music is low while somebody speaks, and gone at the end', () => {
  const m = {volume: 0, duck: 12}, said = speech([{start: 2, end: 3}, {start: 3.4, end: 4}]);
  assert.equal(said.length, 1);
  near(level(m, said, 0.5, 10), 1);
  near(level(m, said, 3.2, 10), 10 ** (-12 / 20));
  near(level(m, said, 10, 10), 0);
});

test('effects: off, their own track, or inside their graphic', () => {
  const e = {id: 'e', file: 'a', name: 'a', seconds: 1, peak: 0.5, at: 4.2, volume: -6, scene: 'y'}, scenes = [{id: 'x', start: 0, end: 4.1}, {id: 'y', start: 4.1, end: 9.1}];
  assert.deepEqual(heard([e], scenes, 'off'), []);
  assert.deepEqual(heard([e], scenes), [e]);
  const [b] = heard([e], scenes, 'baked');
  near(b.at, 4.5);
  assert.equal(b.until, 9.1);
});

test('an effect goes down under the voice and ends with its graphic', () => {
  const e = {volume: -6, duck: 6, until: 9}, said = speech([{start: 4, end: 5}]);
  near(under(e, said, 1), 10 ** (-6 / 20));
  near(under(e, said, 4.5), 10 ** (-12 / 20));
  near(under(e, said, 9), 0);
});
