// Chalkboard. A real school board: a wooden frame, a tray with chalk, the smears of what was wiped off before. Everything is
// written or drawn with chalk, the way a teacher works something out: sums, tallies, hatched bars, a T-table, a boxed answer.
import React, {useLayoutEffect, useRef} from 'react';
import {countUp, easeOut, enter, fmt} from '../../lib/anim';
import {face, useTimes, type Box} from '../kit';
import {Media} from '../Pictures';
import type {Slot} from '../slots';
import {mixed, useInks} from '../style/material';
import {noStop, num, places, withUnit} from '../values';
import {Layer, R, Stroke, Svg, Txt, clamp, ease, many, part, useFrame, type At, type Kit, type S} from './base';

type Pt = [number, number];
/** Quick, and the same every time. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };

/** The board itself, painted once. */
export const Slate: React.FC<{W: number; H: number; turn: number}> = ({W, H, turn}) => {
  const c = useInks(), ref = useRef<HTMLCanvasElement>(null), side = turn % 3;
  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!, u = Math.min(W, H) / 1000, r = dice(11 + side * 97), white = (a: number) => `rgba(236,240,230,${a})`;
    g.clearRect(0, 0, W, H); g.fillStyle = c.background; g.fillRect(0, 0, W, H);
    const light = g.createRadialGradient(W * 0.4, H * 0.3, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
    light.addColorStop(0, white(0.09)); light.addColorStop(0.6, white(0.02)); light.addColorStop(1, 'rgba(0,0,0,0.34)'); g.fillStyle = light; g.fillRect(0, 0, W, H);
    // Clouds of old dust.
    for (let i = 0; i < 46; i++) { const x = r() * W, y = r() * H, s = (90 + r() * 260) * u, d = g.createRadialGradient(x, y, 0, x, y, s); d.addColorStop(0, white(0.02 + r() * 0.028)); d.addColorStop(1, white(0)); g.fillStyle = d; g.fillRect(x - s, y - s, 2 * s, 2 * s); }
    // What was written here before, nearly gone.
    g.lineCap = 'round';
    for (let i = 0; i < 9; i++) { let x = (0.08 + r() * 0.7) * W; const y = (0.12 + r() * 0.74) * H; g.strokeStyle = white(0.05); g.lineWidth = 5 * u; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 12 + r() * 14; k++) { x += (9 + r() * 16) * u; g.lineTo(x, y + (r() - 0.5) * 52 * u); } g.stroke(); }
    // Wide swipes of the duster, each made of many thin streaks.
    for (let i = 0; i < 17; i++) {
      const x = r() * W, y = r() * H, a = (r() - 0.5) * 1.1, long = (260 + r() * 520) * u, high = (70 + r() * 60) * u, bend = (r() - 0.5) * 120 * u;
      g.save(); g.translate(x, y); g.rotate(a);
      for (let k = 0; k < 34; k++) { const o = (k / 34 - 0.5) * high + (r() - 0.5) * 4 * u, s = (r() - 0.5) * 60 * u; g.strokeStyle = white(0.008 + r() * 0.026); g.lineWidth = (1 + r() * 3.4) * u; g.beginPath(); g.moveTo(-long / 2 + s, o); g.quadraticCurveTo(0, o + bend, long / 2 + s, o); g.stroke(); }
      g.restore();
    }
    // The grain of the slate.
    for (let i = 0; i < (W * H) / 60; i++) { g.fillStyle = r() > 0.5 ? white(0.05) : 'rgba(0,0,0,0.13)'; g.fillRect(r() * W, r() * H, 1 + r() * 1.6, 1 + r() * 1.6); }
    // Frame and tray.
    const thick = 24 * u, tray = 46 * u;
    const plank = (x: number, y: number, w: number, h: number) => {
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); const flat = w > h; g.fillStyle = '#7A4B24'; g.fillRect(x, y, w, h);
      for (let i = 0; i < 90; i++) {
        g.strokeStyle = r() > 0.5 ? `rgba(40,20,6,${0.08 + r() * 0.16})` : `rgba(230,170,110,${0.05 + r() * 0.11})`; g.lineWidth = 1 + r() * 2.2; g.beginPath();
        const o = r() * (flat ? h : w), s = r() * (flat ? w : h), on = s + 200 + r() * 900, slip = (r() - 0.5) * 5;
        if (flat) { g.moveTo(x + s, y + o); g.lineTo(x + on, y + o + slip); } else { g.moveTo(x + o, y + s); g.lineTo(x + o + slip, y + on); }
        g.stroke();
      }
      const sh = flat ? g.createLinearGradient(0, y, 0, y + h) : g.createLinearGradient(x, 0, x + w, 0);
      sh.addColorStop(0, 'rgba(255,220,170,0.3)'); sh.addColorStop(0.35, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.42)'); g.fillStyle = sh; g.fillRect(x, y, w, h); g.restore();
    };
    plank(0, 0, W, thick); plank(0, 0, thick, H); plank(W - thick, 0, thick, H); plank(0, H - tray, W, tray);
    // Dust above the tray, sticks of chalk and the duster on it.
    const d = g.createLinearGradient(0, H - tray - 70 * u, 0, H - tray); d.addColorStop(0, white(0)); d.addColorStop(1, white(0.13)); g.fillStyle = d; g.fillRect(thick, H - tray - 70 * u, W - 2 * thick, 70 * u);
    const stick = (x: number, long: number, col: string) => {
      const y = H - tray + 4 * u, s = g.createLinearGradient(0, y, 0, y + 14 * u); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 3 * u, y + 7 * u, long, 14 * u);
      s.addColorStop(0, '#FFFFFF'); s.addColorStop(0.3, col); s.addColorStop(1, '#8b8b84'); g.fillStyle = s; g.beginPath(); g.roundRect(x, y, long, 14 * u, 5 * u); g.fill();
    };
    stick(W * 0.16, 84 * u, '#F4F3EA'); stick(W * 0.16 + 104 * u, 52 * u, c.primary); stick(W * 0.16 + 172 * u, 66 * u, c.info); stick(W * 0.5, 40 * u, '#F4F3EA');
    g.fillStyle = '#4b2f18'; g.beginPath(); g.roundRect(W * 0.8, H - tray - 20 * u, 150 * u, 26 * u, 5 * u); g.fill(); g.fillStyle = '#cfcabb'; g.fillRect(W * 0.8 + 4 * u, H - tray + 4 * u, 142 * u, 18 * u);
  }, [W, H, side, c.background, c.primary, c.info]);
  return <canvas ref={ref} width={W} height={H} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />;
};

