// How loud the music is at every moment, and where it starts again. The same as in studio/sounds.py, which writes the tracks
// for Premiere: shared/sound-check.json holds both to the same numbers.
export type Music = {file: string; name: string; seconds: number; bpm: number | null; beats: number[]; volume: number; duck: number; from: number};
export type Effect = {id: string; file: string; name: string; seconds: number; peak: number; at: number; volume: number; suggested?: boolean;
  /** How much lower it is while somebody speaks. */ duck?: number;
  /** The graphic it belongs to, and when that one ends if the sound is baked into it. */ scene?: string; until?: number;
  /** What was asked of earshot, the design it used and which take. */ words?: string; sound?: string; seed?: number; why?: string};
/** Off, on a track of their own, or inside the graphics. */
export type Sfx = 'track' | 'baked' | 'off';
export type Loop = {at: number; long: number; cross: number; first: boolean; last: boolean};
type Span = [number, number];

const FPS = 30, BEFORE = 0.15, AFTER = 0.6, JOINED = 0.6, ENDING = 1.5, LEAVES = 0.15;
const share = (x: number) => Math.min(1, Math.max(0, x));
const onFrame = (t: number) => Math.round(t * FPS) / FPS;

export const speech = (words: {start: number; end: number}[]): Span[] => {
  const out: Span[] = [];
  for (const w of [...words].sort((a, b) => a.start - b.start)) {
    const last = out[out.length - 1];
    if (last && w.start - last[1] <= JOINED) last[1] = Math.max(last[1], w.end);
    else out.push([w.start, w.end]);
  }
  return out;
};

export const loops = (m: Pick<Music, 'seconds' | 'bpm' | 'from'>, duration: number): Loop[] => {
  const long = Math.max(0.5, m.seconds - onFrame(m.from || 0)), beat = m.bpm ? 60 / m.bpm : 0;
  const period = long < 4 ? long : beat ? Math.floor((long - 1) / beat) * beat : long - 1, cross = Math.min(1, long - period);
  const out: Loop[] = [];
  for (let n = 0; n * period < duration - 0.05; n++) out.push({at: onFrame(n * period), long: period + cross, cross, first: !n, last: (n + 1) * period >= duration - 0.05});
  return out;
};

export const level = (m: Pick<Music, 'volume' | 'duck'>, spoken: Span[], t: number, duration: number) => {
  let down = 0;
  for (const [a, b] of spoken) if (t > a - BEFORE && t < b + AFTER) down = Math.max(down, share(t < a ? 1 - (a - t) / BEFORE : 1 - (t - b) / AFTER));
  return 10 ** (m.volume / 20) * Math.cos(down * Math.acos(10 ** (-Math.max(0, m.duck) / 20))) * Math.cos((share((t - (duration - ENDING)) / ENDING) * Math.PI) / 2);
};

/** An effect's loudness at a moment of the video: lower under the voice, and gone with its own graphic when it is baked in. */
export const under = (e: Pick<Effect, 'volume' | 'duck' | 'until'>, spoken: Span[], t: number) =>
  level({volume: e.volume, duck: e.duck ?? 0}, spoken, t, Infinity) * (e.until === undefined ? 1 : Math.sin((share((e.until - t) / LEAVES) * Math.PI) / 2));

/** The effects as they are played. The same as heard() in studio/sounds.py. */
export const heard = (effects: Effect[], scenes: {id: string; start: number; end: number}[], sfx: Sfx = 'track'): Effect[] =>
  sfx === 'off' ? [] : sfx === 'track' ? effects : effects.map((e) => {
    const s = scenes.find((x) => x.id === e.scene && x.start - 0.1 <= e.at && e.at <= x.end) ?? scenes.find((x) => x.start <= e.at && e.at < x.end);
    return s ? {...e, at: Math.max(e.at, s.start + Math.min(e.peak, 0.4)), until: s.end, scene: s.id} : e;
  });

export const crossing = (l: Loop, t: number) => {
  const c = Math.max(1e-6, l.cross);
  return (l.first ? 1 : Math.sin((share(t / c) * Math.PI) / 2)) * (l.last ? 1 : Math.cos((share((t - (l.long - l.cross)) / c) * Math.PI) / 2));
};

/** The beats of the music as they fall in the video. */
export const beatsOn = (m: Music, duration: number) => {
  const start = onFrame(m.from || 0);
  return loops(m, duration).flatMap((l) => m.beats.filter((b) => b - start >= 0 && b - start < (l.last ? l.long : l.long - l.cross) && l.at + b - start < duration).map((b) => l.at + b - start));
};
