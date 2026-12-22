// The cast of a story: each character is designed once for the video (studio/cast.py) and drawn the same way in every scene.
// They stand, walk, point, sit, react and talk, and the mouth follows the voice: Rhubarb mouth shapes A to H and X, from the
// recording when Rhubarb is on this PC, otherwise from the word times. A new animation draws them with <Person who="..." />.
import React, {createContext, useContext, useId} from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {useTheme} from '../lib/context';
import type {Theme} from '../theme';

export type Shape = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'X';
export type Design = {name: string; skin: string; hair: string; hairStyle: 'short' | 'long' | 'bun' | 'bald' | 'curly'; top: string; bottom: string; height: number; build: number; glasses?: boolean; beard?: boolean; hat?: 'crown' | 'cap' | 'chef' | null; kid?: boolean; group?: boolean};
export type Cue = {t: number; shape: Shape};
export type Pose = 'stand' | 'walk' | 'point' | 'sit' | 'react' | 'talk' | 'bow' | 'cheer';

type Cast = {designs: Design[]; mouths: Record<string, Cue[]>; from: number};
const CastCtx = createContext<Cast>({designs: [], mouths: {}, from: 0});
export const CastProvider: React.FC<{designs?: Design[]; mouths?: Record<string, Cue[]>; children: React.ReactNode}> = ({designs = [], mouths = {}, children}) => {
  const up = useContext(CastCtx);
  return <CastCtx.Provider value={{...up, designs, mouths}}>{children}</CastCtx.Provider>;
};
/** Where the scene starts in the video, so a mouth is read at the right time inside a scene. */
export const SceneStart: React.FC<{from: number; children: React.ReactNode}> = ({from, children}) => {
  const up = useContext(CastCtx);
  return <CastCtx.Provider value={{...up, from}}>{children}</CastCtx.Provider>;
};

/** The mouth shape at a time: the last cue at or before it. */
export const shapeAt = (cues: Cue[] | undefined, t: number): Shape => {
  if (!cues?.length) return 'X';
  let lo = 0, hi = cues.length - 1, got: Shape = 'X';
  while (lo <= hi) { const m = (lo + hi) >> 1; if (cues[m].t <= t) { got = cues[m].shape; lo = m + 1; } else hi = m - 1; }
  return got;
};
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Mouth openings for each Rhubarb shape: width, height, teeth, round. */
const MOUTH: Record<Shape, [number, number, boolean, boolean]> = {A: [10, 1.5, false, false], B: [13, 4, true, false], C: [14, 8, true, false], D: [16, 13, false, false], E: [11, 10, false, true], F: [8, 7, false, true], G: [13, 4, true, false], H: [14, 9, false, false], X: [11, 1.5, false, false]};

/** One character, standing on (x, y) with its feet; `height` in pixels. `talking` forces the mouth to move without a voice.
 * `n` picks one member of a group (a crowd): each number is a different person. */
