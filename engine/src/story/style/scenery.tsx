// More backgrounds: flat drawn ones, for the styles that came from claude-animation-skills and the Subclip community skills
// (both MIT; see each style's credit in styles.ts). Drawn here in the theme's own colours, and kept low or at the sides,
// because the words go in the middle.
import React, {useMemo} from 'react';
import {AbsoluteFill, random} from 'remotion';
import {easeInOut, enter} from '../../lib/anim';
import {isDark} from '../../look';
import {faint, mixed, sheet, useInks} from './material';
import {LAND} from './land';

export type Draw = React.FC<{W: number; H: number; u: number; s: number; turn: number; since: number}>;
const R = (k: string | number) => random(`sc${k}`);
const many = (n: number) => Array.from({length: n}, (_, i) => i);
const Svg: React.FC<{W: number; H: number; children: React.ReactNode; style?: React.CSSProperties}> = ({W, H, children, style}) => <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, ...style}}>{children}</svg>;
const still = (frame: number, at: number, long: number) => enter(frame, at, long, easeInOut);
/** Hills as one closed shape: a ridge of a few slow waves down to the bottom edge. */
const ridge = (W: number, H: number, y: number, high: number, seed: string, shift = 0, n = 26) =>
  `M0 ${H}L${many(n + 1).map((i) => { const x = i / n + shift; return `${((i / n) * W).toFixed(0)} ${(y - high * (0.55 * Math.sin(x * 5.1 + R(seed) * 9) + 0.3 * Math.sin(x * 11.7 + R(`${seed}b`) * 9) + 0.15 * Math.sin(x * 23 + R(`${seed}c`) * 9))).toFixed(0)}`; }).join('L')}L${W} ${H}Z`;

/** One horizon that never moves, and a different world above and below it in every scene. */
const horizon: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const y = H * 0.935, k = turn % 5, dark = isDark(c.background);
  const sky = [[mixed(c.background, 92, '#000000'), mixed(c.info, 24, c.background)], [mixed(c.background, 90, '#000000'), mixed(c.primary, 34, c.background)], [c.background, mixed(c.info, 38, c.background)], [mixed(c.background, 96, '#000000'), mixed(c.text, 8, c.background)], [c.background, mixed(c.alt, 34, c.background)]][k];
  const land = mixed(c.background, dark ? 62 : 80, '#000000');
  return (
    <AbsoluteFill style={{background: `linear-gradient(${sky[0]} 0%, ${sky[1]} 86%)`}}>
      <Svg W={W} H={H}>
        {(k === 0 || k === 3) && many(170).map((i) => <circle key={i} cx={R(`hx${i}`) * W} cy={R(`hy${i}`) ** 1.4 * y} r={(0.6 + R(`hr${i}`) * 1.7) * u} fill={c.text} opacity={0.35 + 0.45 * Math.abs(Math.sin(s * 0.7 + i))} />)}
        {k === 0 && many(60).map((i) => { const p = i / 60; return <circle key={i} cx={W * (0.2 + p * 0.7) + (R(`mx${i}`) - 0.5) * 90 * u} cy={y * (1 - p * 1.06) + (R(`my${i}`) - 0.5) * 60 * u} r={(40 + R(`ms${i}`) * 60) * u} fill={faint(c.text, 1.6)} />; })}
        {k === 1 && <><circle cx={W * 0.5} cy={y - (14 + since * 0.05) * u} r={88 * u} fill={c.primary} /><circle cx={W * 0.5} cy={y - 14 * u} r={210 * u} fill={faint(c.primary, 14)} /></>}
        {k === 2 && many(7).map((i) => <path key={i} d={ridge(W, y, y - (8 + i * 2) * u, (16 + i * 13) * u, `hr${i}`, s * 0.004 * (i + 1))} fill={mixed(c.info, 12 + i * 5, c.background)} opacity={0.5} />)}
        {k === 3 && <><circle cx={W * 0.78} cy={H * 0.17} r={44 * u} fill={c.info} /><circle cx={W * 0.78 + 15 * u} cy={H * 0.17 - 8 * u} r={42 * u} fill={faint('#000000', 46)} /></>}
        {k === 4 && many(26).map((i) => { const h = (30 + R(`b${i}`) * 150) * u, w = W / 24; return <rect key={i} x={i * w - 20 * u} y={y - h} width={w * 0.82} height={h} fill={mixed(c.background, 82, '#000000')} />; })}
        {k === 3 ? <path d={`M0 ${H}V${y + 18 * u}Q${W / 2} ${y - 44 * u} ${W} ${y + 18 * u}V${H}Z`} fill={mixed(c.text, 46, c.background)} /> : <rect y={y} width={W} height={H - y} fill={land} />}
        {k === 2 && many(16).map((i) => <path key={i} d={`M${((R(`wv${i}`) * 1.2 + s * 0.012) % 1.2 - 0.1) * W} ${y + (10 + i * 8) * u}h${(60 + i * 12) * u}`} stroke={faint(c.text, 16)} strokeWidth={2.5 * u} />)}
        <rect y={y - 1.5 * u} width={W} height={2.5 * u} fill={faint(c.text, 55)} />
        <g transform={`translate(${W * (0.3 + ((s * 0.006) % 0.4))} ${y - (k === 3 ? 18 : 0) * u})`} fill={k === 3 ? c.text : mixed(c.background, 50, '#000000')}><circle cy={-31 * u} r={5 * u} /><path d={`M${-5 * u} ${-25 * u}h${10 * u}l${1.5 * u} ${13 * u}h${-13 * u}ZM${-4 * u} ${-13 * u}l${-4 * Math.sin(s * 5) * u} ${13 * u}h${4 * u}l${2 * u} ${-13 * u}ZM${4 * u} ${-13 * u}l${4 * Math.sin(s * 5) * u} ${13 * u}h${-4 * u}l${-2 * u} ${-13 * u}Z`} /></g>
      </Svg>
    </AbsoluteFill>
  );
};

