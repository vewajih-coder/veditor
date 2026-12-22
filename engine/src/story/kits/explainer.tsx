// Explainer 1. A full explainer on a still dark ground: the exact spoken phrase on a rounded tag, one framed picture per idea
// right under it, numbered lists with the current point lit, big stacked numbers. Calm: fade up, then hold. One idea a screen.
import React from 'react';
import {fmt} from '../../lib/anim';
import {face, useTimes} from '../kit';
import type {Slot} from '../slots';
import {mixed} from '../style/material';
import {noStop, num, places} from '../values';
import {Big, Txt, clamp, ease, part, useFrame, type At, type Kit, type S} from './base';
import {Drawn, Frame, Ground, Rise, Stack, Tag, drawingSaid, drawingsFor, rise} from './tagged';

/** Everything inside 12 to 13 percent of the edges. */
const useSafe = () => { const {W, H, tall} = useFrame(); return {x: W * 0.125, y: H * (tall ? 0.14 : 0.12), w: W * 0.75, h: H * (tall ? 0.72 : 0.76)}; };

/** The tag right above the picture; with a large picture it sits on its lower left corner. */
const TagAndPicture: React.FC<{text: string; pic?: Slot; dur: number}> = ({text, pic, dur}) => {
  const {W, u, tall} = useFrame(), s = useSafe(), big = !!pic?.src && !tall;
  if (big) {
    const b = part(s, 0, 0, 1, 0.92);
    return <><Frame p={pic} b={b} at={0} push={0.04} dur={dur} /><Tag text={text} x={b.x + 24 * u} y={b.y + b.h - (W * 3.35) / 100 - 40 * u} left max={b.w * 0.8} at={6} /></>;
  }
  return <><Tag text={text} x={W / 2} y={s.y} at={0} /><Frame p={pic} b={part(s, 0.08, 0.16, 0.84, 0.82)} at={5} push={0.03} dur={dur} /></>;
};

const Title: S<{text: string; accent?: string; kicker?: string; number?: number}> = ({p}) => {
  const {W} = useFrame(), s = useSafe(), chapter = [p.number !== undefined ? `${p.number}` : '', p.kicker ?? ''].filter(Boolean).join('  ');
  return <><Ground />{chapter && <Tag text={chapter} x={W / 2} y={s.y + s.h * 0.14} size={5.4} at={0} />}<Stack text={p.text} accent={p.accent} b={part(s, 0.04, chapter ? 0.36 : 0.2, 0.92, 0.5)} at={chapter ? 6 : 0} max={(W * 8.4) / 100} /></>;
};

/** The sentence as said, on its tag, with the drawing that says it. */
const Statement: S<{text: string; accent?: string | string[]; picture?: Slot}> = ({p, dur}) => {
  const {W} = useFrame(), s = useSafe();
  if (p.picture) return <><Ground /><TagAndPicture text={p.text} pic={p.picture} dur={dur} /></>;
  // A drawing only when the words name one; otherwise the sentence alone, big and centred, never a stand-in figure.
  const one = drawingSaid(p.text);
  if (!one) return <><Ground /><Stack text={p.text} accent={p.accent} b={part(s, 0.04, 0.22, 0.92, 0.56)} at={0} max={(W * 6.2) / 100} /></>;
  return <><Ground /><Tag text={p.text} x={W / 2} y={s.y} at={0} max={s.w} /><Drawn name={one} b={part(s, 0.25, 0.26, 0.5, 0.66)} at={6} long={14} /></>;
};

