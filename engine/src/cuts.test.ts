import assert from 'node:assert/strict';
import {test} from 'node:test';
import {autoThreshold, defaults, gaps, pieces, speech, total, type Sentence} from './cuts.ts';

/** Loud from each start to each end, room noise elsewhere. */
const sound = (seconds: number, loud: [number, number][]) =>
  Array.from({length: Math.round(seconds * 100)}, (_, i) => (loud.some(([a, b]) => i / 100 >= a - 1e-9 && i / 100 < b - 1e-9) ? -20 : -62));
const levels = sound(12, [[1, 3], [3.3, 4], [6, 8], [10, 11]]);
const base = {levels, sentences: [] as Sentence[], removed: [] as number[], edits: [], settings: defaults, fps: 30, frames: 360};

test('the threshold lies between the noise and the voice', () => {
  const t = autoThreshold(levels);
  assert.ok(t > -60 && t < -25, String(t));
  assert.equal(autoThreshold([]), -40);
  assert.ok(Number.isFinite(autoThreshold(Array(100).fill(-90))));
});

test('long pauses go, short ones stay, speech keeps room around it', () => {
  const s = speech(levels, defaults).map((r) => r.map((x) => Number(x.toFixed(2))));
  assert.deepEqual(s, [[0.88, 4.12], [5.88, 8.12], [9.88, 11.12]]);
});

test('pieces are whole frames that never lose speech, overlap or leave the recording', () => {
  for (const fps of [24000 / 1001, 25, 30000 / 1001, 60]) {
    const frames = Math.floor(12 * fps);
    const p = pieces({...base, fps, frames});
    assert.equal(p.length, 3);
    p.forEach(([a, b], i) => {
      assert.ok(Number.isInteger(a) && Number.isInteger(b) && a >= 0 && b <= frames && a < b);
      if (i) assert.ok(a > p[i - 1][1]);
    });
    assert.ok(p[0][0] / fps <= 0.88 && p[0][1] / fps >= 4.12);
    assert.equal(total(p) + total(gaps(p, frames)), frames);
  }
});

test('a removed sentence goes from pause to pause, also when nothing separates it from the next', () => {
  const sentences = [{text: 'a', start: 1, end: 4}, {text: 'b', start: 6, end: 8}, {text: 'c', start: 10, end: 11}];
  assert.deepEqual(pieces({...base, sentences, removed: [1]}).length, 2);
  const joined = sound(6, [[1, 2.98], [3.02, 5]]); // a 40 ms dip, 80 ms away from where the transcript puts it
  const two = [{text: 'a', start: 1, end: 2.92}, {text: 'b', start: 2.92, end: 5}];
  const p = pieces({...base, levels: joined, frames: 180, sentences: two, removed: [0]});
  assert.equal(p.length, 1);
  assert.ok(p[0][0] >= 89 && p[0][0] <= 91, String(p[0][0]));
});

test('what he does by hand wins over the silences, and the last edit wins', () => {
  const silent = {a: 4.2, b: 5.8, keep: true};
  assert.equal(pieces({...base, edits: [silent]}).length, 2);
  assert.equal(pieces({...base, edits: [silent, {...silent, keep: false}]}).length, 3);
  assert.equal(pieces({...base, edits: [{a: 0, b: 12, keep: false}]}).length, 0);
  assert.equal(pieces({...base, edits: [{a: 0, b: 12, keep: true}]})[0][1], 360);
});

test('an hour is worked out quickly enough to follow a slider', () => {
  const hour = sound(3600, []).map((v, i) => (i % 300 < 200 ? -20 : v));
  const t = performance.now();
  const p = pieces({...base, levels: hour, frames: 108000});
  assert.equal(p.length, 1200);
  assert.ok(performance.now() - t < 700);
});
