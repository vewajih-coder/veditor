import React from 'react';

import {countUp, decimalsOf, easeOut, enter, fmt, pop} from '../lib/anim';
import {colorOf} from '../lib/context';
import {Card, Kicker, OverlayBase, Placed, useOverlay} from './base';

// ---------- BigStat: one huge number that counts up, a label and a source ----------
export type BigStatProps = OverlayBase & {
  value: number | string;
  from?: number;
  prefix?: string;
  suffix?: string;
  label?: string;
  source?: string;
  color?: string;
  countFrames?: number;
};
export const BigStat: React.FC<BigStatProps> = ({dur, position = 'left', value, from = 0, prefix = '', suffix = '', label, source, color, countFrames = 24}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const target = Number(value);
  const d = decimalsOf(value);
  const v = countUp(frame, from, target, 2, countFrames, easeOut);
  const done = frame >= 2 + countFrames;
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <div style={{fontFamily: theme.fonts.display, color: theme.colors.text, textShadow: '0 6px 30px rgba(0,0,0,0.85), 0 2px 6px rgba(0,0,0,0.6)'}}>
        <div style={{fontSize: 220, fontWeight: 800, lineHeight: 0.9, color: done ? colorOf(theme, color) : theme.colors.text}}>
          {prefix}
          {fmt(v, d)}
          {suffix}
        </div>
        {label && <div style={{fontFamily: theme.fonts.body, fontSize: 44, fontWeight: 600, marginTop: 12, maxWidth: 900}}>{label}</div>}
        {source && <Kicker style={{marginTop: 18}}>{source}</Kicker>}
      </div>
    </Placed>
  );
};

// ---------- BeforeAfter: old value struck through, new value counts in ----------
export type BeforeAfterProps = OverlayBase & {before: number; after: number; unit?: string; label?: string; source?: string};
export const BeforeAfter: React.FC<BeforeAfterProps> = ({dur, position = 'left', before, after, unit = '', label, source}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const strike = enter(frame, 10, 8);
  const arrow = enter(frame, 16, 8);
  const v = countUp(frame, before, after, 20, 22, easeOut);
  const d = Math.max(decimalsOf(before), decimalsOf(after));
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <div style={{fontFamily: theme.fonts.display, display: 'flex', alignItems: 'center', gap: 40, textShadow: '0 6px 30px rgba(0,0,0,0.85)'}}>
        <div style={{position: 'relative', fontSize: 130, fontWeight: 700, color: theme.colors.negative}}>
          {fmt(before, d)}
          {unit}
          <div style={{position: 'absolute', left: 0, top: '52%', height: 8, width: `${strike * 100}%`, background: theme.colors.negative}} />
        </div>
        <div style={{fontSize: 90, color: theme.colors.muted, opacity: arrow, transform: `translateX(${(1 - arrow) * -20}px)`}}>→</div>
        <div style={{fontSize: 170, fontWeight: 800, color: theme.colors.primary, opacity: arrow}}>
          {fmt(v, d)}
          {unit}
        </div>
      </div>
      {label && <div style={{fontFamily: theme.fonts.body, color: theme.colors.text, fontSize: 40, fontWeight: 600, textShadow: '0 4px 20px rgba(0,0,0,0.9)'}}>{label}</div>}
      {source && <Kicker style={{marginTop: 14}}>{source}</Kicker>}
    </Placed>
  );
};

// ---------- BarCompare: horizontal bars that grow in sequence ----------
export type BarCompareProps = OverlayBase & {
  title?: string;
  unit?: string;
  bars: {label: string; value: number; color?: string}[];
  source?: string;
};
export const BarCompare: React.FC<BarCompareProps> = ({dur, position = 'left', title, unit = '', bars, source}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width: 900}}>
        {title && <Kicker style={{marginBottom: 22, color: theme.colors.text}}>{title}</Kicker>}
        {bars.map((b, i) => {
          const start = 6 + i * theme.motion.staggerFrames * 2;
          const g = enter(frame, start, 18);
          const d = decimalsOf(b.value);
          return (
            <div key={i} style={{marginBottom: 22}}>
              <div style={{display: 'flex', justifyContent: 'space-between', fontSize: 30, marginBottom: 8}}>
                <span>{b.label}</span>
                <span style={{fontFamily: theme.fonts.display, fontWeight: 700, fontSize: 38}}>
                  {fmt(b.value * g, d)}
                  {unit}
                </span>
              </div>
              <div style={{height: 26, background: 'rgba(255,255,255,0.08)', borderRadius: 6}}>
                <div style={{height: '100%', width: `${(b.value / max) * 100 * g}%`, background: colorOf(theme, b.color ?? (i === bars.length - 1 ? 'primary' : 'muted')), borderRadius: 6}} />
              </div>
            </div>
          );
        })}
        {source && <Kicker size={18}>{source}</Kicker>}
      </Card>
    </Placed>
  );
};

