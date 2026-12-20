// Vox. A paper collage, moved by hand: printed cut-outs of real pictures, torn strips for headlines, a highlighter, red yarn
// between pins, newspaper cuttings and a paper map of the world. Nothing glides, everything is put down in little steps.
import React, {useId, useLayoutEffect, useRef} from 'react';
import {easeOut, enter, fmt} from '../../lib/anim';
import {Fit, face, useTimes, type Box} from '../kit';
import {Media, isClip} from '../Pictures';
import type {Slot} from '../slots';
import {LAND} from '../style/land';
import {faint, jagged, mixed} from '../style/material';
import {noStop, num, places, withUnit} from '../values';
import {isUrdu} from '../words';
import {Layer, R, Svg, Txt, clamp, ease, many, mix, part, rowsOf, useFrame, type At, type Kit, type S} from './base';
import {Printed, useCutout} from './cutout';

export const INK = '#17130E', WHITE = '#FBF8F0';
type Pt = [number, number];
/** Ten pictures a second, like paper moved by hand under a camera. */
export const beat = (f: number) => Math.floor(f / 3) * 3;
export const put = (f: number, at: number, long = 9) => enter(beat(f), at, long, easeOut);
export const drawn = (f: number, at: number, long: number) => ease(beat(f), at, long);
/** It never lies quite still. */
export const boil = (f: number, seed: string | number, much = 0.5) => (R(`${seed}${Math.floor(f / 9) % 3}`) - 0.5) * much;

/** The table it all lies on: old paper, with the corner of a coloured sheet. */
export const Table: React.FC<{seed: string; color?: string; at?: 'left' | 'right' | 'low'}> = ({seed, color, at = 'right'}) => {
  const {W, H, c, u, f} = useFrame(), ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const g = ref.current!.getContext('2d')!; g.fillStyle = c.background; g.fillRect(0, 0, W, H);
    many(60).forEach((i) => { const x = R(`tx${i}`) * W, y = R(`ty${i}`) * H, r = (120 + R(`tr${i}`) * 300) * u, d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, i % 2 ? 'rgba(120,90,40,.045)' : 'rgba(255,255,255,.07)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, 2 * r, 2 * r); });
    g.strokeStyle = 'rgba(60,90,120,.13)'; g.lineWidth = 1.5 * u; const s = 54 * u; for (let x = s / 2; x < W; x += s) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = s / 2; y < H; y += s) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    many(2600).forEach((i) => { g.strokeStyle = i % 2 ? 'rgba(70,50,20,.1)' : 'rgba(255,255,255,.2)'; g.lineWidth = u; const x = R(`fx${i}`) * W, y = R(`fy${i}`) * H, a = R(`fa${i}`) * 6.3, l = (4 + R(`fl${i}`) * 16) * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); });
  }, [W, H, c.background]);
  const p = put(f, 0, 10), b: Box = at === 'low' ? {x: -W * 0.06, y: H * 0.56, w: W * 1.12, h: H * 0.6} : {x: at === 'right' ? W * 0.5 : -W * 0.14, y: -H * 0.08, w: W * 0.64, h: H * 1.16}, go = (1 - p) * (at === 'low' ? H * 0.5 : W * 0.5) * (at === 'left' ? -1 : 1);
  return <Layer><canvas ref={ref} width={W} height={H} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />{color && <div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, transform: `${at === 'low' ? `translateY(${go}px) rotate(-2.5deg)` : `translateX(${go}px) rotate(${at === 'right' ? 4 : -4}deg)`}`, filter: `drop-shadow(0 ${6 * u}px ${12 * u}px rgba(0,0,0,.28))`}}><div style={{position: 'absolute', inset: 0, background: WHITE, clipPath: jagged(`${seed}w`, 1.5, 40)}} /><div style={{position: 'absolute', inset: `${8 * u}px`, background: color, clipPath: jagged(`${seed}c`, 1.7, 44)}} /></div>}</Layer>;
};
/** A piece of paper. Cut with scissors, or torn so its white inside shows. */
export const Scrap: React.FC<{b: Box; at?: number; seed: string | number; fill?: string; turn?: number; torn?: boolean; from?: number; children?: React.ReactNode; over?: React.ReactNode}> = ({b, at = 0, seed, fill = WHITE, turn, torn, from, children, over}) => {
  const {f, u} = useFrame(), p = put(f, at), side = from ?? (R(`${seed}f`) > 0.5 ? 1 : -1), rest = turn ?? (R(`${seed}t`) - 0.5) * 3.4, origin = `${b.x + b.w / 2}px ${b.y + b.h / 2}px`;
  return (
    <Layer style={{opacity: f >= at ? 1 : 0, transformOrigin: origin, transform: `translate(${(1 - p) * 110 * side * u}px, ${(1 - p) * 60 * u}px) rotate(${rest + (1 - p) * 13 * side + boil(f, seed)}deg)`}}>
      <div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, filter: `drop-shadow(0 ${mix(26, 5, p) * u}px ${mix(26, 7, p) * u}px rgba(0,0,0,.34))`}}>{torn && <div style={{position: 'absolute', inset: -7 * u, background: WHITE, clipPath: jagged(`${seed}a`, 2.4, 22)}} />}<div style={{position: 'absolute', inset: 0, background: fill, clipPath: jagged(`${seed}b`, torn ? 2.2 : 1.1, torn ? 22 : 4)}}>{over}</div></div>
      {children}
    </Layer>
  );
};
export const Say: React.FC<{text: string; b: Box; max: number; color?: string; kind?: 'title' | 'display' | 'body'; weight?: number; align?: 'left' | 'center'}> = ({text, b, max, color = INK, kind = 'body', weight, align}) => <Txt text={text} box={b} max={max} color={color} kind={kind} weight={weight ?? (kind === 'body' ? 700 : undefined)} align={align} style={{lineHeight: isUrdu(text) ? undefined : 1.12}} still />;
export const wide = (text: string, size: number, most: number, k = 0.56) => Math.min(most, text.length * size * k + size * 1.1);
const Label: React.FC<{text?: string; b: Box; at?: number; fill?: string; color?: string; max?: number; seed?: string; turn?: number; kind?: 'title' | 'body'}> = ({text, b, at = 0, fill = INK, color = WHITE, max = 54, seed, turn, kind = 'body'}) => { const {u} = useFrame(); return text ? <Scrap b={b} at={at} seed={seed ?? text} fill={fill} turn={turn}><Say text={text} b={{x: b.x + 16 * u, y: b.y + b.h * 0.08, w: b.w - 32 * u, h: b.h * 0.84}} max={max * u} color={color} kind={kind} /></Scrap> : null; };