/** Numbered circles with a pill for each point. The point being said is lit, the ones before keep an outline. */
const List: S<{title?: string; items: ({text: string; note?: string} & At)[]}> = ({p, dur}) => {
  const {f, c, t, u, tall} = useFrame(), s = useSafe(), times = useTimes(p.items, dur, 8), top = p.title ? 0.16 : 0, area = tall ? part(s, 0, top, 1, 1 - top) : part(s, 0, top, 0.62, 1 - top), n = p.items.length, h = area.h / Math.max(n, 3), dot = Math.min(h * 0.6, 118 * u);
  const now = times.reduce((k, t, i) => (f >= t ? i : k), -1);
  return (
    <>
      <Ground />
      {p.title && <Tag text={p.title} x={area.x} y={s.y} left at={0} max={area.w} />}
      {p.items.map((it, i) => {
        const y = area.y + i * h + (h - dot) / 2, on = i === now, gone = i < now, q = rise(f, times[i]);
        return (
          <div key={i} style={{position: 'absolute', left: area.x, top: y, width: area.w, height: dot, display: 'flex', alignItems: 'center', gap: 22 * u, opacity: q, transform: `translateY(${(1 - q) * 9 * u}px)`}}>
            <div style={{width: dot, height: dot, flex: 'none', borderRadius: '50%', display: 'grid', placeItems: 'center', fontFamily: 'Archivo Black', fontSize: dot * 0.46, color: '#FFFFFF', background: on ? c.primary : 'transparent', boxShadow: `inset 0 0 0 ${3 * u}px ${on ? c.primary : gone ? mixed(c.info, 80, c.background) : mixed(c.info, 40, c.background)}`}}>{i + 1}</div>
            <div style={{position: 'relative', flex: 1, height: dot, borderRadius: dot / 2, background: on ? mixed(c.primary, 22, c.background) : mixed(c.info, 12, c.background), boxShadow: `inset 0 0 0 ${2 * u}px ${on ? c.primary : 'transparent'}`}}>
              <span style={{position: 'absolute', left: dot * 0.45, right: dot * 0.45, top: 0, bottom: 0, display: 'flex', alignItems: 'center', ...face(t, it.text, 'title'), fontSize: Math.min(dot * 0.4, (area.w - dot * 2.3) / Math.max(1, noStop(it.text).length * 0.62)), color: '#FFFFFF', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>{noStop(it.text)}</span>
            </div>
          </div>
        );
      })}
      {!tall && <Drawn name={drawingsFor(p.items.map((x) => x.text).join(' '))[0]} b={part(s, 0.68, 0.2, 0.32, 0.6)} at={times[0] ?? 0} />}
    </>
  );
};

/** The number, big and stacked, counting up; the label on its tag under it, and progress dashes filling in. */
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string}> = ({p, dur}) => {
  const {f, W, c, u} = useFrame(), s = useSafe(), go = ease(f, 3, Math.min(30, dur * 0.35)), dashes = 10;
  return (
    <>
      <Ground />
      <Rise at={0}><Big text={`${p.prefix ?? ''}${fmt(num(p.value) * go, places(p.value))}${p.suffix ?? ''}`} box={part(s, 0.1, 0.12, 0.8, 0.42)} kind="display" color="#FFFFFF" /></Rise>
      {p.label && <Tag text={p.label} x={W / 2} y={s.y + s.h * 0.6} at={10} />}
      {Array.from({length: dashes}, (_, i) => <div key={i} style={{position: 'absolute', left: s.x + s.w * 0.2 + (i * s.w * 0.6) / dashes, top: s.y + s.h * 0.88, width: (s.w * 0.6) / dashes - 10 * u, height: 8 * u, borderRadius: 4 * u, background: clamp(go * dashes - i) > 0.5 ? c.primary : mixed(c.info, 30, c.background)}} />)}
    </>
  );
};

const Image: S<Slot> = ({p, dur}) => <><Ground />{p.caption ? <TagAndPicture text={p.caption} pic={{...p, src: p.src}} dur={dur} /> : <Frame p={p} b={useSafe()} push={0.05} dur={dur} />}</>;

const Quote: S<{text: string; who: string}> = ({p}) => {
  const {W} = useFrame(), s = useSafe();
  return <><Ground /><Stack text={`“${noStop(p.text)}”`} b={part(s, 0.04, 0.12, 0.92, 0.58)} max={(W * 5) / 100} at={0} /><Tag text={p.who} x={W / 2} y={s.y + s.h * 0.78} at={14} /></>;
};

/** Two framed sides, each with its tag on top and its points under it. */
const Versus: S<{title?: string; left: {title: string; points?: string[]}; right: {title: string; points?: string[]}}> = ({p}) => {
  const {c, u, tall} = useFrame(), s = useSafe(), g = 40 * u, side = (k: 0 | 1) => tall ? part(s, 0, 0.08 + k * 0.48, 1, 0.42) : part(s, k * 0.52, 0.12, 0.48, 0.8);
  return (
    <>
      <Ground />
      {([p.left, p.right] as const).map((x, k) => {
        const b = side(k as 0 | 1);
        return (
          <Rise key={k} at={k * 10}>
            <div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, boxSizing: 'border-box', border: `${3 * u}px solid ${k ? c.primary : mixed(c.info, 70, c.background)}`, borderRadius: 14 * u, background: mixed(c.info, 10, c.background), boxShadow: `0 ${18 * u}px ${44 * u}px ${mixed('#000000', 70, c.background)}`}} />
            {(x.points?.length || drawingSaid(x.title)) && <Tag text={x.title} x={b.x + b.w / 2} y={b.y + g * 0.6} at={k * 10 + 2} max={b.w * 0.9} />}
            {x.points?.length ? <Txt text={x.points.join(' · ')} box={part(b, 0.1, 0.36, 0.8, 0.52)} max={44 * u} kind="body" weight={700} color="#FFFFFF" at={k * 10 + 6} />
              // No points: the side is never an empty box. It shows the drawing its words name, or the words themselves, big.
              : drawingSaid(x.title) ? <Drawn name={drawingSaid(x.title)!} b={part(b, 0.15, 0.3, 0.7, 0.6)} at={k * 10 + 6} long={14} />
              : <Txt text={x.title} box={part(b, 0.08, 0.32, 0.84, 0.5)} max={64 * u} kind="title" color="#FFFFFF" at={k * 10 + 6} />}
          </Rise>
        );
      })}
    </>
  );
};

export const explainer: Kit = {
  full: true,
  scenes: {title: Title, statement: Statement, list: List, number: Number_, image: Image, quote: Quote, versus: Versus},
  sample: {still: 40, scenes: [
    {start: 0, end: 2.6, type: 'title', props: {text: 'Attention is the new oil', accent: 'attention', number: 1, kicker: 'Why it matters'}},
    {start: 2.6, end: 5.4, type: 'statement', props: {text: 'Everyone is watching their phone'}},
    {start: 5.4, end: 9.4, type: 'list', props: {title: 'Three habits', items: [{text: 'Post every day'}, {text: 'Answer every comment'}, {text: 'Film the real work'}]}},
    {start: 9.4, end: 12, type: 'number', props: {value: 80, suffix: ' a week', label: 'Videos we post'}},
  ]},
};
