import assert from 'node:assert/strict';
import {test} from 'node:test';
import {bounds} from './bounds.ts';
import {MOVES, camera, mapSrc, slots, withSlot} from './slots.ts';
import {group, isUrdu, retime, showing, spokenLines, spread} from './words.ts';

test('a spoken line is shared out over its time', () => {
  const w = spread('Just before a kettle boils', 2, 5);
  assert.equal(w.length, 5);
  assert.equal(w[0].start, 2);
  assert.ok(Math.abs(w[4].end - 5) < 1e-9);
  assert.ok(w.every((x, i) => !i || x.start === w[i - 1].end));
});

test('corrected words keep their exact times', () => {
  const was = [['Why', 0, 0.2], ['the', 0.2, 0.3], ['cattle', 0.3, 0.9], ['goes', 1, 1.2], ['quiet.', 1.2, 1.8]].map(([word, start, end]) => ({word, start, end})) as {word: string; start: number; end: number}[];
  assert.deepEqual(retime(was, 'Why the kettle goes quiet.').map((w) => [w.word, w.start]), [['Why', 0], ['the', 0.2], ['kettle', 0.3], ['goes', 1], ['quiet.', 1.2]]);
  const two = retime(was, 'Why the big kettle goes quiet.');
  assert.deepEqual([two.length, two[1], two[4], two[2].start, two[3].end], [6, was[1], was[3], 0.3, 0.9]);
  // A word added where nothing was said fits in the pause, and one taken out leaves the others alone.
  assert.deepEqual(retime(was, 'Why the cattle now goes quiet.')[3], {word: 'now', start: 0.9, end: 1});
  assert.deepEqual(retime(was, 'Why cattle goes quiet.').map((w) => w.start), [0, 0.3, 1, 1.2]);
  assert.equal(retime(was, '  '), was);
  assert.deepEqual(spokenLines([...was, {word: 'Then', start: 2, end: 2.2}, {word: 'it', start: 3, end: 3.1}]).map((l) => l.length), [5, 1, 1]);
});

test('subtitles break at sentences and pauses, and leave no word alone at the end', () => {
  const g = group(spread('The bottom of the kettle gets hot first. Then it clicks.', 0, 6), 22).map((x) => x.map((w) => w.word).join(' '));
  assert.ok(g.every((line) => line.split(' ').length > 1), g.join(' | '));
  assert.equal(g.join(' '), 'The bottom of the kettle gets hot first. Then it clicks.');
  assert.ok(g.some((line) => line.endsWith('first.')));
  const paused = group([{word: 'One', start: 0, end: 0.4}, {word: 'two', start: 2, end: 2.4}], 40);
  assert.equal(paused.length, 2);
});

test('a subtitle leaves the screen in a long pause', () => {
  const g = group([{word: 'One', start: 0, end: 0.4}, {word: 'two', start: 4, end: 4.4}], 40);
  assert.equal(showing(g, 0.2)?.[0].word, 'One');
  assert.equal(showing(g, 2), undefined);
  assert.equal(showing(g, 4.1)?.[0].word, 'two');
});

test('Urdu is recognised, English is not', () => {
  assert.ok(isUrdu('کیتلی kettle'));
  assert.ok(!isUrdu('Café 100%'));
});

test('a drawing is framed by what is in it, also where parts move to', () => {
  assert.deepEqual(bounds([{shape: 'rect', x: 100, y: 200, w: 800, h: 600, width: 0}]), [86, 186, 828, 628]);
  const [x, , w] = bounds([{shape: 'circle', x: 200, y: 500, r: 50, move: {x: 600, seconds: 2}}]);
  assert.ok(x < 150 && x + w > 850);
  assert.equal(bounds([{shape: 'circle', x: 500, y: 500, r: 5}])[2], 520);
  assert.deepEqual(bounds([{shape: 'path', d: 'M10 10h50v50z'}]), [0, 0, 1000, 1000]);
  assert.deepEqual(bounds([]), [0, 0, 1000, 1000]);
});

test('every picture of a scene is found and changed on its own', () => {
  const gallery = {pictures: [{search: 'a'}, {search: 'b', src: 'b.jpg'}]};
  assert.deepEqual(slots(gallery).map((s) => s.key), ['pictures.0', 'pictures.1']);
  assert.deepEqual(withSlot(gallery, 'pictures.0', {src: 'a.jpg'}), {pictures: [{search: 'a', src: 'a.jpg'}, {search: 'b', src: 'b.jpg'}]});
  assert.deepEqual(mapSrc(gallery, (f) => `x/${f}`), {pictures: [{search: 'a'}, {search: 'b', src: 'x/b.jpg'}]});
  assert.deepEqual(slots({search: 'one', caption: 'two'}).map((s) => s.key), ['']);
  assert.deepEqual(slots({text: 'Why', items: [{text: 'x'}]}), []);
});

test('a moving picture always covers its frame', () => {
  for (const move of MOVES) for (const [lw, lh] of [[1920, 1080], [1920, 2880], [2400, 1080]]) for (const focus of [[0.5, 0.5], [0, 1], [0.95, 0.1]] as [number, number][]) for (let t = 0; t <= 1; t += 0.05) {
    const c = camera(move, t, 5, [1920, 1080], [lw, lh], focus);
    assert.ok(c.s >= 1 && c.x <= 0.01 && c.y <= 0.01 && c.x + lw * c.s >= 1919.99 && c.y + lh * c.s >= 1079.99, `${move} ${t}`);
  }
});
