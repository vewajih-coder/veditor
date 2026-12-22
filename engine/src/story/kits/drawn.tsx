// Script scenes 1. Each line becomes a small drawn scene with almost no words: flat line drawings on a ground line, the one
// thing that matters filled in the main colour. A number may stand on a sign inside the picture; nothing else is written.
// Drawings trace themselves in a third to half a second, then hold. One idea a scene.
import React from 'react';
import {fmt} from '../../lib/anim';
import {useTimes} from '../kit';
import type {Slot} from '../slots';
import {mixed} from '../style/material';
import {num, places} from '../values';
import {Big, Svg, clamp, ease, part, useFrame, type At, type Kit, type S} from './base';
import {Drawn, Frame, Ground, Rise, drawingsFor} from './tagged';

/** The stage: a thin ground line and the room in which the drawings stand. */
const useStage = () => { const {W, H, tall} = useFrame(); return {x: W * 0.12, y: H * (tall ? 0.22 : 0.16), w: W * 0.76, h: H * (tall ? 0.5 : 0.62)}; };
const Floor: React.FC<{at?: number}> = ({at = 0}) => {
  const {f, c, u} = useFrame(), s = useStage(), go = ease(f, at, 14), y = s.y + s.h;
  return <Svg><line x1={s.x + s.w * (0.5 - go / 2)} x2={s.x + s.w * (0.5 + go / 2)} y1={y} y2={y} stroke={mixed(c.info, 60, c.background)} strokeWidth={4 * u} strokeLinecap="round" /></Svg>;
};

/** The main drawing in the middle, two smaller ones beside it, all standing on the line. */
const Scene: React.FC<{text: string; at?: number}> = ({text, at = 0}) => {
  const s = useStage(), [main, a, b] = drawingsFor(text, 3);
  return <><Floor at={at} /><Drawn name={a} b={part(s, 0.02, 0.52, 0.26, 0.48)} at={at + 8} long={12} /><Drawn name={main} b={part(s, 0.27, 0.02, 0.46, 0.98)} at={at + 2} long={16} /><Drawn name={b} b={part(s, 0.72, 0.52, 0.26, 0.48)} at={at + 12} long={12} /></>;
};

const Title: S<{text: string}> = ({p}) => <><Ground /><Scene text={p.text} /></>;
const Statement: S<{text: string}> = ({p}) => <><Ground /><Scene text={p.text} /></>;
const Quote: S<{text: string}> = ({p}) => <><Ground /><Scene text={p.text} /></>;

/** The number on a sign held up in the scene, and the drawing of what is counted beside it. */
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string}> = ({p, dur}) => {
  const {f, c, u} = useFrame(), s = useStage(), go = ease(f, 6, Math.min(28, dur * 0.35)), sign = part(s, 0.08, 0.1, 0.5, 0.56), [what] = drawingsFor(`${p.label ?? ''} ${p.suffix ?? ''}`);
  return (
    <>
      <Ground /><Floor />
      <Svg><line x1={sign.x + sign.w / 2} x2={sign.x + sign.w / 2} y1={sign.y + sign.h} y2={s.y + s.h} stroke={mixed(c.info, 70, c.text)} strokeWidth={6 * u} strokeLinecap="round" opacity={clamp(f / 6)} /></Svg>
      <Rise at={2}><div style={{position: 'absolute', left: sign.x, top: sign.y, width: sign.w, height: sign.h, borderRadius: 16 * u, background: c.primary, boxShadow: `0 ${16 * u}px ${36 * u}px ${mixed('#000000', 70, c.background)}`}} /><Big text={`${p.prefix ?? ''}${fmt(num(p.value) * go, places(p.value))}${p.suffix ?? ''}`} box={part(sign, 0.1, 0.16, 0.8, 0.68)} kind="display" color="#FFFFFF" /></Rise>
      <Drawn name={what} b={part(s, 0.62, 0.3, 0.36, 0.7)} at={10} />
    </>
  );
};

/** Steps on a line: one drawing for each point, each traced as it is said, joined by a dashed path. */
const List: S<{items: ({text: string} & At)[]}> = ({p, dur}) => {
  const {f, c, u} = useFrame(), s = useStage(), times = useTimes(p.items, dur, 6), n = p.items.length, w = s.w / n, used = new Set<string>();
  const names = p.items.map((it) => { const pick = drawingsFor(it.text, 4).find((d) => !used.has(d)) ?? 'bulb'; used.add(pick); return pick; });
  return (
    <>
      <Ground /><Floor />
      <Svg>{p.items.slice(1).map((_, i) => { const go = ease(f, times[i + 1] - 4, 8), x1 = s.x + w * (i + 0.8), x2 = s.x + w * (i + 1.2), y = s.y + s.h * 0.55; return <line key={i} x1={x1} x2={x1 + (x2 - x1) * go} y1={y} y2={y} stroke={mixed(c.info, 70, c.background)} strokeWidth={4 * u} strokeDasharray={`${10 * u} ${10 * u}`} strokeLinecap="round" />; })}</Svg>
      {names.map((d, i) => <Drawn key={i} name={d} b={{x: s.x + w * i + w * 0.12, y: s.y + s.h * 0.3, w: w * 0.76, h: s.h * 0.62}} at={times[i]} long={12} />)}
    </>
  );
};

/** A real picture, seen through a drawn window frame standing in the scene. */
const Image: S<Slot> = ({p, dur}) => { const s = useStage(); return <><Ground /><Floor /><Frame p={p} b={part(s, 0.1, 0.02, 0.8, 0.9)} push={0.04} dur={dur} /></>; };

export const drawn: Kit = {
  full: true,
  scenes: {title: Title, statement: Statement, quote: Quote, number: Number_, list: List, image: Image},
  sample: {still: 30, scenes: [
    {start: 0, end: 3, type: 'statement', props: {text: 'Oil ran the factories of the last century'}},
    {start: 3, end: 6, type: 'statement', props: {text: 'Now attention runs the phones in every hand'}},
    {start: 6, end: 9.5, type: 'list', props: {items: [{text: 'Dig'}, {text: 'Grow'}, {text: 'Win'}]}},
    {start: 9.5, end: 12, type: 'number', props: {value: 80, label: 'videos a week'}},
  ]},
};
