// From one scene to the next: how a scene itself comes and goes, and what passes over the frame in between.
import React from 'react';
import {AbsoluteFill, random} from 'remotion';
import {easeIn, easeInOut, easeOut, enter} from '../../lib/anim';
import type {StyleParts} from '../../styles';
import type {Theme} from '../../theme';

type Change = StyleParts['change'];
const LONG: Record<Change, number> = {fade: 5, cut: 0, sheet: 9, iris: 10, zoom: 9, pan: 9, blur: 10, band: 8, blocks: 9, static: 5, doors: 10, slats: 9};
export const changeLong = (c: Change, dur: number) => Math.min(LONG[c], Math.floor(dur / 4));

/** The scene itself. `first` and `last`: the video starts on a full picture and ends with one. */
export const sceneMove = (c: Change, frame: number, dur: number, first: boolean): React.CSSProperties => {
  const n = changeLong(c, dur);
  if (!n) return {};
  const i = first ? 1 : enter(frame, 0, n, easeOut), o = enter(frame, dur - n, n, easeIn);
  switch (c) {
    case 'fade': return {opacity: enter(frame, 0, 3) * (1 - o)};
    case 'sheet': return {transform: `translateX(${((1 - i) * 100 - o * 100).toFixed(2)}%) rotate(${((1 - i) * 3 - o * 3).toFixed(2)}deg)`};
    case 'zoom': return {opacity: Math.min(1, i * 2) * (1 - o), transform: `scale(${(0.55 + i * 0.45 + o * 0.9).toFixed(3)})`};
    case 'pan': return {transform: `translateY(${((1 - i) * 100 - o * 100).toFixed(2)}%)`};
    case 'blur': return {opacity: i * (1 - o), filter: i < 1 || o > 0 ? `blur(${((1 - i + o) * 26).toFixed(1)}px)` : undefined, transform: `scale(${(1.05 - i * 0.05 - o * 0.05).toFixed(3)})`};
    case 'static': return {opacity: frame >= dur - 1 ? 0 : 1, transform: o > 0 || i < 1 ? `translateX(${((random(`st${frame}`) - 0.5) * 8 * (o + 1 - i)).toFixed(2)}%)` : undefined};
    default: return {opacity: frame >= dur ? 0 : 1};
  }
};

/** What passes over the frame. It covers everything at the cut, so the scenes swap unseen. */
export const Cover: React.FC<{change: Change; frame: number; dur: number; first: boolean; last: boolean; theme: Theme; turn: number}> = ({change, frame, dur, first, last, theme, turn}) => {
  const n = changeLong(change, dur), c = theme.colors;
  if (!n) return null;
  const opens = frame < n && !first, closes = frame >= dur - n && !last;
  if (!opens && !closes) return null;
  // 0: nothing covered. 1: everything.
  const p = opens ? 1 - enter(frame, 0, n, easeInOut) : enter(frame, dur - n, n - 1, easeInOut);
  const color = [c.primary, c.info, c.alt][(turn + (opens ? 0 : 1)) % 3];
  switch (change) {
    case 'band': {
      const edge = p * 125;
      return <AbsoluteFill style={{background: color, clipPath: opens ? `polygon(${125 - edge - 12}% 0, 125% 0, 125% 100%, ${125 - edge - 25}% 100%)` : `polygon(-25% 0, ${edge}% 0, ${edge - 13}% 100%, -25% 100%)`}} />;
    }
    case 'iris': return <AbsoluteFill style={{background: `radial-gradient(circle at 50% 50%, transparent ${((1 - p) * 72).toFixed(2)}%, ${c.text} ${((1 - p) * 72 + 0.25).toFixed(2)}%)`}} />;
    case 'doors': return <>{[0, 1].map((k) => <div key={k} style={{position: 'absolute', top: 0, bottom: 0, [k ? 'right' : 'left']: 0, width: `${p * 50.2}%`, background: color, [k ? 'borderLeft' : 'borderRight']: `6px solid ${c.background}`}} />)}</>;
    case 'slats': return <>{Array.from({length: 9}, (_, k) => <div key={k} style={{position: 'absolute', left: 0, right: 0, top: `${(k / 9) * 100}%`, height: '11.3%', background: color, transformOrigin: opens ? '50% 100%' : '50% 0%', transform: `scaleY(${Math.min(1, Math.max(0, p * 1.6 - (k / 9) * 0.6))})`}} />)}</>;
    case 'blocks': return (
      <svg viewBox="0 0 16 9" preserveAspectRatio="none" shapeRendering="crispEdges" style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}}>
        {Array.from({length: 144}, (_, k) => (random(`bl${k}`) < p ? <rect key={k} x={k % 16} y={Math.floor(k / 16)} width={1.02} height={1.02} fill={k % 5 ? c.background : color} /> : null))}
      </svg>
    );
    case 'static': return <AbsoluteFill style={{opacity: p}}>{Array.from({length: 26}, (_, k) => <div key={k} style={{position: 'absolute', left: 0, right: 0, top: `${random(`s${frame}${k}`) * 100}%`, height: `${random(`h${frame}${k}`) * 5}%`, background: k % 3 ? c.background : color, opacity: 0.85}} />)}</AbsoluteFill>;
    default: return null;
  }
};
