import assert from 'node:assert/strict';
import {test} from 'node:test';
import {guess} from './start.ts';

test('a short idea goes to research', () => {
  const g = guess('Why does the kettle go quiet just before it boils? https://example.org/kettle');
  assert.equal(g.kind, 'idea');
  assert.equal(g.story, false);
  assert.deepEqual(g.links, ['https://example.org/kettle']);
  assert.equal(g.name, 'Why does the kettle go quiet just before it boils');
});

test('a story idea is marked as a story', () => {
  assert.equal(guess('A short story about a baker who loses his voice').story, true);
  assert.equal(guess('ایک کہانی بادشاہ کی').story, true);
});

test('time codes, speakers or a long text are a script', () => {
  assert.equal(guess('[00:01] Hello there\n[00:04] This is it').kind, 'script');
  assert.equal(guess('Ali: hi\nSara: hello\nAli: how are you').kind, 'script');
  assert.equal(guess(Array(160).fill('word').join(' ')).kind, 'script');
});

test('a video file wins, and the rest stay sources', () => {
  const g = guess('make this fun', ['C:\\v\\talk.mp4', 'C:\\v\\notes.pdf']);
  assert.equal(g.kind, 'video');
  assert.equal(g.main, 'C:\\v\\talk.mp4');
  assert.deepEqual(g.files, ['C:\\v\\notes.pdf']);
  assert.equal(g.name, 'talk');
});

test('his own choice overrides the guess', () => {
  assert.equal(guess(Array(160).fill('word').join(' '), [], 'idea').kind, 'idea');
  assert.equal(guess('just a line', [], 'script').kind, 'script');
});

test('a subtitle file alone is a script file', () => {
  const g = guess('', ['C:\\a\\cut.srt']);
  assert.equal(g.kind, 'script');
  assert.equal(g.main, 'C:\\a\\cut.srt');
});