/** What makes a letter or a line chalk: a crumbly edge, gaps where the board shows through, and a little dust around it. */
const Chalked: React.FC<{children: React.ReactNode}> = ({children}) => (
  <>
    <svg width={0} height={0} style={{position: 'absolute'}}>
      <filter id="ve-chalk" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feTurbulence type="fractalNoise" baseFrequency={0.09} numOctaves={2} seed={4} result="w" /><feDisplacementMap in="SourceGraphic" in2="w" scale={5} result="d" />
        <feTurbulence type="fractalNoise" baseFrequency="0.42 0.8" numOctaves={3} seed={9} result="g" /><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -5.2 3.25" result="m" /><feComposite in="d" in2="m" operator="in" result="k" />
        <feGaussianBlur in="d" stdDeviation={5} result="b" /><feComponentTransfer in="b" result="dust"><feFuncA type="linear" slope={0.2} /></feComponentTransfer>
        <feMerge><feMergeNode in="dust" /><feMergeNode in="k" /></feMerge>
      </filter>
    </svg>
    <Layer style={{filter: 'url(#ve-chalk)'}}>{children}</Layer>
  </>
);

/** A line by hand: not quite straight, gone over twice. */
const wob = (pts: Pt[], seed: string | number, much = 4) => {
  const j = (k: string, by = much) => (R(`${seed}${k}`) - 0.5) * by;
  return pts.map(([x, y], i) => { const q = `${x + j(`x${i}`)} ${y + j(`y${i}`)}`; if (!i) return `M${q}`; const [px, py] = pts[i - 1]; return `Q${(px + x) / 2 + j(`m${i}`, much * 2.4)} ${(py + y) / 2 + j(`n${i}`, much * 2.4)} ${q}`; }).join('');
};
const Chalk: React.FC<{pts: Pt[]; at: number; long?: number; color?: string; w?: number; seed?: string | number; much?: number}> = ({pts, at, long = 12, color, w = 7, seed = 1, much}) => {
  const {f, c, u} = useFrame(), p = ease(f, at, long), q = ease(f, at + long * 0.5, long);
  return <><Stroke d={wob(pts, seed, much)} p={p} color={color ?? c.text} w={w * u} />{q > 0 && <g opacity={0.6}><Stroke d={wob(pts, `${seed}b`, much ?? 5)} p={q} color={color ?? c.text} w={w * u * 0.6} /></g>}</>;
};
const Arrow: React.FC<{from: Pt; to: Pt; at: number; color?: string}> = ({from, to, at, color}) => {
  const {u} = useFrame(), a = Math.atan2(to[1] - from[1], to[0] - from[0]), h = 26 * u, tip = (s: number): Pt => [to[0] - Math.cos(a + s) * h, to[1] - Math.sin(a + s) * h];
  return <><Chalk pts={[from, to]} at={at} long={9} color={color} seed={`a${at}`} /><Chalk pts={[tip(0.55), to, tip(-0.55)]} at={at + 8} long={5} color={color} seed={`h${at}`} /></>;
};
const oval = (b: Box): Pt[] => many(50).map((i) => { const a = -2.2 + (i / 46) * Math.PI * 2; return [b.x + b.w / 2 + (Math.cos(a) * b.w) / 2, b.y + b.h / 2 + (Math.sin(a) * b.h) / 2]; });
const square = (b: Box): Pt[] => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h], [b.x, b.y - 2]];
/** Filled the way chalk fills: with slanted strokes. */
const Hatch: React.FC<{b: Box; at: number; long: number; color: string; id: string; d?: string}> = ({b, at, long, color, id, d}) => {
  const {f, u} = useFrame(), gap = 17 * u, n = Math.ceil((b.w + b.h) / gap), p = ease(f, at, long);
  const zig = many(n + 1).map((i) => { const s = i * gap, low = `${b.x + s} ${b.y + b.h}`, high = `${b.x + s - b.h * 0.9} ${b.y}`; return i % 2 ? `L${low}L${high}` : `${i ? 'L' : 'M'}${high}L${low}`; }).join('');
  return <><clipPath id={id}>{d ? <path d={d} /> : <rect x={b.x} y={b.y} width={b.w} height={b.h} />}</clipPath><g clipPath={`url(#${id})`} opacity={0.85}><Stroke d={zig} p={p} color={color} w={8 * u} /></g></>;
};
const Head: React.FC<{text?: string; box: Box; left?: boolean}> = ({text, box, left}) => {
  const {u} = useFrame();
  if (!text) return null;
  const long = Math.min(box.w, noStop(text).length * 34 * u), x = left ? box.x : box.x + (box.w - long) / 2, y = box.y + box.h * 0.96;
  return <><Txt text={noStop(text)} box={{...box, h: box.h * 0.84}} max={86 * u} kind="title" align={left ? 'left' : 'center'} /><Svg><Chalk pts={[[x, y], [x + long, y - 3 * u]]} at={Math.min(24, 4 + text.length)} w={5} seed="hd" /></Svg></>;
};
const Say: React.FC<{text: string; box: Box; max: number; at: number; color?: string; align?: 'left' | 'center'; kind?: 'title' | 'body' | 'display'}> = (p) => <Txt {...p} kind={p.kind ?? 'body'} weight={700} />;
const Src: React.FC<{text?: string; at?: number}> = ({text, at = 26}) => { const {box, u, c, f} = useFrame(); return text ? <Layer style={{opacity: enter(f, at, 10)}}><Txt text={text} box={{...box, y: box.y + box.h - 42 * u, h: 42 * u}} max={32 * u} color={c.muted} still /></Layer> : null; };