/** A paper map of the world that the camera travels over, with a pin and a red thread for every scene. */
const PLACES = [[930, 215], [1230, 330], [560, 290], [1630, 300], [1090, 560], [700, 600], [1760, 700], [1440, 360]];
const map: Draw = ({W, H, u, turn, since}) => {
  const c = useInks();
  const at = (i: number) => PLACES[((i % PLACES.length) + PLACES.length) % PLACES.length];
  const p = turn ? still(since, 0, 34) : 1, a = at(turn - 1), b = at(turn), x = turn ? a[0] + (b[0] - a[0]) * p : b[0], y = turn ? a[1] + (b[1] - a[1]) * p : b[1];
  const zoom = Math.max(W / 1250, H / 720) * (1 + since * 0.00025), cx = W / 2, cy = H * (W > H ? 0.8 : 0.83);
  const paper = sheet({colors: c} as never);
  return (
    <AbsoluteFill style={{background: mixed(c.info, 30, paper)}}>
      <Svg W={W} H={H}>
        <g transform={`translate(${cx} ${cy}) scale(${zoom}) translate(${-x} ${-y})`}>
          {many(37).map((i) => <path key={i} d={`M${i * 55.55} 0V1000`} stroke={faint(c.text, 9)} strokeWidth={1} />)}{many(19).map((i) => <path key={i} d={`M0 ${i * 55.55}H2000`} stroke={faint(c.text, 9)} strokeWidth={1} />)}
          <path d={LAND} transform="translate(4 7)" fill={faint('#000000', 22)} /><path d={LAND} fill={paper} stroke={faint(c.text, 45)} strokeWidth={1.6} /><path d={LAND} fill="none" stroke={faint(c.alt, 35)} strokeWidth={7} opacity={0.5} />
          {turn > 0 && <path d={`M${a[0]} ${a[1]}Q${(a[0] + b[0]) / 2} ${Math.min(a[1], b[1]) - 90} ${b[0]} ${b[1]}`} fill="none" stroke={c.primary} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />}
          {many(Math.min(turn + 1, PLACES.length)).map((i) => { const q = at(turn - i), k = i ? 1 : still(since, turn ? 26 : 4, 10); return <g key={i} transform={`translate(${q[0]} ${q[1]}) scale(${k})`}><ellipse cx={3} cy={4} rx={9} ry={5} fill={faint('#000000', 35)} /><circle r={8.5} cy={-3} fill={i ? c.alt : c.primary} stroke={faint('#000000', 45)} strokeWidth={1.4} /><circle r={2.6} cx={-2.6} cy={-6} fill={faint('#FFFFFF', 75)} /></g>; })}
        </g>
      </Svg>
      <AbsoluteFill style={{background: `repeating-linear-gradient(90deg, transparent 0 ${W / 4 - 3}px, ${faint('#000000', 9)} ${W / 4 - 3}px ${W / 4}px), radial-gradient(120% 110% at 50% 45%, transparent 55%, ${faint('#000000', 24)})`}} />
    </AbsoluteFill>
  );
};

