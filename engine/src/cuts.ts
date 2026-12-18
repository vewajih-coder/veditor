// Where a talking-head recording is cut. The screen works this out live; the renderer follows the list it saves.
// Times are seconds in the recording. Pieces are whole frames: [first frame kept, first frame not kept].

export const HOP = 0.01; // one level every 10 ms

export type Range = [number, number];
export type Sentence = {text: string; start: number; end: number};
/** He cut or kept this stretch by hand. Later ones win. */
export type Edit = {a: number; b: number; keep: boolean};
export type CutSettings = {
  threshold: number | null; // dB; null = chosen from the recording
  pause: number; // ms, shorter pauses stay
  pad: number; // ms left before and after speech
  fade: number; // frames of audio crossfade at each cut
};
export const defaults: CutSettings = {threshold: null, pause: 450, pad: 120, fade: 3};

/** Between the room's noise and the voice, nearer the noise so quiet word endings survive. */
export const autoThreshold = (levels: number[]): number => {
  const heard = levels.filter((v) => v > -85).sort((a, b) => a - b);
  if (!heard.length) return -40;
  const at = (q: number) => heard[Math.floor(q * (heard.length - 1))];
  const [noise, voice] = [at(0.08), at(0.9)];
  return Math.round(Math.min(voice - 12, Math.max(noise + 5, noise + (voice - noise) * 0.35)));
};

const merge = (list: Range[], gap: number): Range[] => {
  const out: Range[] = [];
  for (const [a, b] of [...list].sort((x, y) => x[0] - y[0])) {
    const last = out[out.length - 1];
    if (last && a - last[1] <= gap) last[1] = Math.max(last[1], b);
    else if (b > a) out.push([a, b]);
  }
  return out;
};
const without = (list: Range[], a: number, b: number): Range[] =>
  list.flatMap(([x, y]): Range[] => (b <= x || a >= y ? [[x, y]] : [[x, Math.min(y, a)], [Math.max(x, b), y]].filter(([p, q]) => q > p) as Range[]));

/** The stretches with speech in them, with room around each. */
export const speech = (levels: number[], s: CutSettings): Range[] => {
  const limit = s.threshold ?? autoThreshold(levels);
  const loud: Range[] = [];
  for (let i = 0; i < levels.length; i++) {
    if (levels[i] < limit) continue;
    let j = i;
    while (j < levels.length && levels[j] >= limit) j++;
    loud.push([i * HOP, j * HOP]);
    i = j;
  }
  // Join across short pauses first, then drop clicks that stand alone.
  const end = levels.length * HOP;
  return merge(
    merge(loud, s.pause / 1000).filter(([a, b]) => b - a >= 0.05).map(([a, b]): Range => [Math.max(0, a - s.pad / 1000), Math.min(end, b + s.pad / 1000)]),
    0,
  );
};

/** The quietest moment close to `t`, so a cut between two sentences does not clip a word. */
const quiet = (levels: number[], t: number, reach = 0.15): number => {
  const mid = Math.round(t / HOP);
  let best = Math.min(levels.length - 1, Math.max(0, mid));
  for (let d = 0; d <= reach / HOP; d++) for (const i of [mid - d, mid + d]) if (i >= 0 && i < levels.length && levels[i] < levels[best]) best = i;
  return (best + 0.5) * HOP;
};

/** What goes when sentence `i` is removed: from the pause before it to the pause after it. */
export const sentenceRange = (levels: number[], list: Sentence[], i: number): Range => {
  const [prev, s, next] = [list[i - 1], list[i], list[i + 1]];
  const a = prev ? quiet(levels, (prev.end + s.start) / 2) : 0;
  const b = next ? quiet(levels, (s.end + next.start) / 2) : levels.length * HOP;
  return b > a ? [a, b] : [s.start, s.end];
};

export type CutInput = {levels: number[]; sentences: Sentence[]; removed: number[]; edits: Edit[]; settings: CutSettings; fps: number; frames: number};

/** The kept pieces, in frames. */
export const pieces = ({levels, sentences, removed, edits, settings, fps, frames}: CutInput): Range[] => {
  let keep = speech(levels, settings);
  for (const i of removed) if (sentences[i]) keep = without(keep, ...sentenceRange(levels, sentences, i));
  for (const e of edits) keep = e.keep ? merge([...keep, [e.a, e.b]], 0) : without(keep, e.a, e.b);
  const least = Math.max(2, Math.round(fps * 0.1)); // nothing shorter than a tenth of a second, kept or cut
  const snapped = keep.map(([a, b]): Range => [Math.max(0, Math.floor(a * fps + 1e-6)), Math.min(frames, Math.ceil(b * fps - 1e-6))]);
  return merge(snapped, least).filter(([a, b]) => b - a >= least);
};

/** What is left out, in frames. */
export const gaps = (kept: Range[], frames: number): Range[] => {
  const out: Range[] = [];
  let at = 0;
  for (const [a, b] of kept) {
    if (a > at) out.push([at, a]);
    at = b;
  }
  if (at < frames) out.push([at, frames]);
  return out;
};

export const total = (list: Range[]) => list.reduce((n, [a, b]) => n + b - a, 0);