const Title: S<{text: string; accent?: string; kicker?: string; number?: number}> = ({p}) => {
  const {box, u, c, tall} = useFrame(), text = noStop(p.text), small = [p.number !== undefined ? `${p.number}.` : '', p.kicker ?? ''].join(' ').trim(), b = part(box, 0.02, small ? 0.2 : 0.1, 0.96, small ? 0.56 : 0.64), end = 8 + Math.min(40, text.length * 1.7), y = b.y + b.h + box.h * 0.05;
  return (
    <Chalked>
      {small && <Say text={small} box={part(box, 0, 0.02, 1, 0.14)} max={60 * u} at={0} color={c.info} />}
      <Txt text={text} accent={p.accent} accentColor={c.primary} mark={false} box={b} max={(tall ? 190 : 230) * u} kind="title" at={8} />
      <Svg><Chalk pts={[[box.x + box.w * 0.2, y], [box.x + box.w * 0.8, y - 8 * u]]} at={end} color={c.primary} w={10} seed="u1" /><Chalk pts={[[box.x + box.w * 0.27, y + 24 * u], [box.x + box.w * 0.74, y + 17 * u]]} at={end + 9} long={10} color={c.primary} w={8} seed="u2" /></Svg>
    </Chalked>
  );
};

const Statement: S<{text: string; accent?: string | string[]}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), text = noStop(p.text), end = Math.min(dur * 0.6, 4 + Math.min(52, text.length * 1.7));
  return <Chalked><Txt text={text} accent={p.accent} accentColor={c.primary} mark={false} box={part(box, 0.05, 0.16, 0.9, 0.68)} max={(tall ? 120 : 140) * u} kind="title" at={4} /><Svg><Chalk pts={square(part(box, 0.01, 0.06, 0.98, 0.88))} at={end} long={26} color={c.info} w={9} seed="box" much={9} /></Svg></Chalked>;
};

const List: S<{title?: string; items: ({text: string; note?: string} & At)[]}> = ({p, dur}) => {
  const {W, box: all, tall, u, c} = useFrame(), box = tall ? all : {...all, w: W * 0.6 - all.x}, times = useTimes(p.items, dur, p.title ? 16 : 6), n = p.items.length, top = p.title ? 0.2 : 0, h = (box.h * (1 - top)) / n, r = Math.min(h * 0.3, 44 * u);
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, top * 0.8)} left={!tall} />
      {p.items.map((it, i) => {
        const y = box.y + box.h * top + i * h, x = box.x + r * 3, w = box.w - r * 3, end = times[i] + 6 + Math.min(30, it.text.length * 1.4), under = y + h * 0.5 + Math.min(h * 0.36, 52 * u);
        return (
          <React.Fragment key={i}>
            <Svg><Chalk pts={oval({x: box.x, y: y + h / 2 - r, w: r * 2, h: r * 2})} at={times[i]} long={9} color={c.info} seed={`o${i}`} w={6} much={2} />{!it.note && it.text.length * 36 * u < w && <Chalk pts={[[x, under], [x + Math.min(w, it.text.length * 27 * u), under]]} at={end} long={8} color={c.primary} seed={`l${i}`} w={5} />}</Svg>
            <Say text={String(i + 1)} box={{x: box.x, y: y + h / 2 - r, w: r * 2, h: r * 2}} max={r * 1.15} at={times[i] + 2} color={c.info} />
            <Say text={it.text} box={{x, y: y + (it.note ? 0 : h * 0.08), w, h: it.note ? h * 0.62 : h * 0.84}} max={78 * u} at={times[i] + 5} align="left" />
            {it.note && <Say text={it.note} box={{x, y: y + h * 0.6, w, h: h * 0.32}} max={44 * u} at={end} align="left" color={c.muted} />}
          </React.Fragment>
        );
      })}
    </Chalked>
  );
};