/** Planets in a row, sizes to be compared, each with its name on a tag. The camera moves on with every scene. */
const scale: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const balls = [['', 46, c.info], ['', 30, c.alt], ['', 118, c.primary], ['', 92, c.alt], ['', 62, c.info], ['', 40, c.primary], ['', 150, c.info]] as const;
  const go = (turn + still(since, 0, 40)) * 250 * u, y = H * 0.93, span = 2100 * u;
  return (
    <AbsoluteFill style={{background: `radial-gradient(130% 80% at 50% 110%, ${mixed(c.primary, 26, c.background)}, ${c.background} 62%)`}}>
      <Svg W={W} H={H}>
        {many(110).map((i) => <circle key={i} cx={(((R(`sx${i}`) * W - go * 0.14) % W) + W) % W} cy={R(`sy${i}`) * H} r={(1 + R(`sr${i}`) * 2.2) * u} fill={c.text} opacity={0.3 + 0.4 * Math.abs(Math.sin(s + i))} />)}
        <path d={`M0 ${y}H${W}`} stroke={faint(c.text, 42)} strokeWidth={3 * u} strokeDasharray={`${2 * u} ${12 * u}`} strokeLinecap="round" />
        {many(Math.ceil(W / span) + 1).flatMap((n) => balls.map(([, r, col], i) => {
          const x = ((((i * 300 * u - go) % span) + span) % span) + n * span - 170 * u, q = r * u, yy = y + Math.sin(s * 0.8 + i) * 3 * u; if (x - q * 2 > W) return null;
          return <g key={`${n}${i}`} transform={`translate(${x} ${yy})`}><circle r={q * 1.28} fill={faint(col, 16)} /><circle r={q} fill={col} /><clipPath id={`sb${n}${i}`}><circle r={q} /></clipPath><g clipPath={`url(#sb${n}${i})`}>{many(3).map((b) => <rect key={b} x={-q} y={(-0.5 + b * 0.36) * q} width={q * 2} height={q * 0.13} fill={faint('#FFFFFF', 20)} />)}<circle cx={q * 0.42} r={q * 1.2} fill="none" stroke={faint('#000000', 26)} strokeWidth={q * 0.6} /></g>{i === 3 && <ellipse rx={q * 1.7} ry={q * 0.34} fill="none" stroke={mixed(c.text, 72, col)} strokeWidth={q * 0.11} transform="rotate(-10)" strokeDasharray={`${q * 4.2} ${q * 9}`} strokeDashoffset={-q * 0.1} />}</g>;
        }))}
      </Svg>
    </AbsoluteFill>
  );
};

/** One line that splits in two at every step, until it is a tree. It grows a step further with every scene. */
type Seg = {x: number; y: number; a: number; len: number; d: number; up: number};
const TREE: Seg[] = (() => {
  const out: Seg[] = [];
  const grow = (a: number, len: number, d: number, up: number) => {
    const p = out[up], i = out.length; out.push({x: p ? p.x + Math.cos(p.a) * p.len : 0, y: p ? p.y + Math.sin(p.a) * p.len : 0, a, len, d, up});
    if (d < 8) for (const side of [-1, 1]) grow(a + side * (0.26 + R(`t${i}${side}`) * 0.18), len * (0.72 + R(`l${i}${side}`) * 0.06), d + 1, i);
  };
  grow(-Math.PI / 2, 228, 0, -1); return out;
})();
const tree: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const tall = H > W, base = Math.min(8.6, turn * 1.5 + 1.5), depth = Math.min(8.8, base - 1.5 + 1.5 * still(since, 4, 50) + (turn ? 0 : 0.4));
  const z = (tall ? 0.7 : 0.36) * u, x0 = tall ? W / 2 : W * 0.5, y0 = H * 0.995;
  const tips: [number, number, number][] = [];
  const d = TREE.map((g) => { const k = Math.min(1, Math.max(0, depth - g.d)); if (k <= 0) return null; const sway = Math.sin(s * 0.8 + g.d) * 1.1 * g.d * u, x = x0 + g.x * z + sway, y = y0 + g.y * z, X = x0 + (g.x + Math.cos(g.a) * g.len * k) * z + sway, Y = y0 + (g.y + Math.sin(g.a) * g.len * k) * z; if (depth - g.d <= 1) tips.push([X, Y, g.d]); return <path key={g.up * 2 + g.a} d={`M${x.toFixed(1)} ${y.toFixed(1)}L${X.toFixed(1)} ${Y.toFixed(1)}`} strokeWidth={Math.max(1.2, 3.4 - g.d * 0.28) * u} />; });
  return <Svg W={W} H={H}><g stroke={c.text} strokeLinecap="round" opacity={0.34}>{d}</g>{tips.map(([x, y, g], i) => <circle key={i} cx={x} cy={y} r={Math.max(2.4, 12 * 0.74 ** g) * u} fill={c.primary} opacity={0.75} />)}</Svg>;
};