/** A headline on strips of paper, a highlighter over what matters. */
export const Headline: React.FC<{text: string; accent?: string | string[]; b: Box; max: number; at?: number; align?: 'left' | 'center'; lines?: number}> = ({text, accent, b, max, at = 4, align = 'center', lines}) => {
  const {f, c, t} = useFrame(), ur = isUrdu(text), clean = noStop(text), k = b.w / b.h, n = lines ?? clamp(Math.round(Math.sqrt((clean.length * 0.62) / k)), 1, 6), rows = rowsOf(clean, n), bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), hot = new Set((Array.isArray(accent) ? accent : [accent ?? '']).flatMap((a) => a.split(/\s+/)).map(bare).filter(Boolean));
  return (
    <Fit max={max} what={[rows]} box={b} align={align} gap="0.13em">
      {rows.map((row, i) => {
        const when = at + i * 5, p = put(f, when), side = i % 2 ? 1 : -1, words = row.split(' '), dark = rows.length > 1 && i === rows.length - 1 && !words.some((w) => hot.has(bare(w)));
        return (
          <div key={i} data-fit="" style={{...face(t, text, 'title'), alignSelf: align === 'left' ? 'flex-start' : undefined, position: 'relative', whiteSpace: 'nowrap', padding: ur ? '0 0.4em' : '0.06em 0.34em 0.12em', lineHeight: ur ? 1.9 : 1.04, color: dark ? WHITE : INK, opacity: f >= when ? 1 : 0, transform: `translateX(${(1 - p) * 1.4 * side}em) rotate(${(R(`${text}${i}`) - 0.5) * 2.4 + (1 - p) * 9 * side + boil(f, `${text}${i}`)}deg)`, filter: 'drop-shadow(0 0.05em 0.06em rgba(0,0,0,.34))'}}>
            <span style={{position: 'absolute', inset: 0, background: dark ? INK : WHITE, clipPath: jagged(`${text}${i}`, 1.1, 5)}} />
            {words.map((w, j) => { const on = hot.has(bare(w)), go = drawn(f, at + rows.length * 5 + 8 + j * 2, 10); return <span key={j} style={{position: 'relative'}}>{on && <span style={{position: 'absolute', left: '-0.1em', right: '-0.12em', top: '0.16em', bottom: '0.06em', background: c.alt, clipPath: `polygon(0 8%, ${go * 100}% 0, ${go * 99}% 94%, 1% 100%)`, opacity: go > 0 ? 0.92 : 0}} />}<span style={{position: 'relative'}}>{w}</span>{j < words.length - 1 ? ' ' : ''}</span>; })}
          </div>
        );
      })}
    </Fit>
  );
};
/** A picture that was cut out and put down. While no picture is linked yet it says which one belongs here. */
export const Cut: React.FC<{p?: Slot; b: Box; at?: number; seed?: string; turn?: number; drift?: number; sit?: 'middle' | 'bottom'}> = ({p, b, at = 0, seed = 'pic', turn = -2, drift = 1, sit = 'middle'}) => {
  const {f, u, c, t} = useFrame(), clip = p?.src && isClip.test(p.src) ? p.src : undefined, still = clip ? undefined : p?.src, pic = useCutout(still), q = put(f, at, 10);
  if (!p) return null;
  const k = pic ? pic.width / pic.height : p.size ? p.size[0] / p.size[1] : 1.35, w = Math.min(b.w, b.h * k), h = w / k, x = b.x + (b.w - w) / 2, y = sit === 'bottom' ? b.y + b.h - h : b.y + (b.h - h) / 2;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: f >= at ? 1 : 0, transform: `translateY(${(1 - q) * 190 * u}px) translateX(${beat(f) * 0.12 * drift * u}px) rotate(${turn + (1 - q) * 12 + boil(f, seed, 0.6)}deg) scale(${mix(1.14, 1, q)})`, filter: `drop-shadow(0 ${14 * u}px ${16 * u}px rgba(0,0,0,.38))`}}>
      {pic ? <Printed of={pic} /> : clip ? <div style={{position: 'absolute', inset: 0, background: WHITE, clipPath: jagged(`${seed}e`, 2.4, 5)}}><div style={{position: 'absolute', inset: 14 * u, clipPath: jagged(`${seed}g`, 2, 5), background: INK}}><Media src={clip} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) contrast(1.35) brightness(1.08)'}} /><div style={{position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle, #000 26%, transparent 30%)', backgroundSize: `${7 * u}px ${7 * u}px`, transform: 'rotate(45deg) scale(1.9)', mixBlendMode: 'soft-light'}} /></div></div> : still && pic === false ? <img src={still} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'grayscale(1) contrast(1.3)', border: `${12 * u}px solid ${WHITE}`, boxSizing: 'border-box'}} /> : <div style={{position: 'absolute', inset: 0, background: WHITE, clipPath: jagged(`${seed}e`, 2.4, 5)}}><div style={{position: 'absolute', inset: 14 * u, clipPath: jagged(`${seed}g`, 2, 5), backgroundColor: mixed(c.muted, 34, WHITE), backgroundImage: `radial-gradient(circle, ${mixed(INK, 50, WHITE)} 30%, transparent 34%)`, backgroundSize: `${12 * u}px ${12 * u}px`, display: 'grid', placeItems: 'center'}}><span style={{...face(t, p.search ?? p.url ?? '', 'body', 700), fontSize: 42 * u, color: INK, background: WHITE, padding: '0.3em 0.6em', margin: 30 * u, textAlign: 'center'}}>{p.search ?? p.url}</span></div></div>}
    </div>
  );
};
/** Red wool, hanging a little between two pins. */
const yarn = (a: Pt, b: Pt, sag: number) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 + sag} ${b[0]} ${b[1]}`;
const Yarn: React.FC<{a: Pt; b: Pt; go: number; sag?: number; color?: string; w?: number}> = ({a, b, go, sag, color, w = 9}) => {
  const {u, c} = useFrame(), id = useId().replace(/\W/g, ''), d = yarn(a, b, sag ?? Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.07), col = color ?? c.primary;
  return go > 0 ? <g fill="none" strokeLinecap="round"><mask id={id} maskUnits="userSpaceOnUse" x={-5000} y={-5000} width={12000} height={12000}><path d={d} stroke="#FFFFFF" strokeWidth={44 * u} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} /></mask><g mask={`url(#${id})`}><path d={d} transform={`translate(${5 * u} ${11 * u})`} stroke="rgba(0,0,0,.26)" strokeWidth={w * u} /><path d={d} stroke={mixed(col, 72, '#000000')} strokeWidth={w * u} /><path d={d} stroke={mixed(col, 84, '#FFFFFF')} strokeWidth={w * 0.62 * u} strokeDasharray={`${7 * u} ${6 * u}`} strokeLinecap="butt" /></g></g> : null;
};
export const Pin: React.FC<{at: Pt; from?: number; color?: string; size?: number}> = ({at: [x, y], from = 0, color, size = 19}) => { const {f, u, c} = useFrame(), p = put(f, from, 6), r = size * u, col = color ?? c.primary; return f >= from ? <g transform={`translate(${x} ${y - (1 - p) * 60 * u})`}><ellipse cx={r * 0.6} cy={r * 0.9} rx={r} ry={r * 0.6} fill="rgba(0,0,0,.3)" /><circle r={r} fill={mixed(col, 78, '#000000')} /><circle cx={-r * 0.1} cy={-r * 0.14} r={r * 0.84} fill={col} /><circle cx={-r * 0.34} cy={-r * 0.4} r={r * 0.26} fill="#FFFFFF" opacity={0.85} /></g> : null; };
/** A ring drawn round something with a thick marker. */
export const Ring: React.FC<{b: Box; at: number; color?: string}> = ({b, at, color}) => { const {f, u, c} = useFrame(), p = drawn(f, at, 16), pts = many(34).map((i) => { const a = -2 + (i / 30) * Math.PI * 2, k = 1 + (i / 34) * 0.07; return `${b.x + b.w / 2 + Math.cos(a) * b.w * 0.5 * k} ${b.y + b.h / 2 + Math.sin(a) * b.h * 0.5 * k}`; }); return <path d={`M${pts.join('L')}`} fill="none" stroke={color ?? c.primary} strokeWidth={15 * u} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p ? 0.9 : 0} />; };
export const Grain: React.FC<{id: string; color: string; size: number}> = ({id, color, size}) => <pattern id={id} width={size} height={size} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx={size / 2} cy={size / 2} r={size * 0.3} fill={color} /></pattern>;
export const rough = (b: Box, seed: string | number, much: number): string => { const n = 7, j = (k: string) => (R(`${seed}${k}`) - 0.5) * much; return `M${[...many(n).map((i) => `${b.x + (b.w * i) / n} ${b.y + j(`a${i}`)}`), ...many(n).map((i) => `${b.x + b.w + j(`b${i}`)} ${b.y + (b.h * i) / n}`), ...many(n).map((i) => `${b.x + b.w - (b.w * i) / n} ${b.y + b.h + j(`c${i}`)}`), ...many(n).map((i) => `${b.x + j(`d${i}`)} ${b.y + b.h - (b.h * i) / n}`)].join('L')}Z`; };
const Src: React.FC<{text?: string}> = ({text}) => { const {box, u} = useFrame(); if (!text) return null; const w = wide(text, 28 * u, box.w, 0.5), b = {x: box.x, y: box.y + box.h - 44 * u, w, h: 44 * u}; return <Scrap b={b} at={20} seed={text} turn={0.6}><Say text={text} b={part(b, 0.05, 0.06, 0.9, 0.88)} max={28 * u} color="#5b5244" /></Scrap>; };
const val = (v: unknown, unit?: string) => withUnit(fmt(num(v), places(v as number)), unit);
type Pic = {picture?: Slot};
const head = (text: string | undefined, box: Box, u: number, tall: boolean): Box => ({x: tall ? box.x + (box.w - wide(text ?? '', 84 * u, box.w, 0.52)) / 2 : box.x, y: box.y, w: wide(text ?? '', 84 * u, box.w, 0.52), h: box.h * 0.14});