/** Worked out like a sum: the answer in a double box, and what it is. */
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string; source?: string}> = ({p}) => {
  const {box, u, c} = useFrame(), text = `${p.prefix ?? ''}${fmt(num(p.value), places(p.value))}${p.suffix ?? ''}`, b = part(box, 0.08, 0.04, 0.84, p.label ? 0.58 : 0.86), w = Math.min(b.w, text.length * b.h * 0.5 + 120 * u), frame = {x: b.x + (b.w - w) / 2, y: b.y, w, h: b.h};
  return (
    <Chalked>
      <Say text={text} box={part(frame, 0.06, 0.04, 0.88, 0.92)} max={b.h * 0.86} at={4} color={c.primary} kind="display" />
      <Svg><Chalk pts={square(frame)} at={20} long={24} w={10} seed="nb" much={8} /><Chalk pts={square({x: frame.x - 14 * u, y: frame.y - 12 * u, w: frame.w + 28 * u, h: frame.h + 24 * u})} at={34} long={22} w={5} seed="nb2" much={8} /></Svg>
      {p.label && <Say text={p.label} box={part(box, 0.04, 0.68, 0.92, p.source ? 0.22 : 0.28)} max={84 * u} at={18} />}
      <Src text={p.source} />
    </Chalked>
  );
};

/** The old value is crossed out, the new one is written next to it and ringed. */
const Change: S<{before: number; after: number; unit?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), turn = Math.round(Math.min(34, dur * 0.34)), say = (v: number) => withUnit(fmt(num(v), places(v)), p.unit), top = p.label ? 0.24 : 0.04, h = p.source ? 0.9 - top : 0.96 - top;
  const a = tall ? part(box, 0.14, top, 0.72, h * 0.4) : part(box, 0.02, top + h * 0.12, 0.38, h * 0.76), b = tall ? part(box, 0.06, top + h * 0.56, 0.88, h * 0.44) : part(box, 0.54, top, 0.46, h), mid = b.y + b.h / 2, x = box.x + box.w / 2;
  return (
    <Chalked>
      {p.label && <Say text={p.label} box={part(box, 0, 0, 1, 0.2)} max={78 * u} at={0} />}
      <Say text={say(p.before)} box={a} max={a.h * 0.7} at={5} kind="display" />
      <Svg>
        <Chalk pts={[[a.x + a.w * 0.06, a.y + a.h * 0.74], [a.x + a.w * 0.94, a.y + a.h * 0.28]]} at={turn} long={7} color={c.negative} w={12} seed="c1" /><Chalk pts={[[a.x + a.w * 0.08, a.y + a.h * 0.3], [a.x + a.w * 0.92, a.y + a.h * 0.72]]} at={turn + 7} long={7} color={c.negative} w={12} seed="c2" />
        {tall ? <Arrow from={[x, a.y + a.h * 1.06]} to={[x, b.y - box.h * 0.015]} at={turn + 12} /> : <Arrow from={[a.x + a.w + 20 * u, mid]} to={[b.x - 20 * u, mid]} at={turn + 12} />}
        <Chalk pts={oval(b)} at={turn + 30} long={20} color={c.primary} w={9} seed="ring" much={3} />
      </Svg>
      <Say text={say(p.after)} box={part(b, 0.12, 0.16, 0.76, 0.68)} max={b.h * 0.62} at={turn + 18} color={c.primary} kind="display" />
      <Src text={p.source} at={turn + 34} />
    </Chalked>
  );
};

/** Bars standing on a line, filled by hand. */
const Bars: S<{title?: string; unit?: string; bars: ({label: string; value: number} & At)[]; source?: string}> = ({p, dur}) => {
  const {f, box, u, c} = useFrame(), times = useTimes(p.bars, dur, 16), top = Math.max(...p.bars.map((b) => Math.abs(num(b.value))), 1e-9), n = p.bars.length, colors = [c.primary, c.info, c.alt];
  const a = part(box, 0.02, p.title ? 0.22 : 0.05, 0.96, (p.title ? 0.6 : 0.77) - (p.source ? 0.06 : 0)), cell = a.w / n, w = Math.min(cell * 0.56, 230 * u), room = a.h - 76 * u, high = p.bars.map((b) => Math.max(10 * u, (Math.abs(num(b.value)) / top) * room));
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, 0.16)} />
      <Svg>
        <Chalk pts={[[a.x, a.y], [a.x, a.y + a.h]]} at={4} seed="ax" /><Chalk pts={[[a.x - 14 * u, a.y + a.h], [a.x + a.w, a.y + a.h]]} at={8} long={14} seed="ay" />
        {high.map((h, i) => { const r = {x: a.x + (i + 0.5) * cell - w / 2, y: a.y + a.h - h, w, h}; return <g key={i}><Chalk pts={[[r.x, r.y + h], [r.x, r.y], [r.x + w, r.y], [r.x + w, r.y + h]]} at={times[i]} color={colors[i % 3]} seed={`b${i}`} /><Hatch b={r} at={times[i] + 8} long={22} color={colors[i % 3]} id={`hb${i}`} /></g>; })}
      </Svg>
      {p.bars.map((b, i) => { const x = a.x + i * cell; return <React.Fragment key={i}><Layer style={{opacity: f >= times[i] + 10 ? 1 : 0}}><Txt still text={withUnit(fmt(countUp(f, 0, num(b.value), times[i] + 10, 18, easeOut), places(b.value)), p.unit)} box={{x, y: a.y + a.h - high[i] - 74 * u, w: cell, h: 66 * u}} max={58 * u} kind="display" color={colors[i % 3]} style={{whiteSpace: 'nowrap'}} /></Layer><Say text={b.label} box={{x: x + cell * 0.04, y: a.y + a.h + 14 * u, w: cell * 0.92, h: box.h * 0.13}} max={52 * u} at={times[i] + 2} /></React.Fragment>; })}
      <Src text={p.source} />
    </Chalked>
  );
};