/** One thin rising line with a dot at its end and almost nothing else. */
const curve: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const p = Math.min(1, (turn + still(since, 2, 60)) / 7 + 0.06), f = (x: number) => H * 0.965 - (H * (H > W ? 0.16 : 0.075) * (1 / (1 + Math.exp(-(x - 0.66) * 11)) - 0.0007)), n = 90;
  return (
    <Svg W={W} H={H}>
      {many(4).map((i) => <path key={i} d={`M${W * 0.06} ${H * (0.965 - (3 - i) * (H > W ? 0.053 : 0.025))}H${W * 0.94}`} stroke={faint(c.text, 9)} strokeWidth={2 * u} />)}
      <path d={`M${many(n + 1).filter((i) => i / n <= p).map((i) => `${(W * (0.06 + (i / n) * 0.88)).toFixed(1)} ${f(i / n).toFixed(1)}`).join('L')}`} fill="none" stroke={faint(c.text, 62)} strokeWidth={4.5 * u} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={W * (0.06 + (Math.floor(p * n) / n) * 0.88)} cy={f(Math.floor(p * n) / n)} r={(19 + Math.sin(s * 3) * 4) * u} fill={faint(c.primary, 22)} /><circle cx={W * (0.06 + (Math.floor(p * n) / n) * 0.88)} cy={f(Math.floor(p * n) / n)} r={10 * u} fill={c.primary} />
    </Svg>
  );
};

/** Thin steps, and one white dot that takes the next one with every scene. */
const steps: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const n = W > H ? 9 : 6, w = (W * 0.88) / n, top = (i: number) => H * 0.97 - (i + 1) * H * (W > H ? 0.012 : 0.018), at = turn % n, p = still(since, 6, 26), from = Math.max(0, at - 1), x = W * 0.06 + w * (from + (at - from) * p + 0.5), hop = at ? Math.sin(p * Math.PI) * 70 * u : 0;
  const y = top(from) + (top(at) - top(from)) * p - hop - 15 * u;
  return (
    <Svg W={W} H={H}>
      {many(n).map((i) => <path key={i} d={`M${W * 0.06 + i * w} ${H}V${top(i)}h${w * 0.9}V${H}`} fill={i === at ? faint(c.text, 5) : 'none'} stroke={faint(c.text, i <= at ? 62 : 22)} strokeWidth={2.4 * u} />)}
      <circle cx={x} cy={y} r={(34 + Math.sin(s * 2) * 4) * u} fill="none" stroke={faint(c.primary, 34)} strokeWidth={2 * u} /><circle cx={x} cy={y} r={14 * u} fill={c.primary} />
    </Svg>
  );
};

/** A drawn deck under a wide sky, for stories with stick people. */
const deck: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const y = H * 0.83, wood = mixed(c.alt, 52, '#8A5A2E'), line = mixed(c.text, 70, wood);
  return (
    <AbsoluteFill style={{background: `linear-gradient(${c.background}, ${mixed('#FFFFFF', 45, c.background)} 80%)`}}>
      <Svg W={W} H={H}>
        {many(4).map((i) => { const x = (((R(`cl${i}`) * 1.3 + s * 0.006 * (1 + i * 0.3)) % 1.3) - 0.15) * W, q = (46 + i * 13) * u; return <g key={i} fill="#FFFFFF" opacity={0.72} transform={`translate(${x} ${H * (0.06 + i * 0.045)})`}><circle r={q * 0.7} /><circle cx={q * 0.8} cy={-q * 0.2} r={q * 0.9} /><circle cx={q * 1.7} r={q * 0.66} /><rect x={-q * 0.6} y={0} width={q * 2.9} height={q * 0.66} rx={q * 0.33} /></g>; })}
        <path d={ridge(W, y, y - 26 * u, 22 * u, 'isle')} fill={mixed(c.info, 45, c.background)} opacity={0.55} />
        <rect y={y} width={W} height={H - y} fill={wood} />{many(6).map((i) => <path key={i} d={`M0 ${y + (H - y) * (i / 6) ** 1.4}H${W}`} stroke={line} strokeWidth={3.5 * u} opacity={0.55} />)}{many(26).map((i) => <path key={i} d={`M${R(`dk${i}`) * W} ${y + (H - y) * ((i % 6) / 6) ** 1.4}V${y + (H - y) * ((i % 6 + 1) / 6) ** 1.4}`} stroke={line} strokeWidth={3 * u} opacity={0.4} />)}
        <path d={`M0 ${y}H${W}`} stroke={c.text} strokeWidth={7 * u} />
      </Svg>
    </AbsoluteFill>
  );
};

