import {Easing, interpolate} from 'remotion';

// Motion vocabulary measured from the reference style:
// fast eased entry (3-14 frames), long still hold, 2-3 frame fade out.
export const easeOut = Easing.bezier(0.16, 1, 0.3, 1);
export const easeInOut = Easing.bezier(0.65, 0, 0.35, 1);
export const easeIn = Easing.bezier(0.5, 0, 0.75, 0);

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 0 -> 1 progress of an entry starting at `delay` frames and lasting `dur` frames. */
export const enter = (frame: number, delay = 0, dur = 9, easing = easeOut) =>
  interpolate(frame, [delay, delay + Math.max(1, dur)], [0, 1], {...clamp, easing});

/** 1 -> 0 fade over the last `exitFrames` of a sequence `total` frames long. */
export const exit = (frame: number, total: number, exitFrames = 3) =>
  interpolate(frame, [total - exitFrames, total], [1, 0], clamp);

/** Number that counts from `from` to `to` between frames [start, start+dur]. */
export const countUp = (
  frame: number,
  from: number,
  to: number,
  start: number,
  dur: number,
  easing: (t: number) => number = (t) => t,
) => interpolate(frame, [start, start + Math.max(1, dur)], [from, to], {...clamp, easing});

export const fmt = (v: number, decimals = 0) =>
  v.toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals});

/** Decimal places used by a number written as a string, e.g. "29.5" -> 1. */
export const decimalsOf = (v: number | string) => {
  const s = String(v);
  const i = s.indexOf('.');
  return i === -1 ? 0 : s.length - i - 1;
};

export const sec = (s: number, fps: number) => Math.round(s * fps);

/** Overshoot pop (scale) used for dots, checks and cards: 0 -> ~1.08 -> 1. */
export const pop = (frame: number, delay = 0, dur = 10) => {
  const t = Math.min(1, Math.max(0, (frame - delay) / dur));
  if (t <= 0) return 0;
  return Easing.out(Easing.back(1.7))(t);
};

/** Characters visible for a typewriter that types `cps` characters per second. */
export const typed = (text: string, frame: number, fps: number, cps = 28, delay = 0) =>
  text.slice(0, Math.max(0, Math.floor(((frame - delay) / fps) * cps)));