/** Two axes, crosses for the points, and the curve drawn through them. */
const Trend: S<{title?: string; unit?: string; points: {label?: string; value: number}[]; source?: string}> = ({p, dur}) => {
  const {f, box, u, c, tall} = useFrame(), v = p.points.map((x) => num(x.value)), lo = Math.min(...v, 0), hi = Math.max(...v), n = v.length, long = Math.min(54, dur * 0.5);
  const a = part(box, 0.04, p.title ? 0.24 : 0.06, 0.92, (p.title ? 0.58 : 0.76) - (p.source ? 0.06 : 0)), skip = Math.ceil(n / (tall ? 4 : 7)), when = (i: number) => 18 + (i / Math.max(1, n - 1)) * long;
  const xy = v.map((y, i): Pt => [a.x + (i / Math.max(1, n - 1)) * a.w * 0.9 + a.w * 0.03, a.y + a.h - ((y - lo) / (hi - lo || 1)) * a.h * 0.84 - a.h * 0.03]);
  const d = xy.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = xy[i - 1], m = (px + x) / 2; return `C${m} ${py} ${m} ${y} ${x} ${y}`; }).join('');
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, 0.17)} />
      <Svg>
        <Arrow from={[a.x, a.y + a.h]} to={[a.x, a.y - 12 * u]} at={4} /><Arrow from={[a.x, a.y + a.h]} to={[a.x + a.w, a.y + a.h]} at={9} />
        <Stroke d={d} p={ease(f, 18, long)} color={c.primary} w={11 * u} />
        {xy.map(([x, y], i) => { const s = 13 * u; return <g key={i}><Chalk pts={[[x - s, y - s], [x + s, y + s]]} at={when(i)} long={4} color={c.info} seed={`p${i}`} /><Chalk pts={[[x + s, y - s], [x - s, y + s]]} at={when(i) + 3} long={4} color={c.info} seed={`q${i}`} /></g>; })}
      </Svg>
      {xy.map(([x, y], i) => {
        const last = i === n - 1, w = a.w / Math.min(n, 7), wide = 230 * u;
        if (!last && (i % skip || n - 1 - i < skip)) return null;
        return (
          <React.Fragment key={i}>
            {p.points[i].label && <Say text={p.points[i].label!} box={{x: x - w / 2, y: a.y + a.h + 10 * u, w, h: 62 * u}} max={42 * u} at={when(i) + 5} />}
            {(!i || last || n < 6) && <Say text={withUnit(fmt(v[i], places(p.points[i].value)), p.unit)} box={{x: clamp(x - wide / 2 - (i ? 60 * u : -50 * u), box.x, box.x + box.w - wide), y: Math.max(box.y, y - 92 * u), w: wide, h: 66 * u}} max={(last ? 62 : 46) * u} at={when(i) + 5} color={last ? c.primary : c.text} kind="display" />}
          </React.Fragment>
        );
      })}
      <Src text={p.source} />
    </Chalked>
  );
};

const Share: S<{value: number; label?: string; source?: string}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), v = clamp(num(p.value), 0, 100), s = tall ? Math.min(box.w * 0.84, box.h * 0.5) : Math.min(box.h * 0.84, box.w * 0.42), r = s / 2;
  const b = tall ? {x: box.x + (box.w - s) / 2, y: box.y + box.h * 0.02, w: s, h: s} : {x: box.x + box.w * 0.03, y: box.y + (box.h - s) / 2, w: s, h: s}, cx = b.x + r, cy = b.y + r, end = -Math.PI / 2 + (Math.min(99.9, v) / 100) * Math.PI * 2;
  const edge: Pt = [cx + Math.cos(end) * r, cy + Math.sin(end) * r], d = `M${cx} ${cy}L${cx} ${cy - r}A${r} ${r} 0 ${v > 50 ? 1 : 0} 1 ${edge[0]} ${edge[1]}Z`, words = tall ? part(box, 0, 0.54, 1, 0.4) : {x: b.x + s + box.w * 0.07, y: box.y, w: box.w - s - box.w * 0.12, h: box.h};
  return (
    <Chalked>
      <Svg><Chalk pts={oval(b)} at={2} long={20} seed="pie" much={2} /><Chalk pts={[[cx, cy - r], [cx, cy], edge]} at={20} long={10} color={c.primary} seed="cut" /><Hatch b={b} at={28} long={Math.min(34, dur * 0.35)} color={c.primary} id="hpie" d={d} /></Svg>
      <Say text={`${fmt(v, places(p.value))}%`} box={part(words, 0, p.label ? 0.14 : 0.3, 1, 0.36)} max={190 * u} at={24} color={c.primary} kind="display" />
      {p.label && <Say text={p.label} box={part(words, 0, 0.52, 1, 0.36)} max={72 * u} at={32} />}
      <Src text={p.source} at={40} />
    </Chalked>
  );
};