// ---------- the scenes
const Title: S<{text: string; accent?: string; kicker?: string; number?: number} & Pic> = ({p}) => {
  const {W, H, box, tall, c, u, f} = useFrame(), small = [p.number !== undefined ? `${p.number}.` : '', p.kicker ?? ''].join(' ').trim(), pic = !!p.picture, art = tall ? {x: W * 0.04, y: box.y - H * 0.02, w: W * 0.92, h: box.h * 0.56} : {x: W * 0.4, y: H * 0.05, w: W * 0.6, h: H * 0.82}, b = !pic ? part(box, 0.02, small ? 0.2 : 0.08, 0.96, small ? 0.74 : 0.84) : tall ? part(box, 0, 0.56, 1, 0.44) : part(box, 0, small ? 0.34 : 0.26, 0.6, small ? 0.64 : 0.72), d = Math.min(art.w, art.h) * 0.86, sun = put(f, 1, 8), k = {x: tall || !pic ? box.x + (box.w - wide(small, 52 * u, box.w * 0.7)) / 2 : box.x, y: pic ? b.y - 96 * u : box.y, w: wide(small, 52 * u, box.w * 0.7), h: 82 * u};
  return <><Table seed={p.text} color={pic ? c.info : c.primary} at={pic ? (tall ? 'low' : 'right') : 'low'} />{pic && <div style={{position: 'absolute', left: art.x + art.w / 2 - d / 2, top: art.y + art.h / 2 - d / 2, width: d, height: d, borderRadius: '50%', background: c.alt, transform: `scale(${sun}) rotate(${boil(f, 'sun', 2)}deg)`, clipPath: jagged('sun', 0.6, 9), boxShadow: 'none'}} />}<Cut p={p.picture} b={art} at={4} seed={p.text} turn={-3} /><Label text={small} b={k} at={8} max={50} turn={-1.6} /><Headline text={p.text} accent={p.accent} b={b} max={(pic ? (tall ? 150 : 190) : 230) * u} at={9} align={tall || !pic ? 'center' : 'left'} /></>;
};
const Statement: S<{text: string; accent?: string | string[]} & Pic> = ({p}) => {
  const {W, H, box, tall, c, u} = useFrame(), pic = !!p.picture, b = !pic ? part(box, 0, 0.06, 1, 0.88) : tall ? part(box, 0, 0.46, 1, 0.54) : part(box, 0, 0.1, 0.62, 0.8);
  return <><Table seed={p.text} color={c.primary} at={tall ? 'low' : pic ? 'right' : 'left'} /><Cut p={p.picture} b={tall ? {x: W * 0.06, y: box.y, w: W * 0.88, h: box.h * 0.46} : {x: W * 0.54, y: H * 0.1, w: W * 0.46, h: H * 0.8}} at={3} seed={p.text} turn={3} /><Headline text={p.text} accent={p.accent} b={b} max={(tall ? 130 : 160) * u} at={6} align={pic && !tall ? 'left' : 'center'} /></>;
};
const List: S<{title?: string; items: ({text: string; note?: string} & At)[]} & Pic> = ({p, dur}) => {
  const {W, H, box: all, tall, c, u} = useFrame(), box = tall ? all : {...all, w: W * 0.6 - all.x}, times = useTimes(p.items, dur, 12), n = p.items.length, top = p.title ? 0.2 : 0, h = (box.h * (1 - top)) / n, colors = [c.primary, c.info, c.alt];
  return (
    <>
      <Table seed={p.title ?? 'list'} color={c.info} at={tall ? 'low' : 'right'} />{!tall && <Cut p={p.picture} b={{x: W * 0.61, y: H * 0.12, w: W * 0.37, h: H * 0.76}} at={4} turn={3} />}<Label text={p.title && noStop(p.title)} b={head(p.title, box, u, tall)} max={84} kind="title" turn={-1} />
      {p.items.map((it, i) => { const d = Math.min(h * 0.62, 130 * u), b = {x: box.x + d * 0.62, y: box.y + box.h * top + i * h + h * 0.07, w: box.w - d * 0.62, h: h * 0.84}, t = {x: b.x + d * 0.66, y: b.y, w: b.w - d * 0.9, h: b.h}, q = {x: box.x, y: b.y + (b.h - d) / 2, w: d, h: d}; return <React.Fragment key={i}><Scrap b={b} at={times[i]} seed={`l${i}${it.text}`} turn={(i % 2 ? 1 : -1) * 0.7} torn><Say text={it.text} b={it.note ? part(t, 0, 0.08, 1, 0.54) : part(t, 0, 0.08, 1, 0.84)} max={74 * u} align="left" />{it.note && <Say text={it.note} b={part(t, 0, 0.62, 1, 0.3)} max={42 * u} weight={500} color="#5b5244" align="left" />}</Scrap><Scrap b={q} at={times[i] + 4} seed={`n${i}`} fill={colors[i % 3]} turn={(i % 2 ? -1 : 1) * 5}><Say text={String(i + 1)} b={part(q, 0.1, 0.06, 0.8, 0.88)} max={d * 0.74} kind="display" color={i % 3 === 2 ? INK : WHITE} /></Scrap></React.Fragment>; })}
    </>
  );
};
/** Every digit cut from another page. */
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string; source?: string} & Pic> = ({p}) => {
  const {W, box, tall, c, u, t} = useFrame(), text = `${p.prefix ?? ''}${fmt(num(p.value), places(p.value))}${p.suffix ?? ''}`, rows = tall && text.length > 6 && text.includes(' ') ? [text.slice(0, text.lastIndexOf(' ')), text.slice(text.lastIndexOf(' ') + 1)] : [text], area = part(box, 0, p.label ? 0.04 : 0.1, 1, p.label ? 0.6 : 0.8), fills = [WHITE, c.primary, INK, c.alt, WHITE, c.info], inks = [INK, WHITE, WHITE, INK, c.primary, WHITE];
  let k = 0;
  return (
    <>
      <Table seed={text} color={c.alt} at="low" />{p.picture && <Cut p={p.picture} b={{x: W * 0.2, y: area.y - area.h * 0.1, w: W * 0.6, h: area.h * 1.2}} at={0} turn={4} />}
      {rows.map((row, r) => { const widths = [...row].map((x) => (x === ' ' ? 0.35 : /[.,:']/.test(x) ? 0.42 : /[mMwW%]/.test(x) ? 1.05 : 0.74)), sum = widths.reduce((a, x) => a + x, 0), h = Math.min(area.h / rows.length, area.w / sum), x0 = area.x + (area.w - sum * h) / 2, y0 = area.y + (area.h - h * rows.length) / 2 + r * h; let x = x0; return [...row].map((ch, i) => { const w = widths[i] * h, b = {x: x + w * 0.03, y: y0 + h * (0.04 + R(`${text}${i}y`) * 0.05), w: w * 0.94, h: h * 0.88}; x += w; if (ch === ' ') return null; const m = k++ % 6, small = /[.,:']/.test(ch); return small ? <Layer key={`${r}${i}`}><Say text={ch} b={b} max={h * 0.8} kind="display" /></Layer> : <Scrap key={`${r}${i}`} b={b} at={3 + k * 3} seed={`${text}${i}`} fill={fills[m]} turn={(R(`${text}${i}r`) - 0.5) * 11}><Txt text={ch} box={part(b, 0.04, 0.04, 0.92, 0.92)} max={h * 0.78} kind={(['display', 'body', 'title'] as const)[m % 3]} weight={m % 3 === 1 ? 900 : undefined} color={inks[m]} style={{fontFamily: m % 3 === 1 ? t.fonts.body : undefined, lineHeight: 1}} still /></Scrap>; }); })}
      {p.label && <Label text={p.label} b={{x: box.x + (box.w - wide(p.label, 74 * u, box.w, 0.54)) / 2, y: box.y + box.h * 0.7, w: wide(p.label, 74 * u, box.w, 0.54), h: box.h * (p.source ? 0.17 : 0.22)}} at={20} max={72} turn={-0.8} />}<Src text={p.source} />
    </>
  );
};
/** The old figure is crossed out, the new one is pasted over its corner. */
const Change: S<{before: number; after: number; unit?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), turn = Math.round(Math.min(34, dur * 0.34)), a = tall ? part(box, 0, 0.2, 0.78, 0.32) : part(box, 0, 0.22, 0.45, 0.46), b = tall ? part(box, 0.12, 0.5, 0.88, 0.4) : part(box, 0.46, 0.38, 0.54, 0.58), x = drawn(f, turn - 8, 12), zig = `M${a.x + a.w * 0.08} ${a.y + a.h * 0.64}L${a.x + a.w * 0.92} ${a.y + a.h * 0.3}L${a.x + a.w * 0.14} ${a.y + a.h * 0.5}L${a.x + a.w * 0.94} ${a.y + a.h * 0.66}`;
  return <><Table seed="change" color={c.info} at={tall ? 'low' : 'left'} /><Label text={p.label && noStop(p.label)} b={head(p.label, box, u, tall)} max={84} kind="title" turn={-1} /><Scrap b={a} at={4} seed="old" turn={-3} torn><Say text={val(p.before, p.unit)} b={part(a, 0.07, 0.1, 0.86, 0.8)} max={a.h * 0.66} kind="display" color="#6d6353" /></Scrap><Svg><path d={zig} fill="none" stroke={c.primary} strokeWidth={17 * u} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - x} opacity={x ? 0.92 : 0} /></Svg><Scrap b={b} at={turn + 4} seed="new" fill={c.alt} turn={2.4} torn><Say text={val(p.after, p.unit)} b={part(b, 0.07, 0.1, 0.86, 0.8)} max={b.h * 0.7} kind="display" /></Scrap><Src text={p.source} /></>;
};
/** Strips of paper, cut to length. */
const Bars: S<{title?: string; unit?: string; bars: ({label: string; value: number} & At)[]; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), times = useTimes(p.bars, dur, 14), n = p.bars.length, most = Math.max(...p.bars.map((b) => Math.abs(num(b.value))), 1e-9), id = useId().replace(/\W/g, ''), top = p.title ? 0.2 : 0.02, foot = box.h * (p.source ? 0.22 : 0.16), base = box.y + box.h - foot, room = base - box.y - box.h * top - 110 * u, cell = box.w / n, w = Math.min(cell * 0.6, 300 * u), colors = [c.primary, c.info, c.alt], line = drawn(f, 4, 12);
  return (
    <>
      <Table seed={p.title ?? 'bars'} /><Label text={p.title && noStop(p.title)} b={head(p.title, box, u, tall)} max={84} kind="title" turn={-1} />
      <Svg><defs>{colors.map((k, i) => <Grain key={i} id={`${id}${i}`} color={mixed(INK, 46, k)} size={11 * u} />)}</defs>{p.bars.map((b, i) => { const go = put(f, times[i], 12), h = Math.max(26 * u, (Math.abs(num(b.value)) / most) * room), r = {x: box.x + (i + 0.5) * cell - w / 2, y: base - h * go, w, h: h * go + 6 * u}; return go > 0 && <g key={i} transform={`rotate(${(R(`br${i}`) - 0.5) * 1.6 + boil(f, i, 0.3)} ${r.x + w / 2} ${base})`} style={{filter: `drop-shadow(${5 * u}px ${7 * u}px ${6 * u}px rgba(0,0,0,.3))`}}><path d={rough({x: r.x - 8 * u, y: r.y - 8 * u, w: w + 16 * u, h: r.h + 8 * u}, `o${i}`, 9 * u)} fill={WHITE} /><path d={rough(r, `i${i}`, 8 * u)} fill={colors[i % 3]} /><path d={rough(r, `i${i}`, 8 * u)} fill={`url(#${id}${i % 3})`} opacity={0.5} /></g>; })}<path d={`M${box.x} ${base + 5 * u}Q${box.x + box.w * 0.5} ${base - 3 * u} ${box.x + box.w} ${base + 6 * u}`} fill="none" stroke={INK} strokeWidth={11 * u} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - line} opacity={line ? 1 : 0} /></Svg>
      {p.bars.map((b, i) => { const h = Math.max(26 * u, (Math.abs(num(b.value)) / most) * room), v = val(b.value, p.unit), vw = Math.min(cell * 0.9, v.length * 40 * u + 50 * u), q = {x: box.x + (i + 0.5) * cell - vw / 2, y: base - h - 92 * u, w: vw, h: 92 * u}, l = {x: box.x + i * cell + cell * 0.04, y: base + 20 * u, w: cell * 0.92, h: box.h * 0.12}; return <React.Fragment key={i}><Scrap b={q} at={times[i] + 9} seed={`v${i}`}><Say text={v} b={part(q, 0.06, 0.06, 0.88, 0.88)} max={70 * u} kind="display" /></Scrap><Layer style={{opacity: f >= times[i] ? 1 : 0}}><Say text={b.label} b={l} max={58 * u} /></Layer></React.Fragment>; })}<Src text={p.source} />
    </>
  );
};
/** Wool from pin to pin on squared paper. */
const Trend: S<{title?: string; unit?: string; points: {label?: string; value: number}[]; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), v = p.points.map((x) => num(x.value)), lo = Math.min(...v, 0), hi = Math.max(...v), n = v.length, top = p.title ? 0.19 : 0, sheet = part(box, 0, top, 1, 1 - top - (p.source ? 0.07 : 0)), a = part(sheet, 0.08, 0.22, 0.82, 0.56), skip = Math.ceil(n / (tall ? 4 : 7)), each = Math.min(12, (dur * 0.55) / Math.max(1, n - 1)), when = (i: number) => 14 + i * each, xy = v.map((y, i): Pt => [a.x + (i / Math.max(1, n - 1)) * a.w, a.y + a.h - ((y - lo) / (hi - lo || 1)) * a.h]);
  return (
    <>
      <Table seed={p.title ?? 'trend'} color={c.info} at={tall ? 'low' : 'right'} /><Scrap b={sheet} at={2} seed="graph" torn turn={-0.4} over={<div style={{position: 'absolute', inset: 0, backgroundImage: `linear-gradient(${faint(c.info, 30)} ${2.5 * u}px, transparent 0), linear-gradient(90deg, ${faint(c.info, 30)} ${2.5 * u}px, transparent 0)`, backgroundSize: `${52 * u}px ${52 * u}px`}} />} /><Label text={p.title && noStop(p.title)} b={head(p.title, box, u, tall)} at={4} max={84} kind="title" turn={-1} />
      <Svg><path d={`M${a.x - 24 * u} ${a.y - 40 * u}L${a.x - 20 * u} ${a.y + a.h + 18 * u}L${a.x + a.w + 30 * u} ${a.y + a.h + 14 * u}`} fill="none" stroke={INK} strokeWidth={8 * u} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawn(f, 6, 14)} />{xy.slice(1).map((q, i) => <Yarn key={i} a={xy[i]} b={q} go={drawn(f, when(i) + 2, each)} sag={12 * u} />)}{xy.map((q, i) => <Pin key={i} at={q} from={when(i)} color={i === n - 1 ? c.primary : c.info} />)}</Svg>
      {xy.map(([x, y], i) => { const last = i === n - 1, some = last || (i % skip === 0 && n - 1 - i >= skip), w = 250 * u, s = val(p.points[i].value, p.unit), b = {x: clamp(x - (s.length * 44 * u + 50 * u) / 2, sheet.x, sheet.x + sheet.w - s.length * 44 * u - 50 * u), y: y - 136 * u, w: s.length * 44 * u + 50 * u, h: 96 * u}; return f >= when(i) ? <React.Fragment key={i}>{some && p.points[i].label && <Say text={p.points[i].label!} b={{x: x - w / 2, y: a.y + a.h + 28 * u, w, h: 64 * u}} max={50 * u} />}{last ? <Scrap b={b} at={when(i) + 4} seed="last" fill={c.alt}><Say text={s} b={part(b, 0.06, 0.06, 0.88, 0.88)} max={76 * u} kind="display" /></Scrap> : (!i || n < 6) && <Say text={s} b={{x: x - w / 2 + (i ? 0 : 30 * u), y: y - 92 * u, w, h: 62 * u}} max={48 * u} kind="display" />}</React.Fragment> : null; })}<Src text={p.source} />
    </>
  );
};
/** A paper disc with a piece cut out and pulled away. */
const Share: S<{value: number; label?: string; source?: string}> = ({p}) => {
  const {f, box, tall, c, u} = useFrame(), v = clamp(num(p.value), 0, 100), d = tall ? Math.min(box.w * 0.86, box.h * 0.48) : Math.min(box.h * 0.88, box.w * 0.44), r = d / 2, cx = tall ? box.x + box.w / 2 : box.x + box.w * 0.04 + r, cy = tall ? box.y + r + box.h * 0.02 : box.y + box.h / 2, id = useId().replace(/\W/g, ''), q = put(f, 2, 9), out = drawn(f, 18, 14), mid = -Math.PI / 2 + (v / 100) * Math.PI, e = -Math.PI / 2 + (Math.min(99.9, v) / 100) * Math.PI * 2, rim = (a0: number, a1: number) => many(41).map((i) => { const a = mix(a0, a1, i / 40), k = r * (1 + (R(`rim${Math.round(a * 8)}`) - 0.5) * 0.012); return `${cx + Math.cos(a) * k} ${cy + Math.sin(a) * k}`; }).join('L'), rest = `M${cx} ${cy}L${rim(e, Math.PI * 1.5)}Z`, piece = `M${cx} ${cy}L${rim(-Math.PI / 2, e)}Z`, dx = Math.cos(mid) * out * 34 * u, dy = Math.sin(mid) * out * 34 * u, text = `${fmt(v, places(p.value))}%`, n = tall ? part(box, 0.16, 0.54, 0.68, 0.18) : part(box, 0.56, 0.12, 0.4, 0.36), shadow = {filter: `drop-shadow(${4 * u}px ${9 * u}px ${9 * u}px rgba(0,0,0,.34))`};
  return <><Table seed="share" color={c.alt} at={tall ? 'low' : 'right'} /><Svg style={{transform: `rotate(${(1 - q) * -40 + boil(f, 'disc')}deg) scale(${mix(0.8, 1, q)})`, transformOrigin: `${cx}px ${cy}px`, opacity: f >= 2 ? 1 : 0}}><defs><Grain id={id} color="#8d8371" size={13 * u} /><Grain id={`${id}p`} color={mixed(INK, 46, c.primary)} size={11 * u} /></defs>{v < 99.9 && <g style={shadow}><path d={rest} fill={WHITE} stroke={WHITE} strokeWidth={14 * u} strokeLinejoin="round" /><path d={rest} fill={`url(#${id})`} opacity={0.6} /></g>}<g transform={`translate(${dx} ${dy})`} style={shadow}><path d={piece} fill={c.primary} stroke={WHITE} strokeWidth={14 * u} strokeLinejoin="round" /><path d={piece} fill={`url(#${id}p)`} opacity={0.5} /></g></Svg><Scrap b={n} at={22} seed="pc" turn={-2.4}><Say text={text} b={part(n, 0.06, 0.06, 0.88, 0.88)} max={n.h * 0.84} kind="display" color={c.primary} /></Scrap>{p.label && <Label text={p.label} b={tall ? part(box, 0.03, 0.75, 0.94, 0.17) : part(box, 0.52, 0.56, 0.48, 0.26)} at={30} max={70} turn={1} />}<Src text={p.source} /></>;
};
/** A chain of paper people. */
const Count: S<{total: number; filled: number; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), total = clamp(Math.round(num(p.total)), 1, 100), filled = clamp(Math.round(num(p.filled)), 0, total), a = part(box, 0.01, 0.02, 0.98, 0.64), fit = (k: number) => Math.min(a.w / k, a.h / Math.ceil(total / k) / 1.5), cols = many(total).map((i) => i + 1).reduce((x, k) => (fit(k) > fit(x) ? k : x), 1), s = fit(cols), rows = Math.ceil(total / cols), each = Math.min(3, (dur * 0.45) / total), man = 'M50 4C62 4 70 13 70 25C70 36 62 45 50 45C38 45 30 36 30 25C30 13 38 4 50 4ZM34 48H66L101 62V76L72 70L70 96L80 146H58L50 108L42 146H20L30 96L28 70L-1 76V62Z', n = part(box, 0, 0.72, tall ? 0.42 : 0.26, p.source ? 0.2 : 0.26);
  return <><Table seed="count" color={c.info} at="low" /><Svg>{many(total).map((i) => { const line = Math.floor(i / cols), inRow = Math.min(cols, total - line * cols), x = a.x + (a.w - inRow * s) / 2 + (i % cols) * s, y = a.y + (a.h - rows * s * 1.5) / 2 + line * s * 1.5, at = 2 + i * each, q = put(f, at, 6), on = i < filled; return f >= at && <g key={i} transform={`translate(${x} ${y - (1 - q) * 40 * u}) scale(${s / 100})`} style={{filter: `drop-shadow(0 ${5 * u}px ${4 * u}px rgba(0,0,0,.28))`}}><path d={man} fill={on ? c.primary : WHITE} stroke={on ? mixed(c.primary, 80, '#000000') : '#cfc6b3'} strokeWidth={2} /></g>; })}</Svg><Scrap b={n} at={10} seed="cn" fill={c.alt} turn={-2}><Say text={`${filled} / ${total}`} b={part(n, 0.06, 0.08, 0.88, 0.84)} max={120 * u} kind="display" /></Scrap>{p.label && <Label text={p.label} b={{x: n.x + n.w + 20 * u, y: n.y + n.h * 0.1, w: box.w - n.w - 24 * u, h: n.h * 0.82}} at={16} max={68} turn={0.8} />}<Src text={p.source} /></>;
};
/** Notes pinned up, joined with wool. */
const Board: React.FC<{title?: string; stops: {big?: string; text: string; note?: string; at?: number}[]; dur: number; loop?: boolean}> = ({title, stops, dur, loop}) => {
  const {f, box, tall, c, u} = useFrame(), times = useTimes(stops, dur, 14), n = stops.length, top = title ? 0.2 : 0.02, a = part(box, 0, top, 1, 1 - top), fills = [WHITE, '#F3E6B8', '#DCEAF2'], cell = (tall ? a.h : a.w) / n, at = (i: number): Box => (tall ? {x: a.x + (i % 2 ? a.w * 0.14 : 0), y: a.y + i * cell + cell * 0.12, w: a.w * 0.86, h: cell * 0.8} : {x: a.x + i * cell + cell * 0.05, y: a.y + (i % 2 ? a.h * 0.24 : a.h * 0.04), w: cell * 0.9, h: a.h * 0.7}), pin = (i: number): Pt => { const b = at(i); return [b.x + b.w * 0.5, b.y + 16 * u]; };
  // On a tall page the wool runs behind the notes, so it never crosses their words.
  const wool = <>{stops.slice(1).map((_, i) => <Yarn key={i} a={pin(i)} b={pin(i + 1)} go={drawn(f, times[i + 1] - 6, 12)} sag={(tall ? 0 : 70) * u} />)}{loop && <Yarn a={pin(n - 1)} b={pin(0)} go={drawn(f, times[n - 1] + 14, 16)} sag={(tall ? 0 : -130) * u} color={c.info} />}</>;
  return (
    <>
      <Table seed={title ?? 'flow'} color={c.info} at={tall ? 'left' : 'low'} /><Label text={title && noStop(title)} b={head(title, box, u, tall)} max={84} kind="title" turn={-1} />
      {tall && <Svg>{wool}</Svg>}
      {stops.map((s, i) => { const b = at(i), hot = [c.primary, c.info, mixed(c.alt, 70, '#000000')][i % 3]; return <Scrap key={i} b={b} at={times[i]} seed={`f${i}${s.text}`} fill={fills[i % 3]} turn={(i % 2 ? 1 : -1) * (tall ? 1 : 1.8)} torn={i % 2 === 0}>{s.big && <Say text={s.big} b={part(b, 0.07, 0.13, 0.86, 0.36)} max={130 * u} kind="display" color={hot} />}<Say text={s.text} b={s.big ? part(b, 0.07, 0.5, 0.86, 0.44) : part(b, 0.08, 0.14, 0.84, s.note ? 0.48 : 0.76)} max={74 * u} kind={s.big ? 'body' : 'title'} />{s.note && <Say text={s.note} b={part(b, 0.08, 0.66, 0.84, 0.26)} max={46 * u} weight={600} color="#5b5244" />}</Scrap>; })}
      <Svg>{!tall && wool}{stops.map((_, i) => <Pin key={i} at={pin(i)} from={times[i] + 3} color={i % 2 ? c.info : c.primary} size={22} />)}</Svg>
    </>
  );
};
const Flow: S<{title?: string; steps: ({text: string; note?: string} & At)[]; loop?: boolean}> = ({p, dur}) => <Board title={p.title} stops={p.steps} dur={dur} loop={p.loop} />;
const Timeline: S<{title?: string; events: ({date: string; text: string} & At)[]}> = ({p, dur}) => <Board title={p.title} stops={p.events.map((e) => ({big: e.date, text: e.text, at: e.at}))} dur={dur} />;
type Side = {title: string; points: string[]} & Pic;
/** One page, torn in half. */
const Versus: S<{title?: string; left: Side; right: Side}> = ({p, dur}) => {
  const {f, W, H, box, tall, c, u} = useFrame(), mid = tall ? box.y + box.h * 0.54 : W / 2, open = drawn(f, 8, 14) * 20 * u, each = Math.min(14, (dur * 0.4) / Math.max(1, p.left.points.length + p.right.points.length)), tear = many(31).map((i) => { const k = i / 30, j = (R(`tear${i}`) - 0.5) * 46 * u; return tall ? `${W * k} ${mid + j}` : `${mid + j} ${H * k}`; });
  const half = (k: number) => (tall ? (k ? `M${tear.join('L')}L${W} ${H * 1.1}L0 ${H * 1.1}Z` : `M${tear.join('L')}L${W} ${-H * 0.1}L0 ${-H * 0.1}Z`) : k ? `M${tear.join('L')}L${W * 1.1} ${H}L${W * 1.1} 0Z` : `M${tear.join('L')}L${-W * 0.1} ${H}L${-W * 0.1} 0Z`);
  return (
    <>
      <Table seed="versus" /><Svg>{[0, 1].map((k) => { const go = (k ? 1 : -1) * open, move = tall ? `translate(0 ${go})` : `translate(${go} 0)`, edge = tall ? `translate(0 ${-(k ? 1 : -1) * 13 * u})` : `translate(${-(k ? 1 : -1) * 13 * u} 0)`; return <g key={k} transform={move} style={{filter: `drop-shadow(0 ${6 * u}px ${12 * u}px rgba(0,0,0,.4))`}}><path d={half(k)} transform={edge} fill={WHITE} /><path d={half(k)} fill={k ? c.primary : c.info} /></g>; })}</Svg>
      {[p.left, p.right].map((s, k) => { const top = p.title && (!tall || !k) ? 0.15 : 0.02, a = tall ? (k ? {x: box.x, y: mid + 40 * u, w: box.w, h: box.y + box.h - mid - 40 * u} : {x: box.x, y: box.y + box.h * 0.13, w: box.w, h: mid - box.y - box.h * 0.13 - 40 * u}) : {x: k ? mid + 50 * u : box.x, y: box.y + box.h * top, w: mid - box.x - 60 * u, h: box.h * (1 - top)}, n = Math.max(1, s.points.length), pic = s.picture ? 0.36 : 0, hh = tall ? 0.36 : 0.25, row = (a.h * (1 - hh - pic - 0.04)) / n, w = wide(s.title, 110 * u, a.w * 0.96, 0.56), t = {x: a.x + (a.w - w) / 2, y: a.y, w, h: a.h * hh * 0.86}; return <React.Fragment key={k}>{s.picture && <Cut p={s.picture} b={part(a, 0.05, hh, 0.9, pic)} at={10 + k * 4} turn={k ? 2 : -2} />}<Scrap b={t} at={4 + k * 4} seed={`vt${k}`} turn={k ? 1.4 : -1.4}><Say text={s.title} b={part(t, 0.06, 0.05, 0.88, 0.9)} max={116 * u} kind="title" /></Scrap>{s.points.map((x, i) => { const b = {x: a.x + a.w * 0.04, y: a.y + a.h * (hh + pic) + i * row + row * 0.07, w: a.w * 0.92, h: Math.min(row * 0.84, 190 * u)}; return <Scrap key={i} b={b} at={18 + (i * 2 + k) * each} seed={`vp${k}${i}`} fill={INK} turn={(i % 2 ? 1 : -1) * 0.8}><Say text={x} b={part(b, 0.05, 0.08, 0.9, 0.84)} max={62 * u} color={WHITE} /></Scrap>; })}</React.Fragment>; })}
      {p.title && <Label text={noStop(p.title)} b={{x: box.x + (box.w - wide(p.title, 74 * u, box.w * 0.98, 0.54)) / 2, y: box.y, w: wide(p.title, 74 * u, box.w * 0.98, 0.54), h: box.h * 0.115}} at={2} max={74} kind="title" turn={-0.6} />}
    </>
  );
};
/** A cutting from the paper. The highlighter goes over the words. */
const Quote: S<{text: string; who: string; source?: string} & Pic> = ({p, dur}) => {
  const {f, box, tall, c, u, t, W, H} = useFrame(), pic = !!p.picture, b = tall ? part(box, 0, pic ? 0.3 : 0.04, 1, pic ? 0.58 : 0.82) : part(box, pic ? 0.34 : 0.1, 0.02, pic ? 0.66 : 0.8, 0.84), body = part(b, 0.07, 0.17, 0.86, tall ? 0.6 : 0.56), go = drawn(f, 14, Math.min(60, dur * 0.5)), who = [p.who, p.source].filter(Boolean).join(', '), w = wide(who, 56 * u, box.w * 0.9), k = {x: tall ? box.x + (box.w - w) / 2 : b.x + b.w - w, y: box.y + box.h - 92 * u, w, h: 92 * u}, ur = isUrdu(p.text), greek = (x: number, wd: number, y: number, n: number) => many(n).map((i) => <rect key={`${x}${i}`} x={x} y={y + i * 15 * u} width={wd * (i === n - 1 ? 0.6 : 0.94 + R(`gr${x}${i}`) * 0.06)} height={6 * u} fill="#b9ae99" />);
  return (
    <>
      <Table seed={p.who} color={c.primary} at={tall ? 'low' : 'left'} />{pic && <Cut p={p.picture} b={tall ? {x: W * 0.12, y: box.y - H * 0.01, w: W * 0.76, h: box.h * 0.34} : {x: box.x - W * 0.02, y: H * 0.1, w: box.w * 0.38, h: H * 0.8}} at={2} turn={-3} />}
      <Scrap b={b} at={4} seed="paper" torn turn={0.8} fill="#F2ECDD">
        <Svg><path d={`M${b.x + b.w * 0.06} ${b.y + b.h * 0.115}H${b.x + b.w * 0.94}M${b.x + b.w * 0.06} ${b.y + b.h * 0.13}H${b.x + b.w * 0.94}`} stroke={INK} strokeWidth={3 * u} />{greek(b.x + b.w * 0.07, b.w * 0.4, b.y + b.h * 0.045, 2)}{many(tall ? 2 : 3).map((i) => { const m = tall ? 2 : 3, cw = (b.w * 0.86) / m; return <g key={i}>{greek(b.x + b.w * 0.07 + i * cw, cw * 0.9, b.y + b.h * (tall ? 0.8 : 0.77), Math.floor((b.h * 0.17) / (15 * u)))}</g>; })}</Svg>
        <Fit max={(tall ? 84 : 92) * u} what={p.text} box={body}><div data-fit="" style={{...face(t, p.text, 'title'), color: INK, lineHeight: ur ? 2 : 1.22, maxWidth: '100%'}}><span style={{backgroundImage: `linear-gradient(${c.alt}, ${c.alt})`, backgroundRepeat: 'no-repeat', backgroundSize: `${go * 100}% 82%`, backgroundPosition: `${ur ? 100 : 0}% 60%`, boxDecorationBreak: 'slice', padding: '0.02em 0.06em'}}>{p.text}</span></div></Fit>
      </Scrap>
      <Label text={who} b={k} at={12} max={56} turn={-1.2} />
    </>
  );
};
const Image: S<Slot> = ({p}) => {
  const {W, H, box, tall, c, u, f} = useFrame(), b = {x: W * 0.07, y: box.y - H * (tall ? 0 : 0.04), w: W * 0.86, h: box.h * (p.caption ? 0.84 : 1.04)}, w = wide(p.caption ?? '', 64 * u, box.w), k = {x: box.x + (box.w - w) / 2, y: box.y + box.h - 106 * u, w, h: 106 * u}, m = p.mark ? {x: b.x + b.w * (p.focus?.[0] ?? 0.5) - b.h * 0.2, y: b.y + b.h * (p.focus?.[1] ?? 0.5) - b.h * 0.18, w: b.h * 0.4, h: b.h * 0.36} : null;
  return <><Table seed={p.search ?? p.caption ?? 'image'} color={[c.alt, c.info, c.primary][(p.search ?? '').length % 3]} at={tall ? 'low' : (p.search ?? '').length % 2 ? 'left' : 'right'} /><Layer style={{transform: `scale(${1 + beat(f) * 0.0005})`}}><Cut p={p} b={b} at={2} turn={-1.6} />{m && <Svg><Ring b={m} at={20} /></Svg>}</Layer><Label text={p.caption} b={k} at={14} max={64} turn={1} /></>;
};
type Place = {name?: string; lat: number; lon: number; note?: string} & At;
/** The world, cut from paper and stood up a little from the sea. */
const World: S<{title?: string; places: Place[]; route?: boolean}> = ({p, dur}) => {
  const {f, W, H, box, tall, c, u} = useFrame(), times = useTimes(p.places, dur, 14), n = p.places.length, xy = p.places.map((q): Pt => [((num(q.lon) + 180) / 360) * 2000, ((90 - num(q.lat)) / 180) * 1000]), xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]), mid: Pt = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], rest = part(box, 0.1, p.title ? 0.24 : 0.12, 0.8, p.title ? 0.6 : 0.72), near = Math.min(rest.w / Math.max(60, Math.max(...xs) - Math.min(...xs)), rest.h / Math.max(40, Math.max(...ys) - Math.min(...ys))), k = near * (1 + beat(f) * 0.0004), to = ([x, y]: Pt): Pt => [rest.x + rest.w / 2 + (x - mid[0]) * k, rest.y + rest.h / 2 + (y - mid[1]) * k], at = xy.map(to), up = put(f, 2, 14), id = useId().replace(/\W/g, ''), sea = mixed(c.info, 62, WHITE);
  const labels = p.places.reduce<(Box | null)[]>((done, q, i) => { if (!q.name) return [...done, null]; const w = Math.min(box.w * 0.6, Math.max(q.name.length * 33 * u, (q.note?.length ?? 0) * 23 * u) + 54 * u), h = (q.note ? 128 : 84) * u, spots = [28, -44 - h / u, 120, -140 - h / u].map((d) => ({x: clamp(at[i][0] - w / 2, box.x, box.x + box.w - w), y: clamp(at[i][1] + d * u, box.y, box.y + box.h - h), w, h})), hits = (a: Box) => done.some((b) => b && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h) || (!!p.title && a.y < box.y + box.h * 0.15); return [...done, spots.find((a) => !hits(a)) ?? spots[0]]; }, []);
  return (
    <>
      <Layer style={{background: sea}} /><Svg><defs><Grain id={id} color={mixed(INK, 20, '#EADFC4')} size={10 / k} /></defs><g stroke={faint(WHITE, 40)} strokeWidth={3 * u}>{many(14).map((i) => <path key={i} d={`M${(W * i) / 13} 0V${H}`} />)}{many(10).map((i) => <path key={i} d={`M0 ${(H * i) / 9}H${W}`} />)}</g>
        {[3, 2, 1, 0].map((e) => <g key={e} transform={`translate(${rest.x + rest.w / 2 - mid[0] * k} ${rest.y + rest.h / 2 - mid[1] * k + e * 6 * u * up + (1 - up) * 40 * u}) scale(${k})`} opacity={up} style={e === 3 ? {filter: `drop-shadow(0 ${16 * u}px ${12 * u}px rgba(0,0,0,.35))`} : undefined}>{[-2000, 0, 2000].map((x) => <g key={x} transform={`translate(${x})`}><path d={LAND} fillRule="evenodd" fill={e ? mixed('#B9A77F', 100 - e * 8, '#000000') : '#F0E6CC'} stroke={e ? undefined : WHITE} strokeWidth={5 * u / k} />{!e && <path d={LAND} fillRule="evenodd" fill={`url(#${id})`} opacity={0.5} />}</g>)}</g>)}
        {many(tall ? 2 : 3).map((i) => <rect key={i} x={(W * (i + 1)) / (tall ? 3 : 4) - 16 * u} width={32 * u} height={H} fill={`rgba(0,0,0,${i % 2 ? 0.05 : 0.07})`} />)}{(p.route ?? true) && at.slice(1).map((q, i) => <Yarn key={i} a={at[i]} b={q} go={drawn(f, times[i + 1] - 12, 13)} sag={(p.places[i].name && p.places[i + 1].name ? -0.12 : 0.05) * Math.hypot(q[0] - at[i][0], q[1] - at[i][1])} w={11} />)}{at.map((q, i) => <Pin key={i} at={q} from={times[i]} size={p.places[i].name ? 24 : 13} color={i === n - 1 ? c.alt : c.primary} />)}</Svg>
      <Label text={p.title && noStop(p.title)} b={head(p.title, box, u, tall)} at={4} max={84} kind="title" turn={-1} />{labels.map((b, i) => b && <Scrap key={i} b={b} at={times[i] + 3} seed={`pl${i}`}><Say text={p.places[i].name!} b={part(b, 0.06, 0.06, 0.88, p.places[i].note ? 0.54 : 0.88)} max={56 * u} />{p.places[i].note && <Say text={p.places[i].note!} b={part(b, 0.06, 0.58, 0.88, 0.36)} max={38 * u} weight={500} color="#5b5244" />}</Scrap>)}
    </>
  );
};