export const Person: React.FC<{who: string; x: number; y: number; height: number; pose?: Pose; facing?: 'left' | 'right'; talking?: boolean; at?: number; n?: number}> = ({who, x, y, height, pose = 'stand', facing = 'right', talking, at = 0, n}) => {
  const frame = useCurrentFrame(), {fps} = useVideoConfig(), {designs, mouths, from} = useContext(CastCtx);
  const base = designs.find((c) => same(c.name, who)) ?? fallback(who);
  // A group member drawn without a number still differs from its neighbours: each drawing of it on the page picks one, the same in every frame.
  const id = useId();
  const nth = n ?? (base.group ? [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, 7) : 0);
  const theme = useTheme();
  const way = theme?.people ?? 'flat';
  const d = inStyle(base.group || n !== undefined ? member(base, nth, designs) : base, theme, way, Math.max(0, designs.findIndex((c) => same(c.name, who))));
  const f = frame - at + (nth % 9) * 7, t = (from + frame) / fps;
  let shape = shapeAt(Object.entries(mouths).find(([k]) => same(k, who))?.[1], t);
  if (talking && shape === 'X') shape = (['B', 'C', 'D', 'C', 'E', 'B'] as Shape[])[Math.floor(f / 3) % 6];
  const k = height / (d.kid ? 150 : 200) * (d.height || 1), w = d.build || 1;
  const step = pose === 'walk' ? Math.sin(f / 4) : 0, breathe = Math.sin(f / 18) * 1.2, bob = pose === 'walk' ? Math.abs(step) * -4 : pose === 'cheer' ? -Math.abs(Math.sin(f / 5)) * 6 : 0;
  const lean = pose === 'bow' ? interpolate(f, [0, 10], [0, 28], {extrapolateRight: 'clamp'}) : pose === 'react' ? interpolate(f, [0, 6, 14], [0, -8, -4], {extrapolateRight: 'clamp'}) : 0;
  const seat = pose === 'sit' ? 36 : 0;
  const arm = (side: 1 | -1) => pose === 'point' && side === 1 ? -80 : pose === 'cheer' ? -150 : pose === 'react' ? -40 * side : pose === 'talk' ? (side === 1 ? -20 + Math.sin(f / 6) * 12 : 8) : pose === 'walk' ? step * 22 * side : 6 * side;
  const leg = (side: 1 | -1) => pose === 'walk' ? step * 24 * side : pose === 'sit' ? -80 : 0;
  const [mw, mh, teeth, round] = MOUTH[shape];
  const ink = way === 'colour' ? '#1B1F3B' : d.ink ?? '#1B1F3B', line = way === 'line' ? 2.6 : 4;
  return (
    <svg style={{position: 'absolute', left: x - 70 * k * w, top: y - 210 * k, width: 140 * k * w, height: 220 * k, overflow: 'visible'}} viewBox={`${-70 * w} -210 ${140 * w} 220`}>
      <g transform={`scale(${facing === 'left' ? -1 : 1} 1) translate(0 ${bob + seat})`}>
        {pose === 'sit' && <rect x={-46} y={-72} width={92} height={10} rx={4} fill="#8A6A4A" stroke={ink} strokeWidth={line} transform={`translate(0 ${-seat + 36})`} />}
        {([-1, 1] as const).map((s) => <g key={s} transform={`translate(${s * 12 * w} -64) rotate(${leg(s)})`}><rect x={-8} y={0} width={16} height={pose === 'sit' ? 44 : 62} rx={7} fill={d.bottom} stroke={ink} strokeWidth={line} /><ellipse cx={4} cy={pose === 'sit' ? 46 : 64} rx={13} ry={6} fill={ink} /></g>)}
        <g transform={`rotate(${lean} 0 -64)`}>
          {([-1, 1] as const).map((s) => <g key={s} transform={`translate(${s * 30 * w} -132) rotate(${-arm(s) * s})`}><rect x={-7} y={0} width={14} height={54} rx={7} fill={d.top} stroke={ink} strokeWidth={line} /><circle cx={0} cy={58} r={8} fill={d.skin} stroke={ink} strokeWidth={line} /></g>)}
          <path d={`M${-34 * w} -64 Q${-36 * w} -140 0 -142 Q${36 * w} -140 ${34 * w} -64 Z`} fill={d.top} stroke={ink} strokeWidth={line} transform={`scale(1 ${1 + breathe * 0.004})`} />
          <g transform="translate(0 -176)">
            {d.hairStyle === 'long' && <path d="M-34 -10 Q-40 40 -26 46 L26 46 Q40 40 34 -10 Z" fill={d.hair} stroke={ink} strokeWidth={line} />}
            <circle r={34} fill={d.skin} stroke={ink} strokeWidth={line} />
            {d.hairStyle !== 'bald' && <path d={d.hairStyle === 'curly' ? 'M-34 -4 q-6 -30 16 -34 q8 -14 22 -4 q18 -8 24 12 q12 8 6 26 q-10 -20 -34 -18 q-20 -2 -34 18 Z' : 'M-34 -2 Q-34 -38 0 -38 Q34 -38 34 -2 Q20 -20 0 -20 Q-20 -20 -34 -2 Z'} fill={d.hair} stroke={ink} strokeWidth={line} />}
            {d.hairStyle === 'bun' && <circle cy={-40} r={12} fill={d.hair} stroke={ink} strokeWidth={line} />}
            {([-1, 1] as const).map((s) => <ellipse key={s} cx={s * 12} cy={-2} rx={4} ry={pose === 'react' ? 7 : 5} fill={ink} />)}
            {d.glasses && <g fill="none" stroke={ink} strokeWidth={3}><circle cx={-12} cy={-2} r={9} /><circle cx={12} cy={-2} r={9} /><path d="M-3 -2h6" /></g>}
            {d.beard && <path d="M-28 6 Q-26 34 0 36 Q26 34 28 6 Q14 20 0 20 Q-14 20 -28 6 Z" fill={d.hair} stroke={ink} strokeWidth={line} />}
            <g transform="translate(0 16)">{round ? <ellipse rx={mw / 2} ry={mh / 2} fill={ink} /> : <rect x={-mw / 2} y={-mh / 2} width={mw} height={mh} rx={Math.min(mh, mw) / 2} fill={ink} />}{teeth && mh > 3 && <rect x={-mw / 2 + 2} y={-mh / 2 + 0.5} width={mw - 4} height={Math.min(3, mh / 2)} fill="#FFFFFF" />}</g>
            {d.hat === 'crown' && <path d="M-24 -30 L-24 -52 L-12 -40 L0 -56 L12 -40 L24 -52 L24 -30 Z" fill="#F7B32B" stroke={ink} strokeWidth={line} />}
            {d.hat === 'cap' && <path d="M-34 -14 Q-32 -44 0 -44 Q32 -44 34 -14 Z M30 -16 h26 v6 h-26 Z" fill={d.top} stroke={ink} strokeWidth={line} />}
            {d.hat === 'chef' && <path d="M-26 -26 h52 v-14 q14 -16 -6 -26 q-14 -16 -20 -4 q-14 -10 -24 6 q-14 10 -2 24 Z" fill="#FFFFFF" stroke={ink} strokeWidth={line} />}
          </g>
        </g>
      </g>
    </svg>
  );
};