// ---------- CountingGrid: N squares that fill one by one, "x of N" ----------
export type CountingGridProps = OverlayBase & {total: number; filled: number; columns?: number; label?: string; color?: string; framesPerCell?: number};
export const CountingGrid: React.FC<CountingGridProps> = ({dur, position = 'left', total, filled, columns = 10, label, color, framesPerCell = 2}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const lit = Math.min(filled, Math.max(0, Math.floor((frame - 6) / framesPerCell)));
  const done = lit >= filled;
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width: 760}}>
        <div style={{display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 10}}>
          {Array.from({length: total}).map((_, i) => (
            <div
              key={i}
              style={{
                aspectRatio: '1',
                borderRadius: 6,
                background: i < lit ? (done ? colorOf(theme, color) : theme.colors.text) : 'rgba(255,255,255,0.08)',
              }}
            />
          ))}
        </div>
        <div style={{display: 'flex', alignItems: 'baseline', gap: 16, marginTop: 22}}>
          <span style={{fontFamily: theme.fonts.display, fontSize: 80, fontWeight: 800, color: done ? colorOf(theme, color) : theme.colors.text}}>{lit}</span>
          <span style={{fontSize: 34, color: theme.colors.muted}}>of {total}</span>
          {label && <span style={{fontSize: 30, marginLeft: 12}}>{label}</span>}
        </div>
      </Card>
    </Placed>
  );
};

// ---------- StatCounter: small card "3D STYLES / 37" with a side label (talking-head style) ----------
export type StatCounterProps = OverlayBase & {kicker: string; from?: number; to: number; settle?: number; side?: string[]; countFrames?: number};
export const StatCounter: React.FC<StatCounterProps> = ({dur, position = 'tl', kicker, from = 0, to, settle, side = [], countFrames = 18}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const first = settle ?? to;
  // Count fast to `to`, then tick to the final `settle` value a beat later and turn accent color.
  const v = frame < 8 + countFrames ? countUp(frame, from, to, 8, countFrames, easeOut) : frame < 14 + countFrames ? to : first;
  const final = frame >= 14 + countFrames;
  return (
    <Placed position={position} inP={inP} outP={outP} style={{display: 'flex', gap: 28, alignItems: 'center'}}>
      <Card style={{padding: '18px 30px', textAlign: 'center', minWidth: 170}}>
        <Kicker size={16}>{kicker}</Kicker>
        <div style={{fontFamily: theme.fonts.display, fontWeight: 800, fontSize: 84, lineHeight: 1.05, color: final ? theme.colors.primary : theme.colors.text}}>
          {Math.round(v)}
        </div>
      </Card>
      <div>
        {side.map((w, i) => {
          const p = enter(frame, 4 + i * theme.motion.staggerFrames, 8);
          return (
            <div key={i} style={{fontSize: 40, fontWeight: 700, lineHeight: 1.2, opacity: p, color: i === side.length - 1 ? theme.colors.primary : theme.colors.text, transform: `translateX(${(1 - p) * 16}px)`}}>
              {w}
            </div>
          );
        })}
      </div>
    </Placed>
  );
};

// ---------- ProgressCounter: "3 / 10" track with dots that pop ----------
export type ProgressCounterProps = OverlayBase & {current: number; total: number; label?: string};
export const ProgressCounter: React.FC<ProgressCounterProps> = ({dur, position = 'tr', current, total, label}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{padding: '18px 26px'}}>
        {label && <Kicker size={18} style={{marginBottom: 10}}>{label}</Kicker>}
        <div style={{display: 'flex', gap: 10, alignItems: 'center'}}>
          {Array.from({length: total}).map((_, i) => {
            const s = i < current ? pop(frame, 4 + i * 3, 10) : 1;
            return (
              <div key={i} style={{width: 22, height: 22, borderRadius: 11, transform: `scale(${s})`, background: i < current ? (i === current - 1 ? theme.colors.primary : theme.colors.text) : 'rgba(255,255,255,0.15)'}} />
            );
          })}
          <span style={{fontFamily: theme.fonts.display, fontSize: 34, fontWeight: 700, marginLeft: 10}}>
            {current}/{total}
          </span>
        </div>
      </Card>
    </Placed>
  );
};

// ---------- LineChart: a line that strokes on, with a highlighted end point ----------
export type LineChartProps = OverlayBase & {points: number[]; labels?: string[]; title?: string; unit?: string; source?: string};
export const LineChart: React.FC<LineChartProps> = ({dur, position = 'left', points, labels = [], title, unit = '', source}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const W = 820, H = 360;
  const min = Math.min(...points), max = Math.max(...points);
  const xy = points.map((p, i) => [(i / (points.length - 1)) * W, H - ((p - min) / (max - min || 1)) * (H - 30) - 15]);
  const d = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const draw = enter(frame, 6, 30);
  const len = 3000;
  const end = xy[xy.length - 1];
  const dot = pop(frame, 36, 10);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width: W + 80}}>
        {title && <Kicker style={{marginBottom: 16, color: theme.colors.text}}>{title}</Kicker>}
        <svg width={W} height={H} style={{overflow: 'visible'}}>
          <path d={d} fill="none" stroke={theme.colors.primary} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={len} strokeDashoffset={len * (1 - draw)} />
          <circle cx={end[0]} cy={end[1]} r={12 * dot} fill={theme.colors.primary} />
          <text x={end[0] - 10} y={end[1] - 26} textAnchor="end" fill={theme.colors.text} fontSize={36} fontWeight={700} opacity={dot} fontFamily={theme.fonts.display}>
            {fmt(points[points.length - 1], decimalsOf(points[points.length - 1]))}
            {unit}
          </text>
        </svg>
        <div style={{display: 'flex', justifyContent: 'space-between', marginTop: 10}}>
          {labels.map((l, i) => (
            <Kicker key={i} size={16}>
              {l}
            </Kicker>
          ))}
        </div>
        {source && <Kicker size={16} style={{marginTop: 10}}>{source}</Kicker>}
      </Card>
    </Placed>
  );
};

