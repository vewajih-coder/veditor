// node --test src/story/titles.test.ts
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyTitles, cleanTitle, spotBox, sweepWord, titleProps, titleStyleId, unclash} from './titleset.ts';

const box = {x: 100, y: 50, w: 1000, h: 600};

test('a title never ends with a full stop, on any line', () => {
  assert.equal(cleanTitle('Make it  simple.\n\nOne idea.'), 'Make it simple\nOne idea');
  assert.equal(cleanTitle('Wait for it...'), 'Wait for it...');
});

test('the video sets look and animation, one title can change its own', () => {
  const set = {look: 'card' as const, anim: 'rise' as const, each: {a: {anim: 'type' as const, colour: 'primary' as const}}};
  assert.deepEqual(titleProps({text: 'Hi.'}, set), {text: 'Hi', look: 'card', anim: 'rise'});
  const own = titleProps({text: 'Hi'}, set, set.each.a);
  assert.equal(own.anim, 'type');
  assert.equal(own.colour, 'primary');
  // Unknown values are left out, and 'style' means the style's own drawing.
  assert.deepEqual(titleProps({text: 'Hi', look: 'card'}, {look: 'style', anim: 'zoom' as any}), {text: 'Hi'});
});

test('edited text and highlight replace the storyboard, an empty text does not', () => {
  assert.equal(titleProps({text: 'Old'}, {}, {text: 'New\nline.', accent: 'line'}).text, 'New\nline');
  assert.equal(titleProps({text: 'Old'}, {}, {text: '  '}).text, 'Old');
  assert.equal(titleProps({text: 'Old', accent: 'Old'}, {}, {accent: ''}).accent, undefined);
});

test('titles never overlap and stay at least a second', () => {
  const out = unclash([{start: 0, end: 3}, {start: 2, end: 2.5}, {start: 6, end: 8}]);
  assert.deepEqual(out.map((s) => [s.start, s.end]), [[0, 3], [3, 4], [6, 8]]);
});

test('only titles change, by id, with new times', () => {
  const scenes = [{id: 'a', start: 0, end: 2, type: 'title', props: {text: 'One.'}}, {id: 'b', start: 2, end: 5, type: 'list', props: {items: []}}, {id: 'c', start: 5, end: 7, type: 'title', props: {text: 'Two'}}];
  assert.equal(applyTitles(scenes, null), scenes);
  const out = applyTitles(scenes, {anim: 'pop', each: {c: {start: 1, end: 1.2}}});
  assert.equal(out[1], scenes[1]);
  assert.deepEqual([out[0].props.text, out[0].props.anim], ['One', 'pop']);
  // c was moved under a, so it waits for a to end and keeps a second.
  assert.deepEqual([out[2].start, out[2].end], [2, 3]);
});

test('positions stay inside the safe box, and 9:16 is always centred', () => {
  for (const spot of ['centre', 'upper', 'lower', 'left', 'right', undefined]) {
    const b = spotBox(box, spot, false);
    assert.ok(b.x >= box.x && b.y >= box.y && b.x + b.w <= box.x + box.w + 1e-9 && b.y + b.h <= box.y + box.h + 1e-9, String(spot));
    // Nothing starts in the top left corner.
    assert.ok(!(b.x === box.x && b.y === box.y && b.w < box.w), String(spot));
    const t = spotBox(box, spot, true);
    assert.ok(Math.abs(t.x + t.w / 2 - (box.x + box.w / 2)) < 1e-6 && Math.abs(t.y + t.h / 2 - (box.y + box.h / 2)) < 1e-6);
  }
});

test('a highlight sweep marks the chosen word or the longest one', () => {
  assert.equal(sweepWord('Make it simple', 'it'), 'it');
  assert.equal(sweepWord('Make it simple.'), 'simple');
});

test('saved title styles get a plain id', () => {
  assert.equal(titleStyleId('  Calm Card! 2 '), 'calm-card-2');
  assert.equal(titleStyleId('!!!'), 'title-style');
});