const hex = (c: string) => /^#[0-9a-f]{6}$/i.test(c) ? c : '#888888';
const mixHex = (a: string, b: string, t: number) => {
  const [x, y] = [hex(a), hex(b)].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
const light = (c: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex(c).slice(i, i + 2), 16) / 255); return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45; };

/** A person drawn the way the style draws: in line, the style's ink with only the clothes of a named character in its accent;
 * flat, the style's own colours and a skin tone softened towards its paper; colour, the cartoon as designed. */
export const inStyle = (d: Design, t: Theme | undefined, way: NonNullable<Theme['people']>, nth: number): Design & {ink?: string} => {
  if (!t?.colors || way === 'colour') return d;
  const bg = t.colors.background, text = t.colors.text, accents = [t.colors.primary, t.colors.info, t.colors.alt].filter(Boolean);
  const ink = light(bg) ? mixHex(text, '#000000', 0.2) : text;
  if (way === 'line') {
    const fill = mixHex(bg, text, 0.08);
    return {...d, ink, skin: fill, hair: mixHex(bg, text, 0.3), top: d.group ? fill : mixHex(bg, accents[nth % accents.length] ?? text, 0.85), bottom: fill};
  }
  return {...d, ink, skin: mixHex(d.skin, bg, 0.25), hair: mixHex(d.hair, ink, 0.3), top: d.group ? mixHex(bg, text, 0.35) : accents[nth % accents.length] ?? d.top, bottom: mixHex(bg, text, light(bg) ? 0.55 : 0.25)};
};

/** A character nobody designed: still the same look every time, from its name. */
const fallback = (name: string): Design => {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const pick = <T,>(a: T[], s: number) => a[(h >> s) % a.length];
  return {name, skin: pick(['#F2C9A0', '#D9A173', '#A8714A', '#6E4A2E'], 1), hair: pick(['#2B1D14', '#5A3A1E', '#C98B3C', '#1A1A1A'], 3), hairStyle: pick(['short', 'long', 'curly', 'bun'] as const, 5), top: pick(['#2B6FD6', '#E8472B', '#2E9E5B', '#7C4DD6'], 7), bottom: pick(['#1B1F3B', '#4E5B78', '#3A2E25'], 9), height: 1, build: 1};
};

/** Quiet clothes for the people of a group, so the named characters stand out from them. */
const QUIET = ['#8A8F99', '#A08C6E', '#6F8A7A', '#8C7A99', '#9A7068', '#6E8299', '#B0A089', '#7D7466'];

/** One member of a group: its own skin, hair, clothes, build, size and hat, never the colours of a named character. */
export const member = (g: Design, n: number, named: Design[] = []): Design => {
  let h = 2166136261;
  for (const ch of `${g.name}#${n}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const pick = <T,>(a: T[], s: number) => a[(h >>> s) % a.length];
  const taken = new Set(named.filter((c) => !c.group).map((c) => c.top));
  const tops = QUIET.filter((c) => !taken.has(c));
  return {
    ...g, name: `${g.name} ${n}`,
    skin: pick(['#F2C9A0', '#E0B088', '#C68E62', '#A8714A', '#7E5434'], 1), hair: pick(['#2B1D14', '#5A3A1E', '#1A1A1A', '#A9A9A9', '#7A5232'], 4),
    hairStyle: pick(['short', 'long', 'curly', 'bun', 'bald', 'short'] as const, 7), top: pick(tops, 10), bottom: pick(['#1B1F3B', '#4E5B78', '#3A2E25', '#5C5248'], 13),
    height: [0.9, 0.95, 1, 1.05, 1.1][(h >>> 16) % 5], build: [0.85, 0.95, 1, 1.1, 1.25][(h >>> 19) % 5],
    glasses: (h >>> 22) % 5 === 0, beard: (h >>> 24) % 4 === 0, hat: (h >>> 26) % 6 === 0 ? 'cap' : null, kid: false, group: true,
  };
};