/** Tally marks, the fifth one across the other four. */
const Count: S<{total: number; filled: number; label?: string; source?: string}> = ({p, dur}) => {
  const {box, u, c} = useFrame(), total = clamp(Math.round(num(p.total)), 1, 100), filled = clamp(Math.round(num(p.filled)), 0, total), groups = Math.ceil(total / 5), a = part(box, 0.02, 0.02, 0.96, p.label ? 0.56 : 0.72);
  const size = (k: number) => Math.min(a.w / k / 1.25, a.h / Math.ceil(groups / k) / 1.25, 250 * u), cols = many(groups).map((i) => i + 1).reduce((x, k) => (size(k) > size(x) ? k : x), 1), s = size(cols), each = Math.min(5, (dur * 0.55) / total), rows = Math.ceil(groups / cols);
  return (
    <Chalked>
      <Svg>{many(total).map((i) => {
        const g = Math.floor(i / 5), k = i % 5, line = Math.floor(g / cols), inRow = Math.min(cols, groups - line * cols), x = a.x + (a.w - inRow * s * 1.25) / 2 + (g % cols) * s * 1.25 + s * 0.125, y = a.y + (a.h - rows * s * 1.25) / 2 + line * s * 1.25 + s * 0.125, on = i < filled;
        const pts: Pt[] = k < 4 ? [[x + s * (0.14 + k * 0.24), y], [x + s * (0.11 + k * 0.24), y + s]] : [[x - s * 0.04, y + s * 0.8], [x + s * 1.02, y + s * 0.18]];
        return <g key={i} opacity={on ? 1 : 0.34}><Chalk pts={pts} at={4 + i * each} long={Math.max(3, each)} color={on ? c.primary : c.text} w={clamp(s / u / 14, 4, 13)} seed={`t${i}`} much={5} /></g>;
      })}</Svg>
      <Say text={`${filled} / ${total}`} box={part(box, 0.1, p.label ? 0.6 : 0.76, 0.8, 0.16)} max={96 * u} at={10 + filled * each} color={c.primary} kind="display" />
      {p.label && <Say text={p.label} box={part(box, 0.02, 0.77, 0.96, p.source ? 0.15 : 0.21)} max={70 * u} at={14} />}
      <Src text={p.source} at={30} />
    </Chalked>
  );
};

const Flow: S<{title?: string; steps: ({text: string; note?: string} & At)[]; loop?: boolean}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), times = useTimes(p.steps, dur, p.title ? 14 : 4), n = p.steps.length, a = part(box, 0, p.title ? 0.22 : 0.04, 1, (p.title ? 0.74 : 0.92) - (p.loop ? 0.1 : 0)), gap = tall ? a.h * 0.07 : a.w * 0.055, colors = [c.primary, c.info, c.alt];
  const w = tall ? a.w * 0.9 : (a.w - gap * (n - 1)) / n, h = tall ? (a.h - gap * (n - 1)) / n : Math.min(a.h, w * 0.95), at = (i: number): Box => (tall ? {x: a.x + a.w * 0.05, y: a.y + i * (h + gap), w, h} : {x: a.x + i * (w + gap), y: a.y + (a.h - h) / 2, w, h});
  const back = at(0), last = at(n - 1), low = back.y + h + box.h * 0.08;
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, 0.16)} />
      <Svg>
        {p.steps.map((s, i) => {
          const b = at(i), next = Math.max(times[i] + 8, (times[i + 1] ?? 0) - 10);
          return <g key={i}><Chalk pts={i % 2 ? oval({...b, x: b.x - 4, w: b.w + 8}) : square(b)} at={times[i]} long={14} color={colors[i % 3]} seed={`f${i}`} much={i % 2 ? 3 : 8} />{i < n - 1 && (tall ? <Arrow from={[b.x + w / 2, b.y + h + gap * 0.14]} to={[b.x + w / 2, b.y + h + gap * 0.86]} at={next} /> : <Arrow from={[b.x + w + gap * 0.12, b.y + h / 2]} to={[b.x + w + gap * 0.88, b.y + h / 2]} at={next} />)}</g>;
        })}
        {p.loop && !tall && <><Chalk pts={[[last.x + w / 2, last.y + h + 10 * u], [last.x + w / 2, low], [back.x + w / 2, low]]} at={times[n - 1] + 14} color={c.info} seed="loop" /><Arrow from={[back.x + w / 2, low]} to={[back.x + w / 2, back.y + h + 10 * u]} at={times[n - 1] + 24} color={c.info} /></>}
      </Svg>
      {p.steps.map((s, i) => { const b = at(i), k = i % 2 ? 0.16 : 0.08; return <React.Fragment key={i}><Say text={s.text} box={part(b, k, s.note ? 0.12 : 0.14, 1 - 2 * k, s.note ? 0.48 : 0.72)} max={74 * u} at={times[i] + 6} />{s.note && <Say text={s.note} box={part(b, k + 0.02, 0.6, 0.96 - 2 * k, 0.26)} max={44 * u} at={times[i] + 14} color={c.muted} />}</React.Fragment>; })}
    </Chalked>
  );
};

