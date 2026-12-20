// What a style has to supply so that every animation can be drawn in it. An animation knows what is shown, when, and where.
// A piece is how this one style makes it and moves it: a connector is wool in one and a lit road in another.
// Every piece is placed in pixels of the whole frame and laid on top of the ones before it.
import type React from 'react';
import type {Box} from '../box';
import type {Slot} from '../slots';
import type {Pt} from './things';

export type Mood = 'glad' | 'worried' | 'thinking' | 'talking';
export type Pieces = {
  /** The whole background. `low`: things stand on a ground at this height, from 0 to 1 of the frame. */
  World: React.FC<{seed: string; i?: number; low?: number}>;
  /** The heading of a graphic. */
  Head: React.FC<{text: string; b: Box}>;
  /** Words on the background. */
  Words: React.FC<{text: string; b: Box; max: number; at?: number; accent?: string | string[]; align?: 'left' | 'center'; tone?: 'text' | 'main' | 'soft'; kind?: 'title' | 'body'}>;
  /** One large figure. */
  Big: React.FC<{text: string; b: Box; at?: number; i?: number; align?: 'left' | 'center'}>;
  /** A surface with words on it. `say`: somebody says this, and the Pt is where they are. `pic`: an object is laid there, so no words. */
  Card: React.FC<{b: Box; at?: number; i?: number; hot?: boolean; big?: string; text?: string; note?: string; say?: Pt; align?: 'left' | 'center'; pic?: 'top' | 'right'}>;
  /** A short name next to something, in the middle of the box. */
  Tag: React.FC<{text: string; b: Box; at?: number; i?: number; max?: number}>;
  /** Something bigger that other pieces lie on. */
  Frame: React.FC<{b: Box; kind: 'sheet' | 'board' | 'phone' | 'window' | 'half'; at?: number; i?: number}>;
  /** Words on a Frame. */
  Ink: React.FC<{text: string; b: Box; max: number; at?: number; align?: 'left' | 'center'; kind?: 'title' | 'body'; tone?: 'text' | 'main' | 'soft'; on?: 'sheet' | 'board' | 'phone' | 'window' | 'half'}>;
  /** From a to b, as far as `go`. `bend` is how far the middle is to the side, in shares of its length. */
  Link: React.FC<{a: Pt; b: Pt; go: number; i?: number; bend?: number; arrow?: boolean}>;
  Dot: React.FC<{at: Pt; r: number; from?: number; i?: number; text?: string; hot?: boolean}>;
  /** Stands on the bottom of its box and grows as high as `go` of it. */
  Bar: React.FC<{b: Box; go: number; i?: number; hot?: boolean}>;
  /** A large round shape others lie on, or a share of a whole when `share` is given, from 0 to 1. */
  Round: React.FC<{at: Pt; r: number; from?: number; i?: number; share?: number; clear?: boolean}>;
  /** Any solid shape. */
  Block: React.FC<{pts: Pt[]; at?: number; i?: number; dim?: boolean}>;
  Person: React.FC<{b: Box; at?: number; i?: number; mood?: Mood; left?: boolean}>;
  /** An object of things.ts. `apart`: 0 to 1, its parts pulled away from each other. `only`: just the first so many parts. */
  Thing: React.FC<{what?: string; b: Box; at?: number; i?: number; apart?: number; dim?: boolean; turn?: number}>;
  /** A photo or a clip, the way this style shows one. */
  Pic: React.FC<{p: Slot & {thing?: string}; b: Box; at?: number; i?: number; dur: number}>;
  /** The land of the world. A point of the map (2000 by 1000) is at x * k + dx, y * k + dy. */
  Earth: React.FC<{k: number; dx: number; dy: number; at?: number}>;
  /** Around what matters. */
  Ring: React.FC<{b: Box; at: number}>;
};

const cut = (b: Box, x: number, y: number, w: number, h: number): Box => ({x: b.x + b.w * x, y: b.y + b.h * y, w: b.w * w, h: b.h * h});
/** Where the words of a Card go: the whole of it, or what an object on it leaves. */
export const wordsIn = (b: Box, pic?: 'top' | 'right', tight = 0.08): Box => (pic === 'top' ? cut(b, 0.07, 0.5, 0.86, 0.4) : pic === 'right' ? cut(b, 0.06, 0.1, 0.6, 0.78) : cut(b, tight, 0.1, 1 - 2 * tight, 0.78));
