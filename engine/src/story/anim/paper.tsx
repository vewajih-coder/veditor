// Vox. Everything is paper put down by hand, ten pictures a second: torn strips, cut-outs printed in dots, wool between pins,
// a marker, jointed paper people held together with brass pins. Nothing glides and nothing glows.
import React, {useId} from 'react';
import type {Box} from '../kit';
import {Layer, R, Svg, Txt, clamp, ease, many, mix, part, useFrame} from '../kits/base';
import {Cut, Grain, Headline, INK, Pin, Ring as Marker, Say, Scrap, Table, WHITE, beat, boil, drawn, put, rough, wide} from '../kits/vox';
import {LAND} from '../style/land';
import {faint, jagged, mixed} from '../style/material';
import {wordsIn, type Pieces} from './pieces';
import {apart as moved, path, thing as shapes, type Part, type Pt} from './things';

const SOFT = '#5b5244';
const useC = () => { const x = useFrame(); return {...x, col: (i = 0) => [x.c.primary, x.c.info, x.c.alt, '#3E8E5A', '#6B4E9B'][((i % 5) + 5) % 5], on: (i = 0) => (((i % 5) + 5) % 5 === 2 ? INK : WHITE)}; };
const uid = () => useId().replace(/\W/g, '');
const SHADE = 'rgba(0,0,0,.34)';

