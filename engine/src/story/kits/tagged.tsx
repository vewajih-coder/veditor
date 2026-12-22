// What Explainer 1, Script scenes 1 and Hook 1 share: a still dark ground, a rounded tag for the exact spoken words, one
// framed picture, and simple line drawings that pick themselves from the words of the line. Movement is calm: a short fade
// up of a few pixels, drawings that trace themselves, no bounce, no shake. Each style uses these pieces its own way.
import React from 'react';
import {easeInOut, enter} from '../../lib/anim';
import {face, type Box} from '../kit';
import {Media} from '../Pictures';
import type {Slot} from '../slots';
import {mixed} from '../style/material';
import {noStop} from '../values';
import {isUrdu} from '../words';
import {Layer, Svg, Txt, clamp, mix, useFrame} from './base';

/** Fade in and rise a few pixels, about a fifth of a second, smooth at both ends. */
export const rise = (f: number, at: number, long = 6) => enter(f, at, long, easeInOut);
export const Rise: React.FC<{at?: number; long?: number; children: React.ReactNode}> = ({at = 0, long = 6, children}) => {
  const {f, u} = useFrame(), p = rise(f, at, long);
  return <Layer style={{opacity: p, transform: `translateY(${(1 - p) * 9 * u}px)`}}>{children}</Layer>;
};

/** The ground: two soft lights over a deep gradient. It never moves. */
export const Ground: React.FC = () => {
  const {c} = useFrame(), bg = c.background, lit = mixed(c.info, 34, bg), deep = mixed(c.alt, 30, bg);
  return <Layer style={{background: `radial-gradient(60% 55% at 30% 25%, ${lit}, transparent 70%), radial-gradient(55% 50% at 75% 80%, ${deep}, transparent 70%), linear-gradient(160deg, ${mixed(c.info, 12, bg)}, ${bg} 60%, ${mixed('#000000', 30, bg)})`}} />;
};

/** The exact words, on a rounded tag in the main colour. Centred on `x`, its top at `y`; `big` for a chapter. */
export const Tag: React.FC<{text: string; x: number; y: number; at?: number; size?: number; max?: number; left?: boolean}> = ({text, x, y, at = 0, size = 3.35, max, left}) => {
  const {f, W, c, t, u} = useFrame(), p = rise(f, at), s = (W * size) / 100, words = noStop(text), urdu = isUrdu(words), most = max ?? W * 0.72;
  return (
    <div style={{position: 'absolute', left: left ? x : x - most / 2, top: y, width: most, display: 'flex', justifyContent: left ? 'flex-start' : 'center', opacity: p, transform: `translateY(${(1 - p) * 9 * u}px)`}}>
      <span style={{...face(t, words, 'title'), fontSize: s, lineHeight: urdu ? 1.8 : 1.15, color: '#FFFFFF', background: `linear-gradient(135deg, ${c.primary}, ${mixed('#000000', 22, c.primary)})`, borderRadius: '0.43em', padding: urdu ? '0.1em 0.65em' : '0.28em 0.65em', boxShadow: `0 ${0.18 * s}px ${0.5 * s}px ${mixed('#000000', 60, c.background)}`, maxWidth: '100%', textAlign: 'center', whiteSpace: 'normal'}}>{words}</span>
    </div>
  );
};

