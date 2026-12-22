// Hook 1. The opening of a video, about 30 seconds of short calm beats. Every picture says the line on its own: no titles,
// text only inside the picture (a sign, a number, a name tag). Centred, nothing static: each beat pushes in slowly, and comes
// in by a soft zoom through. No bursts, shakes, flashes or bounce.
import React from 'react';
import {fmt} from '../../lib/anim';
import {useTimes} from '../kit';
import type {Slot} from '../slots';
import {mixed} from '../style/material';
import {noStop, num, places} from '../values';
import {Big, Layer, Txt, clamp, ease, mix, part, useFrame, type At, type Kit, type S} from './base';
import {Drawn, Frame, Ground, Tag, drawingsFor, rise, usePush} from './tagged';

/** Comes in from a little too close and keeps moving in. */
const Beat: React.FC<{dur: number; children: React.ReactNode}> = ({dur, children}) => {
  const {f, W, H} = useFrame(), p = rise(f, 0, 9), push = usePush(dur, 0.05);
  return <Layer style={{opacity: p, transform: `scale(${mix(1.12, 1, p) * push})`, transformOrigin: `${W / 2}px ${H / 2}px`}}>{children}</Layer>;
};
const useMiddle = () => { const {W, H, tall} = useFrame(); return {x: W * 0.15, y: H * (tall ? 0.2 : 0.14), w: W * 0.7, h: H * (tall ? 0.6 : 0.72)}; };

/** A sign with the words on it, held up next to the drawing that says them: the only place a hook writes. */
const Sign: S<{text: string; accent?: string | string[]}> = ({p, dur}) => {
  const {c, u, tall} = useFrame(), m = useMiddle(), board = tall ? part(m, 0.05, 0, 0.9, 0.36) : part(m, 0, 0.18, 0.5, 0.5), pic = tall ? part(m, 0.15, 0.44, 0.7, 0.56) : part(m, 0.56, 0.08, 0.44, 0.84);
  return (
    <><Ground /><Beat dur={dur}>
      <div style={{position: 'absolute', left: board.x, top: board.y, width: board.w, height: board.h, borderRadius: 18 * u, background: mixed(c.text, 94, c.background), boxShadow: `0 ${20 * u}px ${44 * u}px ${mixed('#000000', 70, c.background)}`}} />
      <Txt text={noStop(p.text)} accent={p.accent} accentColor={c.primary} box={part(board, 0.08, 0.12, 0.84, 0.76)} max={90 * u} kind="title" color={c.background} at={4} gap={2} />
      <Drawn name={drawingsFor(p.text)[0]} b={pic} at={6} long={14} light />
    </Beat></>
  );
};

/** A wall of tiles that fills up, the number on a card in front of it. */
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string}> = ({p, dur}) => {
  const {f, c, u, tall} = useFrame(), m = useMiddle(), cols = tall ? 5 : 9, rows = tall ? 8 : 5, gap = 10 * u, tw = (m.w - gap * (cols - 1)) / cols, th = (m.h - gap * (rows - 1)) / rows, go = ease(f, 4, Math.min(36, dur * 0.4)), card = part(m, 0.2, 0.3, 0.6, 0.4);
  return (
    <><Ground /><Beat dur={dur}>
      {Array.from({length: cols * rows}, (_, i) => { const on = clamp(go * cols * rows - i); return <div key={i} style={{position: 'absolute', left: m.x + (i % cols) * (tw + gap), top: m.y + Math.floor(i / cols) * (th + gap), width: tw, height: th, borderRadius: 8 * u, background: mixed(c.info, mix(10, 34, on), c.background), boxShadow: `inset 0 0 0 ${2 * u}px ${mixed(c.info, mix(16, 46, on), c.background)}`}} />; })}
      <div style={{position: 'absolute', left: card.x, top: card.y, width: card.w, height: card.h, borderRadius: 20 * u, background: c.primary, boxShadow: `0 ${20 * u}px ${48 * u}px ${mixed('#000000', 75, c.background)}`, opacity: rise(f, 8)}} />
      <Layer style={{opacity: rise(f, 10)}}><Big text={`${p.prefix ?? ''}${fmt(num(p.value) * go, places(p.value))}${p.suffix ?? ''}${p.label ? ` / ${p.label}` : ''}`} box={part(card, 0.08, 0.18, 0.84, 0.64)} kind="display" color="#FFFFFF" /></Layer>
    </Beat></>
  );
};