const World: Pieces['World'] = ({seed, i = 0, low}) => {
  const {H, W, u, col} = useC(), side = (['right', 'left', 'low'] as const)[(i + Math.floor(R(seed) * 2)) % 3];
  return <><Table seed={seed} color={low === undefined ? col(i + 1) : undefined} at={side} />{low !== undefined && <div style={{position: 'absolute', left: -W * 0.03, top: H * low, width: W * 1.06, height: H * (1 - low) + 60 * u, filter: `drop-shadow(0 ${-4 * u}px ${8 * u}px rgba(0,0,0,.25))`}}><div style={{position: 'absolute', inset: 0, background: WHITE, clipPath: jagged(`${seed}g`, 2.4, 60)}} /><div style={{position: 'absolute', inset: `${10 * u}px 0 0 0`, background: '#B98F5A', clipPath: jagged(`${seed}h`, 2.2, 60)}} /></div>}</>;
};
const Head: Pieces['Head'] = ({text, b}) => { const {u} = useC(), w = wide(text, 80 * u, b.w, 0.54), q = {x: b.x + (b.w - w) / 2, y: b.y, w, h: b.h}; return <Scrap b={q} at={0} seed={text} fill={INK} turn={-0.8}><Say text={text} b={part(q, 0.03, 0.1, 0.94, 0.8)} max={80 * u} color={WHITE} kind="title" /></Scrap>; };
/** Words on one scrap that is only as large as they need. */
const Note: React.FC<{text: string; b: Box; max: number; at: number; fill: string; color: string; align?: 'left' | 'center'; kind?: 'title' | 'body'}> = ({text, b, max, at, fill, color, align, kind = 'body'}) => {
  const k = 0.53, lines = (s: number) => Math.ceil((text.length * s * k * 1.08) / Math.max(1, b.w - s * 1.1)); let size = Math.min(max, b.h / 1.45); while (size > 10 && lines(size) * size * 1.2 + size * 0.4 > b.h) size *= 0.95;
  const n = lines(size), w = n > 1 ? b.w : Math.min(b.w, text.length * size * k * 1.06 + size * 1.1), h = Math.min(b.h, n * size * 1.2 + size * 0.42), q = {x: align === 'left' ? b.x : b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h};
  return <Scrap b={q} at={at} seed={`${text}${Math.round(b.x)}`} fill={fill}><Say text={text} b={{x: q.x + size * 0.35, y: q.y + size * 0.1, w: w - size * 0.7, h: h - size * 0.2}} max={size} color={color} align={align} kind={kind} /></Scrap>;
};
const Words: Pieces['Words'] = ({text, b, max, at = 0, accent, align, tone = 'text', kind = 'title'}) => { const {f, c} = useC(); if (f < at) return null; return kind === 'title' && tone === 'text' ? <Headline text={text} accent={accent} b={b} max={max} at={at} align={align} /> : <Note text={text} b={b} max={max} at={at} align={align} fill={tone === 'main' ? c.primary : WHITE} color={tone === 'main' ? WHITE : tone === 'soft' ? SOFT : INK} />; };
/** A figure cut out of coloured paper, one sign at a time. */
const Big: Pieces['Big'] = ({text, b, at = 0, i = 0, align}) => {
  const {f, col} = useC(), p = put(f, at), size = Math.min(b.h * 0.98, (b.w / Math.max(1, text.length)) * 1.78);
  return <Layer style={{opacity: f >= at ? 1 : 0, transformOrigin: `${b.x + b.w / 2}px ${b.y + b.h / 2}px`, transform: `translateY(${(1 - p) * 120}px) rotate(${(1 - p) * -8 + boil(f, text.length)}deg)`}}><Txt text={text} box={b} max={size} kind="display" align={align} color={col(i)} still style={{lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', WebkitTextStroke: `0.12em ${WHITE}`, paintOrder: 'stroke fill', filter: `drop-shadow(0 0.04em 0.04em ${SHADE})`}} /></Layer>;
};
const Card: Pieces['Card'] = ({b, at = 0, i = 0, hot, big, text, note, say, align = 'center', pic}) => {
  const {f, u, c, col} = useC(), n = wordsIn(b, pic), seed = `c${i}${text}${big}`, tape = Math.min(150 * u, b.w * 0.34), p = put(f, at);
  const left = say && say[0] < b.x, right = say && say[0] > b.x + b.w, cx = say ? clamp(say[0], b.x + 70 * u, b.x + b.w - 70 * u) : 0, cy = say ? clamp(say[1], b.y + 60 * u, b.y + b.h - 60 * u) : 0, e = 34 * u, tail = !say ? '' : left || right ? `M${left ? b.x + e : b.x + b.w - e} ${cy - e}L${mix(left ? b.x : b.x + b.w, say[0], 0.8)} ${cy + e * 0.5}L${left ? b.x + e : b.x + b.w - e} ${cy + e}Z` : `M${cx - e} ${b.y + b.h - e}L${cx} ${mix(b.y + b.h, say[1], 0.8)}L${cx + e} ${b.y + b.h - e}Z`;
  return <>{say && f >= at && <Svg style={{opacity: p}}><path d={tail} fill={WHITE} stroke={WHITE} strokeWidth={6 * u} strokeLinejoin="round" style={{filter: `drop-shadow(0 ${5 * u}px ${5 * u}px rgba(0,0,0,.25))`}} /></Svg>}<Scrap b={b} at={at} seed={seed} fill={hot ? mixed(c.alt, 34, WHITE) : WHITE} turn={(R(seed) - 0.5) * (b.w > 900 * u ? 0.9 : 2.2)} torn>{big && <Say text={big} b={part(n, 0, 0, 1, 0.48)} max={120 * u} kind="display" color={i % 5 === 2 ? mixed(col(i), 72, '#000000') : col(i)} />}{text && <Say text={text} b={big ? part(n, 0, 0.5, 1, note ? 0.28 : 0.5) : note ? part(n, 0, 0, 1, 0.62) : n} max={76 * u} align={align} />}{note && <Say text={note} b={part(n, 0, big ? 0.8 : 0.65, 1, big ? 0.2 : 0.35)} max={44 * u} weight={500} color={SOFT} align={align} />}{!say && !pic && <Scrap b={{x: b.x + b.w / 2 - tape / 2, y: b.y - 20 * u, w: tape, h: 38 * u}} at={at + 3} seed={`${seed}t`} fill={faint(col(i), 82)} turn={(i % 2 ? 1 : -1) * 3} />}</Scrap></>;
};
const Tag: Pieces['Tag'] = ({text, b, at = 0, i = 0, max = 54}) => { const {f, u, col, on} = useC(); return f >= at ? <Note text={text} b={b} max={max * u} at={at} fill={i % 5 === 1 ? INK : col(i)} color={i % 5 === 1 ? WHITE : on(i)} /> : null; };
const Frame: Pieces['Frame'] = ({b, kind, at = 0, i = 0}) => {
  const {u, col} = useC();
  if (kind === 'phone') { const s = part(b, 0.05, 0.035, 0.9, 0.93); return <Scrap b={b} at={at} seed="phone" fill={INK} turn={0.8}><div style={{position: 'absolute', left: s.x, top: s.y, width: s.w, height: s.h, background: '#DCE7E6', clipPath: jagged('scr', 0.7, 6)}} /><div style={{position: 'absolute', left: b.x + b.w * 0.36, top: b.y + b.h * 0.014, width: b.w * 0.28, height: 10 * u, background: '#5d564b'}} /></Scrap>; }
  if (kind === 'half') return <Scrap b={b} at={at} seed={`half${i}`} fill={col(i ? 0 : 1)} turn={i ? 0.9 : -0.9} torn />;
  return <><Scrap b={{x: b.x + 12 * u, y: b.y + 14 * u, w: b.w, h: b.h}} at={at} seed={`${kind}u`} fill="#E2D8C2" turn={1.1} /><Scrap b={b} at={at + 2} seed={kind} fill={kind === 'board' ? INK : WHITE} turn={-0.3}>{kind === 'window' && <Svg><rect x={b.x} y={b.y} width={b.w} height={b.h * 0.1} fill="#D8CDB4" />{[0, 1, 2].map((k) => <circle key={k} cx={b.x + (44 + k * 38) * u} cy={b.y + b.h * 0.05} r={11 * u} fill={col(k)} />)}</Svg>}</Scrap></>;
};
const Ink: Pieces['Ink'] = ({text, b, max, at = 0, align, kind, tone = 'text', on}) => { const {f, c} = useC(), dark = on === 'board' || on === 'half'; return f >= at ? <Say text={text} b={b} max={max} align={align} kind={kind} color={tone === 'main' ? (on === 'board' ? c.alt : on === 'half' ? WHITE : c.primary) : tone === 'soft' ? (dark ? '#CFC6B4' : SOFT) : dark ? WHITE : INK} /> : null; };

const line = (a: Pt, b: Pt, bend: number, droop: number) => `M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend} ${(a[1] + b[1]) / 2 + (b[0] - a[0]) * bend + droop} ${b[0]} ${b[1]}`;
/** Wool from pin to pin. Where the order matters, an arrow with a thick marker. */
const Link: Pieces['Link'] = ({a, b, go: g, i = 0, bend = 0.06, arrow}) => {
  const {u, c} = useC(), id = uid(), go = Math.ceil(g * 8) / 8, long = Math.hypot(b[0] - a[0], b[1] - a[1]), d = line(a, b, bend, arrow || Math.abs(b[0] - a[0]) < 40 ? 0 : long * 0.03), m: Pt = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend], an = (Math.atan2(b[1] - m[1], b[0] - m[0]) * 180) / Math.PI, h = clamp(long * 0.42, 26 * u, 56 * u); if (go <= 0) return null;
  if (arrow) return <Svg><path d={d} fill="none" stroke={INK} strokeWidth={13 * u} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} />{go >= 1 && <path d={`M${-h} ${-h * 0.72}L0 0L${-h * 0.94} ${h * 0.76}`} fill="none" stroke={INK} strokeWidth={13 * u} strokeLinecap="round" strokeLinejoin="round" transform={`translate(${b[0]} ${b[1]}) rotate(${an + (R(i) - 0.5) * 8})`} />}</Svg>;
  return <Svg><g fill="none" strokeLinecap="round"><mask id={id} maskUnits="userSpaceOnUse" x={-6000} y={-6000} width={14000} height={14000}><path d={d} stroke="#FFFFFF" strokeWidth={44 * u} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} /></mask><g mask={`url(#${id})`}><path d={d} transform={`translate(${5 * u} ${10 * u})`} stroke="rgba(0,0,0,.26)" strokeWidth={10 * u} /><path d={d} stroke={mixed(c.primary, 70, '#000000')} strokeWidth={10 * u} /><path d={d} stroke={mixed(c.primary, 84, '#FFFFFF')} strokeWidth={6 * u} strokeDasharray={`${7 * u} ${6 * u}`} strokeLinecap="butt" /></g></g><Pin at={a} size={12} from={0} />{go >= 1 && <Pin at={b} size={12} from={0} />}</Svg>;
};
const Dot: Pieces['Dot'] = ({at: [x, y], r, from = 0, i = 0, text, hot}) => { const {f, u, c, col, on} = useC(); if (f < from) return null; if (!text) return <Svg><Pin at={[x, y]} from={from} size={Math.min(r / u, 46)} color={hot ? c.primary : i % 5 === 0 ? c.primary : col(i)} /></Svg>; const b = {x: x - r, y: y - r, w: 2 * r, h: 2 * r}; return <Scrap b={b} at={from} seed={`d${i}`} fill={col(i)} turn={(i % 2 ? -1 : 1) * 5}><Say text={text} b={part(b, 0.12, 0.08, 0.76, 0.84)} max={r * 1.45} kind="display" color={on(i)} /></Scrap>; };
/** A cut shape with a white edge, its shaded side printed in dots. */
const Shape: React.FC<{d: string; color: string; b: Box; edge?: number; shade?: number}> = ({d, color, b, edge = 12, shade = 0.5}) => { const {u} = useC(), id = uid(); return <g><path d={d} fill={WHITE} stroke={WHITE} strokeWidth={edge * u} strokeLinejoin="round" /><path d={d} fill={color} /><defs><Grain id={id} color="rgba(0,0,0,.38)" size={9 * u} /><clipPath id={`${id}c`}><path d={d} /></clipPath></defs><g clipPath={`url(#${id}c)`}><rect x={b.x + b.w * (1 - shade)} y={b.y - 4000} width={b.w} height={9000} fill={`url(#${id})`} /></g></g>; };
const Bar: Pieces['Bar'] = ({b, go, i = 0}) => { const {f, u, col} = useC(), g = Math.ceil(go * 14) / 14, h = b.h * g, q = {x: b.x, y: b.y + b.h - h, w: b.w, h: h + 24 * u}; return go > 0.01 ? <Svg style={{filter: `drop-shadow(${5 * u}px ${6 * u}px ${6 * u}px ${SHADE})`}}><g transform={`rotate(${boil(f, `b${i}`, 0.7)} ${b.x + b.w / 2} ${b.y + b.h})`}><Shape d={rough(q, `bar${i}`, 13 * u)} color={col(i)} b={q} shade={0.42} /></g></Svg> : null; };
const ringOf = (x: number, y: number, r: number, seed: number | string, n = 44): Pt[] => many(n).map((k) => { const a = (k / n) * Math.PI * 2, q = r * (1 + (R(`${seed}r${k}`) - 0.5) * 0.02); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
const Round: Pieces['Round'] = ({at: [x, y], r, from = 0, i = 0, share, clear}) => {
  const {f, u, col} = useC(), p = put(f, from), b = {x: x - r, y: y - r, w: 2 * r, h: 2 * r}, st: React.CSSProperties = {opacity: f >= from ? 1 : 0, transformOrigin: `${x}px ${y}px`, transform: `scale(${mix(1.2, 1, p)}) rotate(${(1 - p) * 14 + boil(f, `o${i}`)}deg)`, filter: `drop-shadow(0 ${7 * u}px ${8 * u}px ${SHADE})`};
  if (clear) return <Layer style={{...st, filter: undefined, mixBlendMode: 'multiply'}}><Svg><path d={path(ringOf(x, y, r, i))} fill={faint(col(i), 74)} /></Svg></Layer>;
  if (share === undefined) return <Layer style={st}><Svg><Shape d={path(ringOf(x, y, r, i))} color={col(i)} b={b} shade={0.4} /></Svg></Layer>;
  const s = Math.ceil(share * 40) / 40, n = Math.max(2, Math.round(s * 60)), wedge: Pt[] = [[x, y], ...many(n + 1).map((k): Pt => { const a = -Math.PI / 2 + (k / n) * s * Math.PI * 2, q = r * 1.03 * (1 + (R(`w${k}`) - 0.5) * 0.012); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; })];
  return <Layer style={st}><Svg><Shape d={path(ringOf(x, y, r, 'all'))} color="#DCCFB2" b={b} shade={0} /></Svg>{s > 0 && <Svg style={{filter: `drop-shadow(${4 * u}px ${6 * u}px ${5 * u}px ${SHADE})`}}><Shape d={path(wedge)} color={col(i)} b={b} shade={0.36} /><Pin at={[x, y]} size={20} color={INK} /></Svg>}</Layer>;
};
const around = (pts: Pt[]): Box => { const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x = Math.min(...xs), y = Math.min(...ys); return {x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y}; };
const Block: Pieces['Block'] = ({pts, at = 0, i = 0, dim}) => { const {f, u, col} = useC(), p = put(f, at), b = around(pts); return f >= at ? <Svg style={{transformOrigin: `${b.x + b.w / 2}px ${b.y + b.h / 2}px`, transform: `translateY(${(1 - p) * -50 * u}px) rotate(${(1 - p) * 6 + boil(f, `k${i}`, 0.3)}deg)`, filter: `drop-shadow(0 ${5 * u}px ${5 * u}px rgba(0,0,0,.3))`}}><Shape d={path(pts)} color={dim ? '#DCCFB2' : col(i)} b={b} edge={8} shade={dim ? 0 : 0.36} /></Svg> : null; };

/** A jointed puppet: printed head, coloured paper clothes, brass pins at the shoulders. It changes its pose in steps. */
const Person: Pieces['Person'] = ({b, at = 0, i = 0, mood = 'glad', left}) => {
  const {f, u, col} = useC(), p = put(f, at, 10), s = Math.min(b.w / 104, b.h / 150), t = beat(f), w = Math.sin(t / 8 + i), id = uid(), skin = ['#E3B48C', '#8E5B3C', '#C98E66'][i % 3], hair = ['#2B211B', '#17130E', '#7A3B1E'][i % 3], shirt = col(i), open = mood === 'talking' && Math.floor(f / 4) % 2 === 0;
  // Upper and lower arm, in degrees from straight down; minus is outwards on the left of the picture.
  const [la, lb, ra, rb] = {glad: [28, 14, -142 + w * 8, -18], worried: [152, -34, -152, 34], thinking: [18, -70, -38, 146], talking: [24, -44 + w * 8, -58 + w * 12, -62]}[mood];
  const arm = (x: number, a: number, e: number) => <g transform={`translate(${x} -88) rotate(${a})`}><g transform={`translate(0 25) rotate(${e})`}><path d="M-5 -3L5 -3L4 22L-4 22Z" fill={mixed(shirt, 88, '#000000')} stroke={WHITE} strokeWidth={2.4} /><circle cy={26} r={6} fill={skin} stroke={WHITE} strokeWidth={2} /></g><path d="M-6.5 -5L6.5 -5L5.6 28L-5.6 28Z" fill={shirt} stroke={WHITE} strokeWidth={2.4} /><circle r={2.3} fill="#C79A3B" stroke="#6E5118" strokeWidth={0.7} /><circle cy={25} r={1.9} fill="#C79A3B" stroke="#6E5118" strokeWidth={0.6} /></g>;
  return (
    <Svg style={{filter: `drop-shadow(0 ${9 * u}px ${9 * u}px ${SHADE})`, opacity: f >= at ? 1 : 0}}>
      <defs><Grain id={id} color="rgba(0,0,0,.42)" size={3.4} /></defs>
      <g transform={`translate(${b.x + b.w / 2} ${b.y + b.h + (1 - p) * 220 * u}) scale(${(left ? -1 : 1) * s} ${s}) rotate(${boil(f, `p${i}`, 1.1)})`} strokeLinejoin="round">
        <path d="M-17 -44L17 -44L19 -3L4 -3L0 -32L-4 -3L-19 -3Z" fill="#33424F" stroke={WHITE} strokeWidth={2.6} /><path d="M-22 -4H-3V2H-25ZM3 -4H22L25 2H3Z" fill={INK} stroke={WHITE} strokeWidth={2} />
        {arm(-19, la, lb)}
        <path d="M-21 -93L-8 -97L8 -97L21 -93L18 -40L-18 -40Z" fill={shirt} stroke={WHITE} strokeWidth={2.8} /><path d="M3 -97L8 -97L21 -93L18 -40L6 -40Z" fill={`url(#${id})`} /><path d="M-7 -97L0 -86L7 -97Z" fill={skin} />
        <g transform={`translate(0 -98) rotate(${(mood === 'thinking' ? 7 : mood === 'worried' ? -4 : 0) + w * 2})`}>
          <path d="M-5 -6H5V4H-5Z" fill={skin} /><path d="M-17 -36Q-18 -8 -7 -4Q0 -1 7 -4Q18 -8 17 -36Q12 -48 0 -48Q-12 -48 -17 -36Z" fill={skin} stroke={WHITE} strokeWidth={2.8} /><path d="M3 -47Q16 -46 17 -36Q18 -8 7 -4Q4 -3 3 -3Q14 -20 3 -47Z" fill={`url(#${id})`} />
          <path d={i % 2 ? 'M-19 -22Q-24 -54 0 -54Q24 -54 19 -22L14 -22Q16 -36 8 -41Q-4 -36 -13 -38Q-15 -30 -14 -22Z' : 'M-18 -32Q-20 -54 2 -54Q21 -53 18 -32Q14 -42 5 -43Q-8 -40 -18 -32Z'} fill={hair} stroke={WHITE} strokeWidth={1.6} />
          {[-7, 7].map((x, n) => <g key={x}><path d={mood === 'worried' ? `M${x - 4} ${n ? -32.5 : -30}L${x + 4} ${n ? -30 : -32.5}` : mood === 'thinking' ? `M${x - 4} ${n ? -33.5 : -31}H${x + 4}` : `M${x - 4} -31Q${x} -33.5 ${x + 4} -31`} stroke={hair} strokeWidth={2} fill="none" /><ellipse cx={x} cy={-25} rx={1.9} ry={f % 84 < 4 ? 0.4 : 2.4} fill={INK} /></g>)}<path d="M0 -25L-2.4 -17.5H1" stroke={mixed(skin, 60, '#000000')} strokeWidth={1.4} fill="none" />
          {open ? <path d="M-5 -13H5Q4 -7 0 -7Q-4 -7 -5 -13Z" fill="#6B1F1A" /> : <path d={mood === 'glad' ? 'M-7 -13Q0 -5 7 -13Z' : mood === 'worried' ? 'M-5 -9Q0 -14 5 -9' : 'M-4 -11H5'} fill={mood === 'glad' ? WHITE : 'none'} stroke="#6B1F1A" strokeWidth={1.8} />}
        </g>
        {arm(19, ra, rb)}
        {mood === 'thinking' && f > at + 10 && <g transform={`translate(34 -154) rotate(${8 + boil(f, 'q', 5)})`}><path d="M-11 -12L11 -14L12 12L-12 13Z" fill="#F2A71B" stroke={WHITE} strokeWidth={2} /><text x={0} y={7} textAnchor="middle" fontSize={21} fontWeight={900} fontFamily="Georgia, serif" fill={INK}>?</text></g>}
        {mood === 'worried' && f > at + 8 && [-1, 1].map((k) => <path key={k} d={`M${k * 27} -150L${k * 35} -161M${k * 32} -141L${k * 44} -146`} stroke={INK} strokeWidth={3.4} strokeLinecap="round" opacity={Math.floor(f / 6) % 2 ? 1 : 0.55} />)}
      </g>
    </Svg>
  );
};
const useTone = () => { const {c} = useC(); return (p: Part) => ({main: c.primary, second: c.info, third: c.alt, light: '#F3EAD6', dark: '#2C251D', metal: '#B7B5AC', wood: '#8A5634', leaf: '#4D8A57'})[p.tone]; };
const Thing: Pieces['Thing'] = ({what, b, at = 0, i = 0, apart = 0, dim, turn = 1}) => {
  const {f, u} = useC(), tone = useTone(), p = put(f, at), list = shapes(what), s = Math.min(b.w, b.h) / 100, id = uid(), off = moved(list, (Math.ceil(apart * 10) / 10) * 13), edge = clamp(14 / (s / u), 1.6, 5);
  return f >= at ? <Svg style={{opacity: dim ? 0.3 : 1, filter: dim ? 'grayscale(1)' : `drop-shadow(0 ${7 * u}px ${8 * u}px ${SHADE})`}}><defs><Grain id={id} color="rgba(0,0,0,.4)" size={clamp(8 / (s / u), 1.3, 3)} /></defs><g transform={`translate(${b.x + b.w / 2} ${b.y + b.h / 2 + (1 - p) * 90 * u}) rotate(${(turn ? (R(`th${what}${i}`) - 0.5) * 7 : 0) + (1 - p) * 14 + boil(f, `th${i}`, 0.9)}) scale(${s * mix(1.15, 1, p)}) translate(-50 -50)`}><g>{list.map((q, k) => <path key={k} d={path(q.pts)} transform={`translate(0 ${off(q)})`} fill={WHITE} stroke={WHITE} strokeWidth={edge * 2} strokeLinejoin="round" />)}</g>{list.map((q, k) => { const x = around(q.pts); return <g key={k} transform={`translate(0 ${off(q)})`}><path d={path(q.pts)} fill={tone(q)} /><clipPath id={`${id}${k}`}><path d={path(q.pts)} /></clipPath>{x.w > 9 && <g clipPath={`url(#${id}${k})`}><rect x={x.x + x.w * 0.6} y={x.y} width={x.w} height={x.h} fill={`url(#${id})`} /></g>}</g>; })}</g></Svg> : null;
};
const Pic: Pieces['Pic'] = ({p, b, at = 0, i = 0}) => {
  const {f, u, col} = useC(), id = uid(), d = Math.min(b.w, b.h) * 0.8;
  if (p.src) return f >= at ? <Cut p={p} b={b} at={at} seed={`pic${i}`} turn={(i % 2 ? 1 : -1) * 1.6} /> : null;
  return <Scrap b={b} at={at} seed={`pic${i}${p.thing}`} fill="#E9DFC8" turn={(i % 2 ? 1 : -1) * 1.5} torn over={<svg width="100%" height="100%"><defs><Grain id={id} color="rgba(40,30,15,.22)" size={10 * u} /></defs><rect width="100%" height="100%" fill={`url(#${id})`} /></svg>}><Svg><path d={path(ringOf(b.x + b.w / 2, b.y + b.h / 2, d / 2, i))} fill={col(i + 2)} /></Svg>{p.thing ? <Thing what={p.thing} b={part(b, 0.16, 0.13, 0.68, 0.74)} at={at + 4} i={i} /> : <Say text={p.search ?? ''} b={part(b, 0.1, 0.3, 0.8, 0.4)} max={54 * u} />}</Scrap>;
};
/** Layers of paper land standing up a little from a blue sheet with folds. */
const Earth: Pieces['Earth'] = ({k, dx, dy, at = 0}) => { const {f, W, H, u, c} = useC(), id = uid(), up = put(f, at, 12); return <><Layer style={{background: mixed(c.info, 64, '#EADFC4')}} /><Svg><defs><Grain id={id} color={mixed(INK, 18, '#EADFC4')} size={(9 * u) / k} /></defs><g stroke={faint(WHITE, 40)} strokeWidth={2.5 * u}>{many(14).map((i) => <path key={i} d={`M${(W * i) / 13} 0V${H}`} />)}{many(10).map((i) => <path key={i} d={`M0 ${(H * i) / 9}H${W}`} />)}</g>{[2, 1, 0].map((e) => <g key={e} transform={`translate(${dx} ${dy + e * 7 * u * up}) scale(${k})`} style={e === 2 ? {filter: `drop-shadow(0 ${10 * u}px ${8 * u}px rgba(0,0,0,.35))`} : undefined}>{[-2000, 0, 2000].map((x) => <g key={x} transform={`translate(${x})`}><path d={LAND} fillRule="evenodd" fill={e ? mixed('#B9A77F', 100 - e * 8, '#000000') : '#F0E6CC'} stroke={e ? undefined : WHITE} strokeWidth={e ? undefined : (3 * u) / k} />{!e && <path d={LAND} fillRule="evenodd" fill={`url(#${id})`} />}</g>)}</g>)}{many(W > H ? 3 : 2).map((i) => <rect key={i} x={(W * (i + 1)) / (W > H ? 4 : 3) - 16 * u} width={32 * u} height={H} fill={`rgba(0,0,0,${i % 2 ? 0.05 : 0.07})`} />)}</Svg></>; };
const Ring: Pieces['Ring'] = ({b, at}) => <Svg><Marker b={b} at={at} /></Svg>;
void ease; void drawn;

export const paper: Pieces = {World, Head, Words, Big, Card, Tag, Frame, Ink, Link, Dot, Bar, Round, Block, Person, Thing, Pic, Earth, Ring};
