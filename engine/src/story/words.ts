// Subtitles as data: which words are on screen together, and when. No React here, so it can be tested.
import type {Word} from './types';

/** Word times for a spoken line, spread over it by length. Used until the real voice gives exact ones. */
export const spread = (text: string, start: number, end: number): Word[] => {
  const words = text.split(/\s+/).filter(Boolean);
  const total = words.reduce((n, w) => n + w.length + 2, 0);
  let at = start;
  return words.map((word) => {
    const long = ((word.length + 2) / total) * (end - start);
    at += long;
    return {word, start: at - long, end: at};
  });
};

/** The words of a line after he changed its text. Words that stay keep their exact times; new ones share the time between. */
export const retime = (words: Word[], text: string): Word[] => {
  const next = text.split(/\s+/).filter(Boolean);
  if (!next.length || !words.length) return words;
  if (next.length === words.length) return words.map((w, i) => (w.word === next[i] ? w : {word: next[i], start: w.start, end: w.end}));
  const most = Math.min(next.length, words.length);
  let a = 0, b = 0;
  while (a < most && next[a] === words[a].word) a++;
  while (b < most - a && next[next.length - 1 - b] === words[words.length - 1 - b].word) b++;
  const start = a < words.length - b ? words[a].start : a ? words[a - 1].end : words[0].start;
  const end = a < words.length - b ? words[words.length - 1 - b].end : b ? words[words.length - b].start : words[words.length - 1].end;
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return [...words.slice(0, a), ...spread(next.slice(a, next.length - b).join(' '), start, Math.max(start, end)).map((w) => ({...w, start: round(w.start), end: round(w.end)})), ...words.slice(words.length - b)];
};

/** Words as spoken lines: to the end of a sentence, a pause, or 28 words. The same as lines_of() in studio/words.py. */
export const spokenLines = <T extends Word>(words: T[]): T[][] => {
  const out: T[][] = [];
  let line: T[] = [];
  words.forEach((w, i) => {
    line.push(w);
    if (/[.!?۔؟]["'”’)]?$/.test(w.word) || (words[i + 1]?.start ?? Infinity) - w.end > 0.7 || line.length >= 28) {
      out.push(line);
      line = [];
    }
  });
  return out;
};

const ENDS = /[.!?۔؟…:]["'”’)]?$/;

/** Words shown together: up to `max` letters and `most` words, a new group after a sentence or a pause. */
export const group = (words: Word[], max: number, most = 99, pause = 0.6): Word[][] => {
  const out: Word[][] = [];
  let now: Word[] = [];
  let size = 0;
  for (const w of words) {
    const last = now[now.length - 1];
    if (last && (size + w.word.length + 1 > max || now.length >= most || ENDS.test(last.word) || w.start - last.end > pause)) {
      out.push(now);
      now = [];
      size = 0;
    }
    now.push(w);
    size += w.word.length + 1;
  }
  if (now.length) out.push(now);
  // A last word on its own ("first.") takes its neighbour along.
  if (most > 2) out.forEach((g, i) => {
    const before = out[i - 1];
    if (g.length === 1 && before?.length > 2 && !ENDS.test(before[before.length - 1].word) && g[0].start - before[before.length - 1].end <= 0.6) g.unshift(before.pop()!);
  });
  return out;
};

/** The group on screen at `t`. It stays until the next one starts, but not through a long pause. */
export const showing = (groups: Word[][], t: number) => {
  for (let i = groups.length - 1; i >= 0; i--) if (t >= groups[i][0].start - 0.05) return t < groups[i][groups[i].length - 1].end + 0.5 ? groups[i] : undefined;
  return undefined;
};

export const isUrdu = (text: string) => /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
/** Hindi letters. Urdu is never written in them. */
export const isHindi = (text: string) => /[\u0900-\u097F\uA8E0-\uA8FF]/.test(text);