const Timeline: S<{title?: string; events: ({date: string; text: string} & At)[]}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), times = useTimes(p.events, dur, 14), n = p.events.length, a = part(box, 0, p.title ? 0.22 : 0.04, 1, p.title ? 0.76 : 0.92), cell = (tall ? a.h : a.w) / n, mid = a.y + a.h * 0.42, left = a.x + a.w * 0.06, tick = 24 * u;
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, 0.16)} />
      <Svg>{tall ? <Arrow from={[left, a.y]} to={[left, a.y + a.h]} at={6} /> : <Arrow from={[a.x, mid]} to={[a.x + a.w, mid]} at={6} />}{times.map((at, i) => { const q = (i + 0.5) * cell; return <Chalk key={i} pts={tall ? [[left - tick, a.y + q], [left + tick, a.y + q]] : [[a.x + q, mid - tick], [a.x + q, mid + tick]]} at={at} long={5} w={10} color={c.primary} seed={`k${i}`} />; })}</Svg>
      {p.events.map((e, i) => {
        const b: Box = tall ? {x: left + 50 * u, y: a.y + i * cell, w: a.w * 0.94 - 50 * u, h: cell} : {x: a.x + i * cell + cell * 0.04, y: a.y, w: cell * 0.92, h: a.h}, side = tall ? 'left' : 'center';
        return <React.Fragment key={i}><Say text={e.date} box={tall ? part(b, 0, 0.06, 1, 0.4) : {...b, y: mid - 130 * u, h: 96 * u}} max={84 * u} at={times[i] + 3} color={c.primary} kind="display" align={side} /><Say text={e.text} box={tall ? part(b, 0, 0.46, 1, 0.46) : {...b, y: mid + 40 * u, h: a.y + a.h - mid - 40 * u}} max={58 * u} at={times[i] + 9} align={side} /></React.Fragment>;
      })}
    </Chalked>
  );
};

type Side = {title: string; points: string[]};
/** The T-table every teacher draws. */
const Versus: S<{title?: string; left: Side; right: Side}> = ({p, dur}) => {
  const {box, u, c} = useFrame(), top = p.title ? 0.2 : 0.02, a = part(box, 0, top, 1, 0.98 - top), head = a.h * 0.24, n = Math.max(p.left.points.length, p.right.points.length, 1), row = (a.h - head - 20 * u) / n, each = Math.min(16, (dur * 0.5) / (2 * n));
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, 0.15)} />
      <Svg><Chalk pts={[[a.x, a.y + head], [a.x + a.w, a.y + head]]} at={6} long={14} w={9} seed="th" /><Chalk pts={[[a.x + a.w / 2, a.y], [a.x + a.w / 2, a.y + a.h]]} at={14} long={14} w={9} seed="tv" /></Svg>
      {[p.left, p.right].map((s, k) => <React.Fragment key={k}><Say text={s.title} box={{x: a.x + (k * a.w) / 2 + a.w * 0.02, y: a.y, w: a.w * 0.46, h: head * 0.92}} max={92 * u} at={10 + k * 8} color={k ? c.primary : c.info} kind="title" />{s.points.map((x, i) => <Say key={i} text={x} box={{x: a.x + (k * a.w) / 2 + a.w * 0.025, y: a.y + head + 20 * u + i * row, w: a.w * 0.45, h: row * 0.9}} max={66 * u} at={26 + (i * 2 + k) * each} />)}</React.Fragment>)}
    </Chalked>
  );
};

const Quote: S<{text: string; who: string; source?: string}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), end = Math.min(dur * 0.6, 8 + Math.min(52, p.text.length * 1.4));
  return <Chalked><Say text="“" box={part(box, 0, 0, 0.14, 0.26)} max={260 * u} at={0} color={c.info} kind="display" /><Say text={p.text} box={part(box, tall ? 0.02 : 0.1, 0.16, tall ? 0.96 : 0.8, 0.56)} max={(tall ? 92 : 104) * u} at={5} kind="title" /><Svg><Chalk pts={[[box.x + box.w * 0.3, box.y + box.h * 0.78], [box.x + box.w * 0.7, box.y + box.h * 0.775]]} at={end} color={c.info} seed="ql" /></Svg><Say text={[p.who, p.source].filter(Boolean).join(', ')} box={part(box, 0, 0.8, 1, 0.18)} max={60 * u} at={end + 4} color={c.primary} /></Chalked>;
};