/** A paper book: cut hills and things stand up out of the fold, and the page turns with every scene. */
const popup: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const k = enter(since, 2, 26), paper = sheet({colors: c} as never), y = H * 0.9, colors = [c.info, c.alt, c.primary];
  const stand = (d: number): React.CSSProperties => ({transformOrigin: `50% ${y}px`, transform: `scaleY(${Math.max(0.001, enter(since, 2 + d * 4, 20))})`, filter: `drop-shadow(0 ${6 * u}px ${5 * u}px ${faint('#000000', 26)})`});
  const n = turn % 3;
  return (
    <AbsoluteFill style={{background: `linear-gradient(${mixed(colors[n], 26, paper)}, ${paper} 90%)`}}>
      <Svg W={W} H={H} style={{filter: `drop-shadow(0 ${4 * u}px ${4 * u}px ${faint('#000000', 22)})`}}><g transform={`translate(${W * (n === 1 && H > W ? 0.2 : 0.82)} ${H * 0.14}) rotate(${s * 3})`}>{many(12).map((i) => <path key={i} d={`M${-9 * u} ${-64 * u}L0 ${-92 * u}L${9 * u} ${-64 * u}Z`} fill={c.alt} transform={`rotate(${i * 30}) scale(${k})`} />)}<circle r={54 * u * k} fill={c.alt} /></g></Svg>
      {many(3).map((i) => <Svg key={i} W={W} H={H} style={stand(i)}><path d={ridge(W, y + 30 * u, y - (118 - i * 46) * u, (54 - i * 9) * u, `pp${n}${i}`)} fill={mixed(colors[(i + n) % 3], 54 + i * 14, paper)} stroke={faint('#FFFFFF', 85)} strokeWidth={7 * u} />{i === 2 && many(7).map((j) => { const x = W * (j < 4 ? 0.03 + j * 0.045 : 0.83 + (j - 4) * 0.055), h = (70 + R(`pt${n}${j}`) * 80) * u, yy = y + 12 * u; return n === 1 ? <path key={j} d={`M${x} ${yy}V${yy - h}h${44 * u}V${yy}ZM${x - 8 * u} ${yy - h}l${30 * u} ${-30 * u}l${30 * u} ${30 * u}Z`} fill={mixed(colors[j % 3], 82, paper)} stroke="#FFFFFF" strokeWidth={4 * u} /> : <path key={j} d={`M${x} ${yy}l${30 * u} ${-h}l${30 * u} ${h}Z`} fill={mixed(c.info, 70 + (j % 3) * 10, n ? c.alt : '#2E7A4A')} stroke="#FFFFFF" strokeWidth={4 * u} />; })}</Svg>)}
      <Svg W={W} H={H}><path d={`M0 ${H}V${y + 6 * u}Q${W * 0.25} ${y - 14 * u} ${W / 2} ${y + 22 * u}Q${W * 0.75} ${y - 14 * u} ${W} ${y + 6 * u}V${H}Z`} fill={paper} /><path d={`M${W / 2} ${y + 22 * u}V${H}`} stroke={faint('#000000', 26)} strokeWidth={4 * u} /><path d={`M${W / 2 - 60 * u} ${H}V${y + 14 * u}L${W / 2} ${y + 22 * u}V${H}Z`} fill={faint('#000000', 7)} /></Svg>
    </AbsoluteFill>
  );
};