export const vox: Kit = {
  full: true,
  scenes: {title: Title, statement: Statement, list: List, number: Number_, change: Change, bars: Bars, trend: Trend, share: Share, count: Count, flow: Flow, timeline: Timeline, versus: Versus, quote: Quote, image: Image, map: World},
  sample: {still: 66, scenes: [
    {start: 0, end: 3, type: 'title', props: {text: 'Why ships go the long way', accent: 'long way', picture: {src: 'art:ship'}}},
    {start: 3, end: 7, type: 'map', props: {title: 'Around the Cape', places: [{name: 'Singapore', lat: 1.3, lon: 103.8, at: 0.4}, {lat: -8, lon: 80, at: 0.9}, {lat: -36.5, lon: 24, at: 1.3}, {lat: 2, lon: -13, at: 1.7}, {lat: 37, lon: -12, at: 2.1}, {name: 'Rotterdam', lat: 51.9, lon: 4.5, at: 2.5}]}},
    {start: 7, end: 10.2, type: 'bars', props: {title: 'Nautical miles, roughly', bars: [{label: 'Through Suez', value: 8300}, {label: 'Around the Cape', value: 11800}]}},
    {start: 10.2, end: 13.2, type: 'quote', props: {text: 'Longer, slower, and sometimes still cheaper', who: 'Made-up shipping paper', picture: {src: 'art:globe'}}},
  ]},
};