/** The sum on the board: its parts, the signs between them, the answer ringed. Only drawing styles have this one. */
const Formula: S<{title?: string; terms: ({text: string; note?: string; sign?: string} & At)[]; result: string; note?: string; resultAt?: number}> = ({p, dur}) => {
  const {box, u, c, tall} = useFrame(), all = [...p.terms, {text: p.result, note: p.note, sign: '=', at: p.resultAt}], times = useTimes(all, dur, p.title ? 14 : 4), n = all.length, a = part(box, 0, p.title ? 0.26 : 0.1, 1, p.title ? 0.7 : 0.8), colors = [c.text, c.info, c.alt];
  const weight = all.map((x) => Math.max(2.2, x.text.length, (x.note?.length ?? 0) * 0.4) ** 0.8), sum = weight.reduce((x, y) => x + y, 0), sign = tall ? a.h * 0.07 : a.w * 0.07, room = (tall ? a.h : a.w) - sign * (n - 1);
  let from = 0;
  return (
    <Chalked>
      <Head text={p.title} box={part(box, 0, 0, 1, 0.16)} />
      {all.map((x, i) => {
        const long = tall ? room / n : (room * weight[i]) / sum, last = i === n - 1, b: Box = tall ? {x: a.x, y: a.y + from, w: a.w, h: long} : {x: a.x + from, y: a.y, w: long, h: a.h}, s: Box = tall ? {x: a.x, y: b.y - sign, w: a.w, h: sign} : {x: b.x - sign, y: a.y + a.h * 0.2, w: sign, h: a.h * 0.36};
        const word = x.note ? part(b, 0.02, tall ? 0.02 : 0.12, 0.96, tall ? 0.6 : 0.52) : part(b, 0.02, 0.12, 0.96, tall ? 0.76 : 0.52);
        from += long + sign;
        return (
          <React.Fragment key={i}>
            {i > 0 && <Say text={x.sign ?? '+'} box={s} max={(tall ? 90 : 120) * u} at={Math.max(0, times[i] - 5)} kind="display" />}
            <Say text={x.text} box={last ? part(word, 0.08, 0.14, 0.84, 0.72) : word} max={(tall ? 130 : 190) * u} at={times[i]} color={last ? c.primary : colors[i % 3]} kind="display" />
            {x.note && <Say text={x.note} box={tall ? part(b, 0.04, 0.64, 0.92, 0.34) : part(b, 0, 0.7, 1, 0.28)} max={50 * u} at={times[i] + 8} color={c.muted} />}
            {last && <Svg><Chalk pts={oval(part(word, tall ? 0.16 : 0, 0.02, tall ? 0.68 : 1, 0.96))} at={times[i] + 14} long={18} color={c.primary} w={9} seed="fr" much={3} /></Svg>}
          </React.Fragment>
        );
      })}
    </Chalked>
  );
};

/** A print held on the board by two magnets. */
const Image: S<Slot> = ({p, dur}) => {
  const {f, box, u, c, t} = useFrame(), k = p.size ? p.size[0] / p.size[1] : 1.5, a = part(box, 0, 0, 1, p.caption ? 0.8 : 1), w = Math.min(a.w, a.h * k), h = Math.min(a.h, w / k), come = enter(f, 0, 10);
  return (
    <>
      <div style={{position: 'absolute', left: a.x + (a.w - w) / 2, top: a.y + (a.h - h) / 2, width: w, height: h, boxSizing: 'border-box', background: '#F7F5EE', padding: 14 * u, boxShadow: `0 ${10 * u}px ${26 * u}px rgba(0,0,0,0.5)`, transform: `translateY(${(1 - come) * -60 * u}px) rotate(${(1 - come) * 5 - 0.8}deg)`, opacity: come}}>
        <div style={{width: '100%', height: '100%', overflow: 'hidden', background: mixed(c.text, 80, c.background)}}>
          {p.src ? <Media src={p.src} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.02 + (f / dur) * 0.08})`}} /> : <div style={{display: 'grid', placeItems: 'center', height: '100%', padding: 30 * u, boxSizing: 'border-box', textAlign: 'center', ...face(t, p.search ?? '', 'body'), fontSize: 46 * u, color: c.background}}>{p.search}</div>}
        </div>
        {[0.2, 0.8].map((x) => <div key={x} style={{position: 'absolute', left: `${x * 100}%`, top: -12 * u, width: 40 * u, height: 40 * u, borderRadius: '50%', background: `radial-gradient(circle at 35% 30%, #fff, ${c.negative} 45%)`, boxShadow: `0 ${4 * u}px ${8 * u}px rgba(0,0,0,0.5)`}} />)}
      </div>
      {p.caption && <Chalked><Say text={p.caption} box={part(box, 0, 0.84, 1, 0.15)} max={70 * u} at={12} /></Chalked>}
    </>
  );
};

export const board: Kit = {
  scenes: {title: Title, statement: Statement, list: List, number: Number_, change: Change, bars: Bars, trend: Trend, share: Share, count: Count, flow: Flow, timeline: Timeline, versus: Versus, quote: Quote, formula: Formula, image: Image},
  sample: {still: 74, scenes: [
    {start: 0, end: 2.9, type: 'title', props: {text: 'Why things fall', accent: 'fall', kicker: 'Today'}},
    {start: 2.9, end: 6.7, type: 'formula', props: {title: 'How far it falls', terms: [{text: '5', note: 'half of gravity'}, {text: 't²', note: 'seconds, squared', sign: '×'}], result: 'metres'}},
    {start: 6.7, end: 10.3, type: 'trend', props: {title: 'A ball off a roof', unit: 'm', points: [{label: '0 s', value: 0}, {label: '1 s', value: 5}, {label: '2 s', value: 20}, {label: '3 s', value: 45}]}},
    {start: 10.3, end: 13.6, type: 'versus', props: {title: 'Dropped together', left: {title: 'Feather', points: ['air holds it up']}, right: {title: 'Hammer', points: ['cuts through air']}}},
  ]},
};