/** Numbered cards that land one by one in a calm fan, a drawing on each. */
const List: S<{items: ({text: string} & At)[]}> = ({p, dur}) => {
  const {f, c, u, tall} = useFrame(), m = useMiddle(), times = useTimes(p.items, dur, 6), n = p.items.length, cw = tall ? m.w * 0.62 : Math.min(m.w / n - 20 * u, m.w * 0.3), ch = cw * 1.3;
  return (
    <><Ground /><Beat dur={dur}>
      {p.items.map((it, i) => {
        const q = rise(f, times[i], 8), mid = (n - 1) / 2, x = tall ? m.x + (m.w - cw) / 2 + (i - mid) * 24 * u : m.x + m.w / 2 - cw / 2 + (i - mid) * (cw + 20 * u), y = tall ? m.y + (m.h - ch) / 2 + (i - mid) * 40 * u : m.y + (m.h - ch) / 2, turn = tall ? (i - mid) * 4 : 0, b = {x, y, w: cw, h: ch};
        return (
          <Layer key={i} style={{opacity: q, transform: `translateY(${(1 - q) * 9 * u}px) rotate(${turn}deg)`, transformOrigin: `${x + cw / 2}px ${y + ch / 2}px`}}>
            <div style={{position: 'absolute', left: x, top: y, width: cw, height: ch, borderRadius: 18 * u, background: mixed(c.info, 16, c.background), boxShadow: `inset 0 0 0 ${3 * u}px ${mixed(c.info, 50, c.background)}, 0 ${18 * u}px ${40 * u}px ${mixed('#000000', 70, c.background)}`}} />
            <div style={{position: 'absolute', left: x + 18 * u, top: y + 18 * u, width: 56 * u, height: 56 * u, borderRadius: '50%', background: c.primary, color: '#FFFFFF', display: 'grid', placeItems: 'center', fontFamily: 'Archivo Black', fontSize: 28 * u}}>{i + 1}</div>
            <Drawn name={drawingsFor(it.text)[0]} b={part(b, 0.15, 0.2, 0.7, 0.6)} at={times[i] + 2} long={12} light />
          </Layer>
        );
      })}
    </Beat></>
  );
};

/** A person or a place: the picture framed in the middle, a name tag at its lower left. */
const Image: S<Slot> = ({p, dur}) => {
  const {u, W} = useFrame(), m = useMiddle(), b = part(m, 0.06, 0.04, 0.88, 0.92);
  return <><Ground /><Beat dur={dur}><Frame p={p} b={b} at={0} dur={dur} />{p.caption && <Tag text={p.caption} x={b.x + 30 * u} y={b.y + b.h - (W * 3.35) / 100 - 46 * u} left at={8} max={b.w * 0.7} />}</Beat></>;
};

export const hook: Kit = {
  full: true,
  scenes: {title: Sign, statement: Sign, quote: Sign, number: Number_, list: List, image: Image},
  sample: {still: 24, scenes: [
    {start: 0, end: 2.8, type: 'statement', props: {text: 'Stop making content', accent: 'Stop'}},
    {start: 2.8, end: 5.6, type: 'number', props: {value: 80, label: 'week'}},
    {start: 5.6, end: 9, type: 'list', props: {items: [{text: 'Film'}, {text: 'Post'}, {text: 'Grow'}, {text: 'Win'}]}},
    {start: 9, end: 12, type: 'statement', props: {text: 'Attention is the new oil', accent: 'attention'}},
  ]},
};