/** One picture, framed with a thin line in the main colour and a dark shadow. Says what belongs here while none is linked. */
export const Frame: React.FC<{p?: Slot; b: Box; at?: number; push?: number; dur?: number}> = ({p, b, at = 0, push = 0, dur = 90}) => {
  const {f, W, c, t, u} = useFrame(), q = rise(f, at, 8), k = p?.size ? p.size[0] / p.size[1] : 16 / 10, w = Math.min(b.w, b.h * k), h = w / k, x = b.x + (b.w - w) / 2, y = b.y + (b.h - h) / 2;
  return (
    <div style={{position: 'absolute', left: x, top: y, width: w, height: h, opacity: q, transform: `translateY(${(1 - q) * 9 * u}px)`, boxSizing: 'border-box', border: `${Math.max(2, W * 0.0026)}px solid ${c.primary}`, borderRadius: 10 * u, overflow: 'hidden', boxShadow: `0 ${18 * u}px ${44 * u}px ${mixed('#000000', 70, c.background)}`, background: mixed(c.info, 18, c.background)}}>
      {p?.src ? <Media src={p.src} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1 + push * clamp(f / Math.max(1, dur))})`}} />
        : <div style={{height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 30 * u, boxSizing: 'border-box', ...face(t, p?.search ?? '', 'body', 700), fontSize: 40 * u, color: mixed(c.text, 70, c.background)}}>{p?.search ?? p?.url ?? ''}</div>}
    </div>
  );
};

// ---------- Line drawings, 100 by 100. `d` is the outline; `fill` is the one part in the main colour.
type Drawing = {d: string; fill?: string};
const DRAWINGS: Record<string, Drawing> = {
  ship: {d: 'M8 62h84l-12 18H22ZM26 62V46h48v16M50 46V30M38 36h24', fill: 'M30 50h12v8H30ZM46 50h12v8H46ZM62 50h8v8h-8Z'},
  drop: {d: 'M50 8C50 8 22 44 22 62a28 28 0 0 0 56 0C78 44 50 8 50 8Z', fill: 'M34 66a16 16 0 0 0 16 14'},
  coin: {d: 'M50 14a36 36 0 1 0 0.1 0ZM50 26a24 24 0 1 0 0.1 0Z', fill: 'M44 40h12v20H44Z'},
  money: {d: 'M10 30h80v44H10ZM10 42h80M10 62h80', fill: 'M50 44a8 8 0 1 0 0.1 0Z'},
  eye: {d: 'M8 50C24 24 76 24 92 50C76 76 24 76 8 50Z', fill: 'M50 36a14 14 0 1 0 0.1 0Z'},
  calendar: {d: 'M14 22h72v66H14ZM14 38h72M32 12v18M68 12v18', fill: 'M30 52l8 8 16-16'},
  clock: {d: 'M50 10a40 40 0 1 0 0.1 0ZM50 26v26l16 10', fill: 'M47 49h6v6h-6Z'},
  person: {d: 'M50 12a14 14 0 1 0 0.1 0ZM22 90c0-22 12-36 28-36s28 14 28 36', fill: 'M40 64h20v10H40Z'},
  people: {d: 'M34 20a11 11 0 1 0 0.1 0ZM66 20a11 11 0 1 0 0.1 0ZM12 84c0-18 10-30 22-30s22 12 22 30M44 84c0-18 10-30 22-30s22 12 22 30', fill: 'M60 62h12v8H60Z'},
  factory: {d: 'M8 88V48l20 12V48l20 12V48l20 12V20h14v68ZM74 20v-8h10v8', fill: 'M18 70h10v10H18ZM40 70h10v10H40Z'},
  phone: {d: 'M30 8h40v84H30ZM30 20h40M30 78h40', fill: 'M36 28h28v40H36Z'},
  play: {d: 'M14 20h72v60H14Z', fill: 'M42 36l20 14-20 14Z'},
  camera: {d: 'M10 30h56v44H10ZM66 44l24-12v40L66 60', fill: 'M30 44a8 8 0 1 0 0.1 0Z'},
  chart: {d: 'M12 88h80M20 88V60M40 88V46M60 88V34M80 88V16', fill: 'M14 54l22-14 20 8 26-26'},
  down: {d: 'M12 88h80M20 88V24M40 88V40M60 88V54M80 88V70', fill: 'M14 22l22 16 20 12 26 22'},
  bulb: {d: 'M50 10a28 28 0 0 0-16 50v12h32V60a28 28 0 0 0-16-50ZM38 82h24M42 92h16', fill: 'M44 48l6-10 6 10-6 10Z'},
  house: {d: 'M12 46L50 14l38 32M22 38v50h56V38', fill: 'M42 62h16v26H42Z'},
  shop: {d: 'M10 40l8-24h64l8 24ZM16 40v48h68V40', fill: 'M40 60h20v28H40Z'},
  rocket: {d: 'M50 8c16 14 20 34 14 58H36C30 42 34 22 50 8ZM36 66l-12 18 16-6M64 66l12 18-16-6', fill: 'M50 30a7 7 0 1 0 0.1 0Z'},
  trophy: {d: 'M30 12h40v24a20 20 0 0 1-40 0ZM30 18H16c0 14 6 20 14 22M70 18h14c0 14-6 20-14 22M50 56v18M34 88h32l-4-14H38Z', fill: 'M44 22h12v14H44Z'},
  target: {d: 'M50 12a38 38 0 1 0 0.1 0ZM50 28a22 22 0 1 0 0.1 0Z', fill: 'M50 42a8 8 0 1 0 0.1 0Z'},
  gear: {d: 'M44 8h12l2 12 10 4 10-7 8 8-7 10 4 10 12 2v12l-12 2-4 10 7 10-8 8-10-7-10 4-2 12H44l-2-12-10-4-10 7-8-8 7-10-4-10-12-2V44l12-2 4-10-7-10 8-8 10 7 10-4Z', fill: 'M50 38a12 12 0 1 0 0.1 0Z'},
  globe: {d: 'M50 10a40 40 0 1 0 0.1 0ZM10 50h80M50 10c-16 20-16 60 0 80M50 10c16 20 16 60 0 80', fill: 'M30 30h14v10H30Z'},
  book: {d: 'M50 22C38 14 22 14 10 18v64c12-4 28-4 40 4 12-8 28-8 40-4V18c-12-4-28-4-40 4ZM50 22v64', fill: 'M18 30h22v6H18Z'},
  megaphone: {d: 'M14 40h16l40-20v60L30 60H14ZM30 60l6 24h10l-4-22', fill: 'M78 40h12M78 50h14M78 60h12'},
  heart: {d: 'M50 84L16 50a20 20 0 0 1 34-26 20 20 0 0 1 34 26Z', fill: 'M36 40a8 8 0 0 1 10 0'},
  check: {d: 'M10 10h80v80H10Z', fill: 'M26 52l16 16 32-34'},
  cross: {d: 'M10 10h80v80H10Z', fill: 'M30 30l40 40M70 30L30 70'},
  road: {d: 'M38 90l8-80h8l8 80ZM50 22v10M50 44v10M50 66v10', fill: 'M70 18l14 0 0 14'},
  pump: {d: 'M10 88h80M24 88l12-44h8l12 44M14 34l60-20 4 10-60 20ZM70 14v40', fill: 'M66 54h10v20H66Z'},
  shovel: {d: 'M60 10l10 10-26 26M44 46l-24 24 10 10 24-24ZM56 6l18 18', fill: 'M22 70l8 8'},
  idea: {d: 'M50 10a28 28 0 0 0-16 50v12h32V60a28 28 0 0 0-16-50Z', fill: 'M50 0v6M20 18l6 6M80 18l-6 6'},
};
const WORDS: [RegExp, string][] = [
  [/\b(ships?|boats?|vessels?|cargo|tankers?|canal|ports?|freight)\b/i, 'ship'], [/\b(africa|europe|asia|america|continent|cape|ocean)\b/i, 'globe'],
  [/\boil|petrol|fuel|drop|water/i, 'drop'], [/coin|cent|price|cost|cheap|pay|paid|dollar|rupee|\$|profit/i, 'coin'], [/money|cash|income|salary|revenue|budget/i, 'money'],
  [/attention|look|see|watch|view|eye|notice/i, 'eye'], [/day|week|month|year|calendar|daily|schedule/i, 'calendar'], [/time|hour|minute|second|clock|late|wait/i, 'clock'],
  [/team|people|customers|audience|crowd|friends|everyone/i, 'people'], [/\b(he|she|man|woman|person|owner|boss|founder|i am|i'm|me)\b/i, 'person'],
  [/factory|industry|make|produce|build|built/i, 'factory'], [/phone|app|scroll|social|tiktok|instagram|feed/i, 'phone'], [/video|youtube|content|post|reel|short/i, 'play'],
  [/camera|film|record|shoot/i, 'camera'], [/grow|rise|more|up\b|increase|better|double/i, 'chart'], [/fall|less|drop|down|lose|decline|worse/i, 'down'],
  [/idea|think|learn|know|understand|why/i, 'bulb'], [/home|house|live|family/i, 'house'], [/shop|store|business|sell|brand|company/i, 'shop'],
  [/launch|start|fast|quick|rocket/i, 'rocket'], [/win|best|top|goal|success|champion/i, 'trophy'], [/aim|target|focus|exact/i, 'target'],
  [/system|process|work|machine|engine|how it works/i, 'gear'], [/world|country|global|everywhere|earth/i, 'globe'], [/book|read|story|study|lesson/i, 'book'],
  [/say|tell|announce|loud|marketing|advert|ad\b/i, 'megaphone'], [/love|like|care|heart|fan/i, 'heart'], [/yes|right|true|done|works/i, 'check'],
  [/no\b|not|wrong|never|stop|don't|isn't/i, 'cross'], [/road|path|way|journey|next/i, 'road'], [/drill|pump|well/i, 'pump'], [/dig|shovel|hard work/i, 'shovel'],
];
/** The drawing that says the line best, by its words. Two lines never get the same one in a row when there is a choice. */
export const drawingsFor = (text: string, n = 1): string[] => {
  const got = WORDS.filter(([r]) => r.test(` ${text} `)).map(([, d]) => d);
  const all = [...new Set(got)], rest = ['bulb', 'target', 'road', 'gear', 'chart'];
  while (all.length < n) all.push(rest.find((r) => !all.includes(r)) ?? 'bulb');
  return all.slice(0, n);
};
export const known = (name?: string) => !!name && name in DRAWINGS;
/** Only a drawing that the words ask for: none rather than a stand-in. */
export const drawingSaid = (text: string): string | undefined => WORDS.find(([r]) => r.test(` ${text} `))?.[1];

/** A line drawing that traces itself in, then its one coloured part fills. */
export const Drawn: React.FC<{name: string; b: Box; at?: number; long?: number; light?: boolean}> = ({name, b, at = 0, long = 16, light}) => {
  const {f, c, u} = useFrame(), d = DRAWINGS[name] ?? DRAWINGS.bulb, s = Math.min(b.w, b.h) / 100, go = clamp((f - at) / long), filled = clamp((f - at - long * 0.6) / 8), ink = light ? c.text : mixed(c.info, 80, c.text);
  return (
    <Svg>
      <g transform={`translate(${b.x + (b.w - 100 * s) / 2} ${b.y + (b.h - 100 * s) / 2}) scale(${s})`} style={{opacity: f >= at ? 1 : 0}}>
        <path d={d.d} fill={mixed(c.info, 14, c.background)} fillOpacity={filled} stroke={ink} strokeWidth={Math.max(2.4, 5 * u / s)} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - easeInOut(go)} />
        {d.fill && <path d={d.fill} fill={/Z/.test(d.fill) ? c.primary : 'none'} stroke={c.primary} strokeWidth={Math.max(2.4, 5 * u / s)} strokeLinecap="round" strokeLinejoin="round" opacity={filled} />}
      </g>
    </Svg>
  );
};

/** Stacked lines in the heaviest font, one emphasised on a soft tag behind it. */
export const Stack: React.FC<{text: string; accent?: string | string[]; b: Box; at?: number; max: number}> = ({text, accent, b, at = 0, max}) => {
  const {c} = useFrame();
  return <Rise at={at}><Txt text={noStop(text)} accent={accent} accentColor={c.primary} box={b} max={max} kind="title" color="#FFFFFF" at={at} gap={2} style={{lineHeight: 1.02}} /></Rise>;
};

/** A slow push in that never stops, so no frame stands still. `from` the scale it starts at. */
export const usePush = (dur: number, much = 0.06) => { const {f} = useFrame(); return mix(1, 1 + much, clamp(f / Math.max(1, dur))); };