/** Two loud colours of a world map, dived into and out of, over flat angled sheets. */
const globe: Draw = ({W, H, turn, since}) => {
  const c = useInks();
  const b = PLACES[(turn * 3) % PLACES.length], odd = turn % 3 === 2, k = enter(since, 0, 26), zoom = Math.max(W / 1500, H / 900) * (0.4 + 1.5 * k) * (1 + since * 0.0005);
  if (odd) return <AbsoluteFill style={{background: c.primary}}><Svg W={W} H={H}><path d={`M${W * (1.2 - k * 0.55)} 0H${W}V${H * 0.42 * k}Z`} fill={c.info} /><path d={`M0 ${H * (1.3 - k * 0.5)}L${W * 0.55 * k} ${H}H0Z`} fill={mixed(c.primary, 70, '#000000')} /></Svg></AbsoluteFill>;
  return <AbsoluteFill style={{background: turn % 2 ? c.primary : c.background}}><Svg W={W} H={H}><g transform={`translate(${W / 2} ${H * 0.55}) rotate(${(1 - k) * -14}) scale(${zoom}) translate(${-b[0]} ${-b[1]})`}>{[-2000, 0, 2000].map((x) => <path key={x} d={LAND} transform={`translate(${x} 0)`} fill={c.info} />)}</g></Svg></AbsoluteFill>;
};

/** A dark corridor in grey pencil, with a door at the end and one red light. */
const hall: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const in_ = 1 + since * 0.0007, cx = W * (W > H ? 0.88 : 0.5), cy = H * (W > H ? 0.42 : 0.885), dw = W * (W > H ? 0.06 : 0.14) * in_, dh = H * (W > H ? 0.16 : 0.06) * in_, ink = (n: number) => mixed(c.text, n, c.background), hop = Math.floor(s * 6);
  const jag = (k: string) => (R(`${k}${hop}`) - 0.5) * 5 * u;
  return (
    <AbsoluteFill style={{background: c.background}}>
      <Svg W={W} H={H}>
        <path d={`M0 0L${cx - dw} ${cy - dh}V${cy + dh}L0 ${H}Z`} fill={ink(9)} /><path d={`M${W} 0L${cx + dw} ${cy - dh}V${cy + dh}L${W} ${H}Z`} fill={ink(6)} /><path d={`M0 ${H}L${cx - dw} ${cy + dh}H${cx + dw}L${W} ${H}Z`} fill={ink(13)} /><rect x={cx - dw} y={cy - dh} width={dw * 2} height={dh * 2} fill={ink(4)} />
        {many(13).map((i) => { const p = (i / 13) ** 1.9; return <path key={i} d={`M${cx - dw - (cx - dw) * p + jag(`a${i}`)} ${cy + dh + (H - cy - dh) * p}H${cx + dw + (W - cx - dw) * p + jag(`b${i}`)}`} stroke={ink(26)} strokeWidth={(2 + p * 4) * u} />; })}
        {many(5).map((i) => { const p = (i / 5) ** 1.5, x = cx - dw - (cx - dw) * p, X = cx + dw + (W - cx - dw) * p, t = cy - dh - (cy - dh) * p, b = cy + dh + (H - cy - dh) * p; return <g key={i} stroke={ink(24)} strokeWidth={(2 + p * 3) * u}><path d={`M${x} ${t + jag(`c${i}`)}V${b}`} /><path d={`M${X} ${t}V${b + jag(`d${i}`)}`} /></g>; })}
        <rect x={cx - dw * 0.46} y={cy - dh * 0.42} width={dw * 0.92} height={dh * 1.42} fill={mixed(c.background, 70, '#000000')} stroke={ink(48)} strokeWidth={3 * u} />
        {turn % 2 === 1 && [-1, 1].map((i) => <circle key={i} cx={cx + i * dw * 0.14} cy={cy - dh * 0.05} r={dw * 0.05 * (since % 70 < 4 ? 0.1 : 1)} fill={c.primary} style={{filter: `drop-shadow(0 0 ${10 * u}px ${c.primary})`}} />)}
        {turn % 2 === 0 && <circle cx={cx + dw * 0.3} cy={cy + dh * 0.3} r={dw * 0.04} fill={c.primary} />}
      </Svg>
      <AbsoluteFill style={{background: `repeating-linear-gradient(${58 + (hop % 3) * 2}deg, ${faint(c.text, 3.5)} 0 ${2 * u}px, transparent ${2 * u}px ${9 * u}px), radial-gradient(${W > H ? '70% 90%' : '110% 60%'} at ${W > H ? '74% 46%' : '50% 70%'}, transparent 30%, ${faint('#000000', 72)})`}} />
    </AbsoluteFill>
  );
};

