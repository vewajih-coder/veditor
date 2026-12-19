// How things come in, for every movement of styles.ts. Only transform, opacity, filter and clip change, never the size
// in the layout, so text is measured the same on every frame (see Fit in kit.tsx).
import type React from 'react';
import {Easing, random} from 'remotion';
import {enter, pop} from '../../lib/anim';
import type {StyleParts} from '../../styles';

export type Motion = StyleParts['motion'];
export type From = 'up' | 'left' | 'fade' | 'grow' | 'word';

const held = (frame: number, at: number, every: number) => at + Math.floor((frame - at) / every) * every;
const back = (p: number, much = 1.7) => (p <= 0 ? 0 : p >= 1 ? 1 : Easing.out(Easing.back(much))(p));
const span = (frame: number, at: number, long: number) => Math.min(1, Math.max(0, (frame - at) / long));

/** `seed` makes two papers fall differently, the same way on every frame. */
export const come = (motion: Motion, frame: number, at: number, from: From, long = 12, seed: number | string = at): React.CSSProperties => {
  const r = (k: string) => random(`${seed}-${k}`) * 2 - 1;
  const word = from === 'word';
  if (frame < at && motion !== 'smooth') return {opacity: 0, transform: 'translateY(0)'};
  switch (motion) {
    case 'stepped': {
      // Shot on threes: it jumps, overshoots and settles.
      const p = back(span(held(frame, at, 3) + 3, at, 12), 2.4);
      const x = from === 'left' ? -1.4 : r('x') * 0.5, y = word ? 0.5 : from === 'up' ? 1 : r('y') * 0.4;
      return {opacity: 1, transform: `translate(${x * (1 - p)}em, ${y * (1 - p)}em) rotate(${r('a') * 9 * (1 - p)}deg)`};
    }
    case 'drop': {
      const p = enter(held(frame, at, 2) + 2, at, 13);
      return {opacity: Math.min(1, p * 2.5), transform: `translate(${r('x') * 1.4 * (1 - p)}em, ${(word ? -0.4 : -1.6) * (1 - p)}em) rotate(${r('a') * (word ? 8 : 14) * (1 - p)}deg) scale(${1 + (1 - p) * (word ? 0.2 : 0.35)})`};
    }
    case 'bounce': {
      const p = pop(frame, at, 15);
      const squash = Math.sin(span(frame, at, 18) * Math.PI * 2.2) * (1 - span(frame, at, 18)) * 0.16;
      return {opacity: Math.min(1, (frame - at + 1) / 3), transformOrigin: '50% 100%', transform: `translateY(${(1 - p) * (word ? 0.7 : 1.2)}em) scale(${(0.5 + p * 0.5) * (1 + squash)}, ${(0.5 + p * 0.5) * (1 - squash)})`};
    }
    case 'write': case 'chalk':
      if (word) return {}; // Words writes letter by letter itself
      return {opacity: 1, clipPath: `inset(-30% ${((1 - enter(frame, at, motion === 'chalk' ? 22 : 15, (x) => x)) * 108 - 8).toFixed(1)}% -30% -8%)`};
    case 'glide': {
      const p = enter(frame, at, Math.max(24, long * 2));
      return {opacity: p, filter: p < 1 ? `blur(${((1 - p) * 0.3).toFixed(3)}em)` : undefined, transform: `translateY(${(1 - p) * (word ? 0.35 : 0.9)}em) scale(${from === 'grow' ? 0.92 + p * 0.08 : 1})`};
    }
    case 'slam': {
      const p = back(span(frame, at, 9), 1.5);
      return {opacity: Math.min(1, (frame - at + 1) / 3), transform: `scale(${(word ? 2.2 : 1.5) - p * (word ? 1.2 : 0.5)}) rotate(${r('a') * 5 * (1 - p)}deg)`};
    }
    case 'flicker': {
      // Two short dips, then it stays on.
      const f = frame - at;
      return {opacity: f < 2 ? 0.55 : f < 5 ? 0.12 : f < 9 ? 0.85 : f < 11 ? 0.4 : 1};
    }
    case 'block': {
      const p = Math.min(1, (Math.floor((frame - at) / 2) + 1) / 5);
      return {opacity: 1, transform: `translateY(${((1 - p) * (from === 'left' ? 0 : -1.4)).toFixed(2)}em) translateX(${((1 - p) * (from === 'left' ? -1.6 : 0)).toFixed(2)}em)`};
    }
    case 'type': {
      if (word) return {};
      const p = Math.min(1, (Math.floor((frame - at) / 2) + 1) / 8);
      return {opacity: 1, clipPath: `inset(-20% ${((1 - p) * 110 - 10).toFixed(1)}% -20% -10%)`};
    }
    case 'flip': {
      const p = enter(frame, at, 12);
      return word ? {} : {opacity: 1, transformOrigin: '50% 0%', transform: `perspective(12em) rotateX(${(1 - p) * -90}deg)`};
    }
    case 'glitch': {
      const f = frame - at, left = Math.max(0, 1 - f / 10), jump = left > 0 ? r(`j${Math.floor(f / 2)}`) * left : 0;
      return {opacity: f < 1 ? 0.5 : 1, transform: `translateX(${(jump * 0.9).toFixed(2)}em) skewX(${(jump * 18).toFixed(1)}deg)`};
    }
    case 'trace': {
      const p = enter(frame, at, 20, Easing.bezier(0.45, 0, 0.2, 1));
      return {opacity: Math.min(1, p * 1.6), clipPath: p < 1 ? `inset(-40% ${((1 - p) * 120 - 20).toFixed(1)}% -40% -20%)` : undefined};
    }
    case 'push': {
      const p = span(frame, at, 6);
      const e = 1 - (1 - p) ** 3;
      return {opacity: 1, clipPath: word ? `inset(-20% -20% ${((1 - e) * 120 - 20).toFixed(1)}% -20%)` : undefined, transform: word ? `translateY(${(1 - e) * 0.8}em)` : `translate(${(from === 'left' ? -2.5 : 0) * (1 - e)}em, ${(from === 'left' ? 0 : 1.8) * (1 - e)}em)`, ...(word ? {} : {opacity: Math.min(1, p * 3)})};
    }
    case 'turn': {
      const p = enter(frame, at, 16, Easing.bezier(0.6, 0, 0.1, 1));
      return {opacity: Math.min(1, p * 3), transformOrigin: '0% 100%', transform: `rotate(${(1 - p) * (word ? -35 : -60)}deg) scale(${0.4 + p * 0.6})`};
    }
    case 'unfold': {
      const p = enter(frame, at, 26, Easing.bezier(0.6, 0, 0.1, 1));
      const cut = ((1 - p) * 50).toFixed(1);
      return {opacity: Math.min(1, p * 2), clipPath: p < 1 ? `inset(-20% ${cut}% -20% ${cut}%)` : undefined, transform: `scaleX(${0.86 + p * 0.14})`};
    }
    default: {
      const p = enter(frame, at, word ? 11 : long);
      return {opacity: p, transform: from === 'up' ? `translateY(${(1 - p) * 0.45}em)` : word ? `translateY(${(1 - p) * 0.28}em)` : from === 'left' ? `translateX(${(1 - p) * -0.6}em)` : from === 'grow' ? `scale(${0.9 + p * 0.1})` : undefined};
    }
  }
};

/** A little life while it is held: paper that was touched between two frames, glass that floats. */
export const alive = (motion: Motion, frame: number, seed: number | string): string => {
  const r = (k: string | number) => random(`${seed}-${k}`) * 2 - 1;
  if (motion === 'stepped') return `rotate(${(r(Math.floor(frame / 7)) * 0.35).toFixed(2)}deg)`;
  if (motion === 'glide') return `translateY(${(Math.sin(frame / 38 + r('b') * 3) * 0.06).toFixed(3)}em)`;
  if (motion === 'glitch') return random(`tick${Math.floor(frame / 3)}`) > 0.95 ? `translateX(${(r(frame) * 0.1).toFixed(2)}em)` : '';
  return '';
};

/** Frames between two letters, for movements that write or type. 0: whole words at once. */
export const perLetter = (motion: Motion) => (motion === 'write' ? 1.1 : motion === 'chalk' ? 1.5 : motion === 'type' ? 0.9 : 0);