/** A whole little landscape drawn with one unbroken line. */
const ONE = 'M0 120H110L130 86l20 34h24V76l34-30 34 30v44h60c70 0 92-16 120-52s66-54 108-28 14 70-24 52 8-74 70-66 96 94 170 94h64V72h52v48h20V94h22v26h60l18-30 18 30h40c40 0 44-34 78-34s34 34 74 34h60V60l42-34 42 34v60h190';
const oneline: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const go = Math.min(1, (turn + still(since, 0, 70)) / 4), k = W > H ? W / 1600 : W / 900, shift = W > H ? 0 : Math.min(0, W - go * 1600 * k * 1.04);
  return (
    <AbsoluteFill style={{background: `radial-gradient(90% 80% at 50% 60%, ${mixed(c.info, 12, c.background)}, ${c.background})`}}>
      <Svg W={W} H={H}>{many(50).map((i) => <circle key={i} cx={R(`ox${i}`) * W} cy={R(`oy${i}`) * H * 0.7} r={(0.8 + R(`or${i}`) * 1.2) * u} fill={c.text} opacity={0.15 + 0.2 * Math.abs(Math.sin(s + i))} />)}
        <g transform={`translate(${shift} ${H * 0.965 - 120 * k}) scale(${k})`}><path d={ONE} fill="none" stroke={faint(c.primary, 28)} strokeWidth={8} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} /><path d={ONE} fill="none" stroke={c.primary} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} />{go > 0.95 && <rect x={1293} y={78} width={18} height={20} fill={c.alt} opacity={(go - 0.95) * 20} />}</g>
      </Svg>
    </AbsoluteFill>
  );
};

/** Water and ink that spread on paper and dry, with hills in the mist. */
const wash: Draw = ({W, H, u, s, turn, since}) => {
  const c = useInks();
  const colors = [c.info, c.primary, c.alt], grow = enter(since, 0, 70);
  return (
    <AbsoluteFill>
      <svg width={0} height={0} style={{position: 'absolute'}}><filter id="ve-wash" x="-30%" y="-30%" width="160%" height="160%"><feTurbulence type="fractalNoise" baseFrequency={0.006} numOctaves={4} seed={4 + (turn % 5)} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={150 * u} /><feGaussianBlur stdDeviation={2.5 * u} /></filter></svg>
      <Svg W={W} H={H} style={{filter: 'url(#ve-wash)', mixBlendMode: isDark(c.background) ? 'screen' : 'multiply'}}>
        {many(3).map((i) => { const x = W * [0.06, 0.96, 0.88][i], y = H * [W > H ? -0.02 : 0.1, 0.06, 0.94][i], r = [250, 210, 240][i] * u * (0.7 + 0.3 * grow), col = colors[(i + turn) % 3]; return <g key={i}><circle cx={x} cy={y} r={r} fill={faint(col, 22)} /><circle cx={x + 20 * u} cy={y + 14 * u} r={r * 0.72} fill={faint(col, 20)} /><circle cx={x} cy={y} r={r} fill="none" stroke={faint(col, 34)} strokeWidth={7 * u} /></g>; })}
        {many(3).map((i) => <path key={i} d={ridge(W, H + 60, H * (0.9 + i * 0.035), (46 - i * 10) * u, `wa${turn % 4}${i}`, s * 0.001 * (i + 1))} fill={faint(c.text, 10 + i * 12)} />)}
      </Svg>
    </AbsoluteFill>
  );
};

/** Flat hills at different speeds, a train, clouds and small trees. */
const landscape: Draw = ({W, H, u, s, turn}) => {
  const c = useInks();
  const go = s * 26 * u + turn * 260 * u, y = H * 0.9, layer = (i: number) => mixed(c.info, 24 + i * 22, c.background);
  return (
    <AbsoluteFill style={{background: `linear-gradient(${c.background}, ${mixed('#FFFFFF', 52, c.background)} 92%)`}}>
      <Svg W={W} H={H}>
        <circle cx={W * 0.86} cy={H * 0.15} r={64 * u} fill={c.alt} />
        {many(5).map((i) => { const x = ((((R(`lc${i}`) * 1.4 * W - go * 0.1) % (W * 1.4)) + W * 1.4) % (W * 1.4)) - W * 0.2; return <path key={i} transform={`translate(${x} ${H * (0.08 + (i % 3) * 0.06)}) scale(${u * (0.8 + (i % 3) * 0.25)})`} d="M0 40a26 26 0 0 1 24-26 38 38 0 0 1 72-4 28 28 0 0 1 34 30Z" fill="#FFFFFF" opacity={0.85} />; })}
        {many(3).map((i) => <path key={i} d={ridge(W, H, y - (108 - i * 44) * u, (46 - i * 11) * u, `ls${i}`, (go * (0.14 + i * 0.16)) / W)} fill={layer(i)} />)}
        {many(16).map((i) => { const x = ((((i * 190 + R(`lt${i}`) * 110) * u - go * 0.9) % (3040 * u)) + 3040 * u) % (3040 * u) - 60 * u; return <g key={i} transform={`translate(${x} ${y + 4 * u}) scale(${u * (0.8 + R(`lz${i}`) * 0.5)})`}><rect x={-4} y={-30} width={8} height={34} fill={mixed(c.text, 60, c.alt)} /><path d="M0-96C24-70 26-44 0-26c-26-18-24-44 0-70Z" fill={i % 4 ? mixed(c.info, 88, '#1F6B45') : c.alt} /></g>; })}
        <rect y={y} width={W} height={H - y} fill={mixed(c.info, 80, '#1F6B45')} /><rect y={y + 26 * u} width={W} height={6 * u} fill={faint('#FFFFFF', 55)} />
        <g transform={`translate(${((s * 150 * u) % (W + 1300 * u)) - 700 * u} ${y - 22 * u})`}>{many(3).map((i) => <g key={i} transform={`translate(${i * 182 * u} 0)`}><rect y={-18 * u} width={174 * u} height={60 * u} rx={14 * u} fill={i === 2 ? c.primary : '#FFFFFF'} /><rect y={14 * u} width={174 * u} height={9 * u} fill={c.primary} />{many(4).map((j) => <rect key={j} x={(15 + j * 38) * u} y={-7 * u} width={26 * u} height={16 * u} rx={4 * u} fill={mixed(c.info, 50, '#16233A')} />)}</g>)}</g>
      </Svg>
    </AbsoluteFill>
  );
};

/** Striped sun over a glowing grid that rolls towards you. */
const synth: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const y = H * 0.8, r = Math.min(W, H) * 0.34, roll = (s * 0.5) % 1, stripes = useMemo(() => many(8), []);
  return (
    <AbsoluteFill style={{background: `linear-gradient(${c.background} 20%, ${mixed(c.primary, 36, c.background)} 80%)`}}>
      <Svg W={W} H={H}>
        {many(90).map((i) => <circle key={i} cx={R(`yx${i}`) * W} cy={R(`yy${i}`) * y * 0.8} r={(0.8 + R(`yr${i}`) * 1.6) * u} fill={c.text} opacity={0.5} />)}
        <defs><linearGradient id="ve-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.alt} /><stop offset="1" stopColor={c.primary} /></linearGradient><clipPath id="ve-sunc">{stripes.map((i) => <rect key={i} x={0} width={W} y={y - 2 * r + (i === 0 ? 0 : r * (0.9 + i * 0.16))} height={i === 0 ? r * 0.98 : r * (0.115 - i * 0.006)} />)}</clipPath></defs>
        <circle cx={W / 2} cy={y - r * 0.5} r={r} fill="url(#ve-sun)" clipPath="url(#ve-sunc)" opacity={0.5} />
        <path d={ridge(W, y, y - 18 * u, 26 * u, 'sy', 0, 18)} fill={mixed(c.background, 86, '#000000')} stroke={faint(c.info, 60)} strokeWidth={2.5 * u} />
        <rect y={y} width={W} height={H - y} fill={mixed(c.background, 84, '#000000')} />
        <g stroke={faint(c.info, 78)} strokeWidth={2.5 * u} style={{filter: `drop-shadow(0 0 ${6 * u}px ${c.info})`}}>{many(27).map((i) => <path key={i} d={`M${W / 2 + (i - 13) * W * 0.035} ${y}L${W / 2 + (i - 13) * W * 0.24} ${H}`} />)}{many(9).map((i) => { const p = ((i + roll) / 9) ** 2.2; return <path key={i} d={`M0 ${y + (H - y) * p}H${W}`} opacity={0.25 + p} />; })}</g>
      </Svg>
    </AbsoluteFill>
  );
};

export const SCENERY = {horizon, map, scale, tree, curve, steps, deck, popup, globe, hall, oneline, wash, landscape, synth} satisfies Record<string, Draw>;
