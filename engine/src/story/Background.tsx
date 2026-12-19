// What is behind every scene, one drawing per background of styles.ts, in the theme's own colours.
// Slow on purpose, and never strong where the words are: it is not the thing to look at.
import React, {useMemo} from 'react';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {easeInOut, enter} from '../lib/anim';
import {useTheme} from '../lib/context';
import {isDark} from '../look';
import {faint, jagged, mixed, sheet, useInks, useParts} from './style/material';
import {SCENERY, type Draw} from './style/scenery';
import {WORLDS, World} from './style/worlds';

const R = (k: string | number) => random(`bg${k}`);
const many = (n: number) => Array.from({length: n}, (_, i) => i);
const Svg: React.FC<{W: number; H: number; children: React.ReactNode; style?: React.CSSProperties}> = ({W, H, children, style}) => <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, ...style}}>{children}</svg>;

const own: Draw = (p) => {
  const loop = useTheme().backgroundLoop ?? 'drift';
  return loop === 'plain' ? null : loop === 'drift' ? <Drift {...p} /> : loop === 'lines' ? <Lines {...p} /> : <Grid {...p} dots={loop === 'dots'} />;
};
const Drift: Draw = ({s}) => {
  const c = useInks();
  return <AbsoluteFill style={{background: `radial-gradient(ellipse 75% 85% at ${(50 + Math.sin(s * 0.16) * 22).toFixed(2)}% ${(42 + Math.cos(s * 0.13) * 16).toFixed(2)}%, ${faint(c.text, 8)}, transparent 72%)`}} />;
};
const Grid: React.FC<Parameters<Draw>[0] & {dots?: boolean}> = ({W, H, s, dots}) => {
  const c = useInks();
  const step = Math.round(Math.min(W, H) / 12), at = `${((s * 7) % step).toFixed(2)}px ${((s * 4) % step).toFixed(2)}px`, line = faint(c.text, 7);
  return <AbsoluteFill style={{backgroundImage: dots ? `radial-gradient(circle, ${faint(c.text, 14)} 3px, transparent 4px)` : `linear-gradient(${line} 2px, transparent 2px), linear-gradient(90deg, ${line} 2px, transparent 2px)`, backgroundSize: `${step}px ${step}px`, backgroundPosition: dots ? at : `${at}, ${at}`}} />;
};
const Lines: Draw = ({W, H, s}) => {
  const c = useInks();
  return (
    <Svg W={W} H={H}>{many(7).map((i) => {
      const y = (H * (i + 0.5)) / 7, sway = (k: number) => Math.sin(s * 0.25 + i * 0.7 + k) * H * 0.05;
      return <path key={i} fill="none" stroke={faint(c.text, 9)} strokeWidth={3} d={`M-20 ${y + sway(0)}C${W * 0.33} ${y + sway(1.5)} ${W * 0.66} ${y + sway(3)} ${W + 20} ${y + sway(4.5)}`} />;
    })}</Svg>
  );
};

/** Aged paper with a pale column of print, a torn colour sheet and dotted ink at the corners. A new page for each scene. */
const paper: Draw = ({W, H, u, turn, since}) => {
  const c = useInks();
  const side = turn % 2 ? 'left' : 'right', color = [c.info, c.primary, c.alt][turn % 3];
  const k = Math.min(1, (Math.floor(since / 3) + 1) / 4);
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', inset: 46 * u, columnCount: Math.round(W / (440 * u)), columnGap: 54 * u, opacity: 0.085, overflow: 'hidden'}}>
        {many(170).map((i) => <div key={i} style={{height: 9 * u, marginBottom: 13 * u, width: `${62 + R(i + turn * 3) * 38}%`, background: c.text}} />)}
      </div>
      <div style={{position: 'absolute', [side]: -90 * u, bottom: -110 * u, width: 380 * u, height: 320 * u, background: color, clipPath: jagged(`corner${turn}`, 5, 12), transform: `rotate(${(side === 'left' ? 12 : -12) + (1 - k) * 20}deg)`, opacity: 0.92}} />
      <div style={{position: 'absolute', [side === 'left' ? 'right' : 'left']: -70 * u, top: -70 * u, width: 400 * u, height: 400 * u, borderRadius: '50%', backgroundImage: `radial-gradient(${c.text} 34%, transparent 38%)`, backgroundSize: `${15 * u}px ${15 * u}px`, opacity: 0.2, transform: `scale(${k})`}} />
      <AbsoluteFill style={{background: `radial-gradient(130% 120% at 50% 45%, transparent 58%, ${faint('#000000', 14)})`}} />
    </AbsoluteFill>
  );
};

/** Kraft desk with the corners of older papers, a photo and a ruler sticking in from the edges. */
const desk: Draw = ({W, H, u, turn}) => {
  const c = useInks();
  const scrap = (i: number, x: number, y: number, w: number, h: number, a: number, inside: React.ReactNode) => (
    <div key={i} style={{position: 'absolute', left: x, top: y, width: w * u, height: h * u, background: sheet({colors: c} as never), transform: `rotate(${a + (R(`d${i}${turn}`) - 0.5) * 8}deg)`, boxShadow: `0 ${10 * u}px ${22 * u}px ${faint('#000000', 32)}`, overflow: 'hidden', opacity: 0.8}}>{inside}</div>
  );
  const lines = <div style={{position: 'absolute', inset: 34 * u, backgroundImage: `repeating-linear-gradient(${faint(c.text, 26)} 0 ${5 * u}px, transparent ${5 * u}px ${24 * u}px)`}} />;
  return (
    <AbsoluteFill style={{background: `radial-gradient(90% 90% at 40% 30%, ${faint('#FFFFFF', 18)}, transparent 70%)`}}>
      <AbsoluteFill style={{backgroundImage: `repeating-linear-gradient(94deg, ${faint(c.text, 4)} 0 3px, transparent 3px 11px), repeating-linear-gradient(91deg, transparent 0 60px, ${faint(c.text, 4)} 60px 64px)`}} />
      {scrap(1, -150 * u, -120 * u, 430, 330, -14, lines)}
      {scrap(2, W - 250 * u, H - 210 * u, 440, 340, 11, lines)}
      {scrap(3, W - 230 * u, -150 * u, 360, 290, 17, <div style={{position: 'absolute', inset: 18 * u, background: `linear-gradient(${mixed(c.info, 45, sheet({colors: c} as never))}, ${mixed(c.info, 75, c.text)})`}}><svg viewBox="0 0 100 80" width="100%" height="100%" preserveAspectRatio="none"><path d="M0 80V58l24-24 18 18 22-30 36 40v18Z" fill={faint(c.text, 60)} /></svg></div>)}
      <div style={{position: 'absolute', left: -60 * u, bottom: 40 * u, width: 520 * u, height: 62 * u, transform: 'rotate(-72deg)', transformOrigin: '0 100%', background: mixed(c.alt, 55, c.background), boxShadow: `0 6px 14px ${faint('#000000', 30)}`, opacity: 0.75, backgroundImage: `repeating-linear-gradient(90deg, ${faint(c.text, 70)} 0 2px, transparent 2px ${20 * u}px)`, backgroundSize: `100% 40%`, backgroundRepeat: 'no-repeat'}} />
    </AbsoluteFill>
  );
};

/** A room out of focus, so nothing in it competes with what is said. */
const room: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const floor = H * 0.86;
  return (
    <Svg W={W} H={H} style={{filter: `blur(${5 * u}px)`}}>
      <g opacity={0.36}>
        <rect x={W * 0.05} y={H * 0.07} width={300 * u} height={230 * u} rx={16 * u} fill={mixed(c.info, 45, c.background)} stroke="#FFFFFF" strokeWidth={16 * u} />
        <g transform={`translate(${((s * 9) % 420) * u - 90 * u} 0)`}><ellipse cx={W * 0.05 + 60 * u} cy={H * 0.07 + 110 * u} rx={64 * u} ry={26 * u} fill="#FFFFFF" /></g>
        <path d={`M${W * 0.05 + 150 * u} ${H * 0.07}v${230 * u}`} stroke="#FFFFFF" strokeWidth={10 * u} />
        <rect x={W * 0.95 - 330 * u} y={H * 0.2} width={330 * u} height={16 * u} rx={6 * u} fill={mixed(c.alt, 70, c.text)} />
        {many(7).map((i) => <rect key={i} x={W * 0.95 - 320 * u + i * 40 * u} y={H * 0.2 - (76 + R(`book${i}`) * 40) * u} width={30 * u} height={(76 + R(`book${i}`) * 40) * u} rx={4 * u} fill={[c.primary, c.alt, c.info][i % 3]} />)}
      </g>
      <rect x={-20} y={floor} width={W + 40} height={H} fill={mixed(c.alt, 34, c.background)} /><rect x={-20} y={floor} width={W + 40} height={12 * u} fill={mixed(c.alt, 60, c.text)} opacity={0.5} />
    </Svg>
  );
};

const space: Draw = ({W, H, u, s, turn}) => {
  const c = useInks();
  const size = [760, 560, 880][turn % 3] * u, color = [c.info, c.alt, c.primary][turn % 3], left = turn % 2 === 0;
  return (
    <AbsoluteFill style={{background: `radial-gradient(90% 80% at 50% 108%, ${faint(c.alt, 34)}, transparent 70%)`}}>
      <Svg W={W} H={H}>
        {many(130).map((i) => {
          const deep = 0.4 + R(`z${i}`);
          return <circle key={i} cx={(R(`x${i}`) * W + s * 7 * deep) % W} cy={R(`y${i}`) * H} r={(1 + deep * 1.9) * u} fill={c.text} opacity={0.25 + 0.5 * Math.abs(Math.sin(s * 0.8 + i))} />;
        })}
        <g transform={`translate(${left ? -size * 0.22 : W + size * 0.22} ${H + size * 0.08})`} opacity={0.9}>
          <circle r={size / 2} fill={mixed(color, 62, c.background)} /><clipPath id="ve-p"><circle r={size / 2} /></clipPath>
          <g clipPath="url(#ve-p)"><g transform={`rotate(${-18 + s})`}>{many(5).map((i) => <rect key={i} x={-size} y={-size * 0.42 + i * size * 0.19} width={size * 2} height={size * 0.07} fill={faint(c.text, 10)} />)}</g><circle cx={size * 0.16} cy={size * 0.14} r={size / 2} fill={faint('#000000', 22)} /></g>
        </g>
      </Svg>
    </AbsoluteFill>
  );
};

const board: Draw = ({W, H, u}) => {
  const c = useInks();
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `linear-gradient(118deg, transparent 30%, ${faint('#FFFFFF', isDark(c.background) ? 4 : 70)} 42%, transparent 56%), radial-gradient(120% 110% at 50% 40%, transparent 60%, ${faint(c.text, 9)})`}} />
      <Svg W={W} H={H}><g fill="none" stroke={faint(c.text, 4)} strokeWidth={26 * u} strokeLinecap="round"><path d={`M${W * 0.1} ${H * 0.8}q${W * 0.1} ${-H * 0.1} ${W * 0.2} 0t${W * 0.16} 0`} /><path d={`M${W * 0.68} ${H * 0.16}q${W * 0.06} ${H * 0.08} ${W * 0.18} 0`} /></g></Svg>
      <div style={{position: 'absolute', inset: 0, border: `${16 * u}px solid ${mixed(c.text, 24, '#E8E8E8')}`, borderRadius: 10 * u, boxShadow: `inset 0 0 ${16 * u}px ${faint(c.text, 25)}`}} />
    </AbsoluteFill>
  );
};
const slate: Draw = ({W, H, u}) => {
  const c = useInks();
  return (
    <AbsoluteFill>
      <Svg W={W} H={H} style={{filter: `blur(${18 * u}px)`}}>{many(9).map((i) => <path key={i} d={`M${R(`a${i}`) * W} ${R(`b${i}`) * H}q${W * 0.12} ${(R(`e${i}`) - 0.5) * H * 0.3} ${W * 0.28} 0`} fill="none" stroke={faint(c.text, 6)} strokeWidth={70 * u} strokeLinecap="round" />)}</Svg>
      <div style={{position: 'absolute', inset: 0, border: `${22 * u}px solid ${mixed('#8A5A34', 72, c.background)}`, boxShadow: `inset 0 0 ${30 * u}px ${faint('#000000', 60)}`}} />
    </AbsoluteFill>
  );
};
const fine = (c: string, small: number, big: number): React.CSSProperties => ({
  backgroundImage: [2, 1].flatMap((w) => [`linear-gradient(${faint(c, w === 2 ? 15 : 6)} ${w}px, transparent ${w}px)`, `linear-gradient(90deg, ${faint(c, w === 2 ? 15 : 6)} ${w}px, transparent ${w}px)`]).join(','),
  backgroundSize: `${big}px ${big}px, ${big}px ${big}px, ${small}px ${small}px, ${small}px ${small}px`,
});
const graph: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const x = ((s / 8) % 1) * 1.5 - 0.25;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={fine(c.primary, 30 * u, 150 * u)} />
      <div style={{position: 'absolute', top: 0, bottom: 0, left: x * W, width: 240 * u, background: `linear-gradient(90deg, transparent, ${faint(c.info, 13)} 92%, ${faint(c.info, 42)} 99%, transparent)`}} />
      <Svg W={W} H={H}><g fontFamily="monospace" fontSize={20 * u} fill={faint(c.text, 34)}>{many(Math.floor(W / (300 * u))).map((i) => <text key={i} x={(i * 300 + 158) * u} y={30 * u}>{i * 10}</text>)}{many(Math.floor(H / (300 * u))).map((i) => <text key={i} x={10 * u} y={(i * 300 + 296) * u}>{String.fromCharCode(65 + i)}</text>)}</g></Svg>
    </AbsoluteFill>
  );
};
const blueprint: Draw = ({W, H, u, turn, since}) => {
  const c = useInks();
  const p = enter(since, 4, 50, easeInOut), line = faint(c.text, 20);
  const x = turn % 2 ? W * 0.12 : W * 0.88, y = H * 0.82;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={fine(c.text, 40 * u, 200 * u)} />
      <div style={{position: 'absolute', inset: 34 * u, border: `3px solid ${faint(c.text, 42)}`}} /><div style={{position: 'absolute', inset: 44 * u, border: `1px solid ${faint(c.text, 30)}`}} />
      <Svg W={W} H={H}><g fill="none" stroke={line} strokeWidth={3 * u}>
        {[330, 250, 96].map((r) => <circle key={r} cx={x} cy={y} r={r * u} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} />)}
        <path d={`M${x - 400 * u} ${y}H${x + 400 * u}M${x} ${y - 400 * u}V${y + 400 * u}`} strokeDasharray={`${26 * u} ${9 * u} ${5 * u} ${9 * u}`} opacity={p} />
        {many(12).map((i) => <path key={i} transform={`rotate(${i * 30 * p} ${x} ${y})`} d={`M${x + 96 * u} ${y}H${x + 250 * u}`} opacity={p} />)}
      </g></Svg>
    </AbsoluteFill>
  );
};
const aurora: Draw = ({s}) => {
  const c = useInks();
  const x = 50 + Math.sin(s * 0.3) * 7, k = 1 + Math.sin(s * 0.5) * 0.06;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: `radial-gradient(ellipse ${62 * k}% ${56 * k}% at ${x.toFixed(2)}% 112%, ${faint(c.primary, 72)}, ${faint(c.info, 30)} 46%, transparent 76%), radial-gradient(ellipse 50% 40% at ${(100 - x).toFixed(2)}% -14%, ${faint(c.info, 20)}, transparent 70%)`}} />
      <AbsoluteFill style={{backgroundImage: `radial-gradient(circle, ${faint(c.text, 13)} 1.5px, transparent 2.5px)`, backgroundSize: '44px 44px', WebkitMaskImage: 'radial-gradient(75% 75% at 50% 50%, #000, transparent)', maskImage: 'radial-gradient(75% 75% at 50% 50%, #000, transparent)'}} />
    </AbsoluteFill>
  );
};
const blobs: Draw = ({W, H, u, s}) => {
  const c = useInks();
  return (
    <Svg W={W} H={H}>{[[0.12, 0.2, 300, c.primary], [0.9, 0.3, 350, c.info], [0.3, 0.95, 330, c.alt], [0.78, 0.98, 210, c.primary]].map(([x, y, r, f], i) => (
      <circle key={i} cx={(x as number) * W + Math.sin(s * 0.5 + i * 2) * 70 * u} cy={(y as number) * H + Math.cos(s * 0.42 + i) * 60 * u} r={((r as number) + Math.sin(s * 0.7 + i) * 24) * u} fill={mixed(f as string, 46, c.background)} />
    ))}</Svg>
  );
};
const mesh: Draw = ({s}) => {
  const c = useInks();
  const at = (i: number) => `${(50 + Math.sin(s * 0.35 + i * 1.9) * 48).toFixed(1)}% ${(50 + Math.cos(s * 0.28 + i * 2.6) * 48).toFixed(1)}%`;
  return <AbsoluteFill style={{background: [c.primary, c.info, c.alt, c.primary].map((x, i) => `radial-gradient(46% 52% at ${at(i)}, ${faint(x, 42)}, transparent 74%)`).join(',')}} />;
};
const tunnel: Draw = ({W, H, u, s}) => {
  const c = useInks();
  return (
    <AbsoluteFill style={{background: `radial-gradient(70% 70% at 50% 48%, ${faint(c.primary, 20)}, transparent)`}}>
      {many(5).map((i) => {
        const p = (s / 7.5 + i / 5) % 1, k = 0.12 + p * p * 1.5, color = i % 2 ? c.primary : c.info;
        return <div key={i} style={{position: 'absolute', left: '50%', top: '48%', width: W * 0.8, height: H * 0.8, marginLeft: -W * 0.4, marginTop: -H * 0.4, transform: `scale(${k.toFixed(3)})`, border: `${5 * u}px solid ${color}`, borderRadius: 44 * u, opacity: Math.min(1, p * 4, (1 - p) * 3) * 0.2, boxShadow: `0 0 ${22 * u}px ${color}, inset 0 0 ${22 * u}px ${color}`}} />;
      })}
      <div style={{position: 'absolute', left: '-50%', right: '-50%', bottom: 0, height: '34%', transform: 'perspective(500px) rotateX(58deg)', transformOrigin: '50% 100%', backgroundImage: `linear-gradient(${faint(c.info, 40)} 3px, transparent 3px), linear-gradient(90deg, ${faint(c.info, 40)} 3px, transparent 3px)`, backgroundSize: `${90 * u}px ${90 * u}px`, backgroundPosition: `0 ${((s * 34) % 90) * u}px`, WebkitMaskImage: 'linear-gradient(transparent, #000)', maskImage: 'linear-gradient(transparent, #000)'}} />
    </AbsoluteFill>
  );
};
const rays: Draw = ({s, u, turn}) => {
  const c = useInks();
  const at = ['50% 55%', '12% 100%', '88% 0%'][turn % 3];
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', inset: '-60%', background: `repeating-conic-gradient(from ${(s * 2.2).toFixed(2)}deg at ${at}, ${mixed('#FFFFFF', 46, c.background)} 0 7.5deg, transparent 7.5deg 15deg)`}} />
      <AbsoluteFill style={{backgroundImage: `radial-gradient(${faint(c.primary, 60)} 30%, transparent 34%)`, backgroundSize: `${22 * u}px ${22 * u}px`, WebkitMaskImage: 'linear-gradient(160deg, transparent 68%, #000)', maskImage: 'linear-gradient(160deg, transparent 68%, #000)'}} />
      <div style={{position: 'absolute', inset: 18 * u, border: `${9 * u}px solid ${c.text}`}} />
    </AbsoluteFill>
  );
};
const pixels: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const b = 24 * u, cols = Math.ceil(W / b) + 1, step = Math.floor(s * 3);
  const hill = (i: number, k: number, high: number) => Math.round((Math.sin((i + k) * 0.21) + Math.sin((i + k) * 0.093)) * high + high * 2);
  return (
    <svg width={W} height={H} shapeRendering="crispEdges" style={{position: 'absolute', inset: 0}}>
      {many(60).map((i) => <rect key={i} x={Math.floor((R(`px${i}`) * W) / b) * b} y={Math.floor((R(`py${i}`) * H * 0.8) / b) * b} width={b / 3} height={b / 3} fill={c.text} opacity={(i + step) % 5 === 0 ? 0.15 : 0.5} />)}
      {many(cols).map((i) => { const h = hill(i, Math.floor(step / 3), 2.4) + 2; return <rect key={i} x={i * b} y={H - h * b} width={b + 1} height={h * b} fill={mixed(c.info, 22, c.background)} />; })}
      {many(cols).map((i) => { const h = hill(i, 40 + step, 1) + 1; return <g key={i}><rect x={i * b} y={H - h * b} width={b + 1} height={h * b} fill={mixed(c.info, 42, c.background)} /><rect x={i * b} y={H - h * b} width={b + 1} height={b / 2} fill={mixed(c.info, 72, c.background)} /></g>; })}
    </svg>
  );
};
const tape: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const tick = Math.floor(s * 12), y = ((s * 0.11) % 1.2) * H;
  return (
    <AbsoluteFill style={{background: `linear-gradient(${faint(c.info, 16)}, ${faint(c.primary, 20)})`}}>
      <div style={{position: 'absolute', left: 0, right: 0, top: y, height: 70 * u, background: `linear-gradient(transparent, ${faint(c.text, 9)}, transparent)`}} />
      {many(26).map((i) => <div key={i} style={{position: 'absolute', left: R(`n${tick}${i}`) * W, top: H * 0.94 + R(`m${tick}${i}`) * H * 0.06, width: (20 + R(`w${tick}${i}`) * 150) * u, height: 3 * u, background: c.text, opacity: 0.5}} />)}
    </AbsoluteFill>
  );
};
const bold: Draw = ({W, H, u, s, turn}) => {
  const c = useInks();
  const color = [c.alt, c.info, c.primary][turn % 3];
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{backgroundImage: turn % 2 ? `radial-gradient(${faint(c.text, 22)} 14%, transparent 16%)` : `linear-gradient(${faint(c.text, 10)} 3px, transparent 3px), linear-gradient(90deg, ${faint(c.text, 10)} 3px, transparent 3px)`, backgroundSize: `${60 * u}px ${60 * u}px`}} />
      <div style={{position: 'absolute', [turn % 2 ? 'right' : 'left']: -120 * u, bottom: -170 * u, width: 300 * u, height: 300 * u, background: color, border: `${9 * u}px solid ${c.text}`, boxShadow: `${16 * u}px ${16 * u}px 0 ${c.text}`, transform: `rotate(${18 + s * 2}deg)`}} />
      <svg width={170 * u} height={170 * u} viewBox="0 0 100 100" style={{position: 'absolute', [turn % 2 ? 'left' : 'right']: -60 * u, top: -70 * u, transform: `rotate(${s * 8}deg)`}}><path d={many(24).map((i) => `${i ? 'L' : 'M'}${50 + Math.cos((i * Math.PI) / 12) * (i % 2 ? 46 : 32)} ${50 + Math.sin((i * Math.PI) / 12) * (i % 2 ? 46 : 32)}`).join('') + 'Z'} fill={c.primary} stroke={c.text} strokeWidth={3} /></svg>
    </AbsoluteFill>
  );
};
const studio: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const toy = (i: number, x: number, y: number, size: number, color: string, round: string) => {
    const up = Math.abs(Math.sin(s * 1.5 + i * 1.3)), squash = up < 0.12 ? (0.12 - up) * 1.2 : 0;
    return (
      <div key={i} style={{position: 'absolute', left: x - (size * u) / 2, top: y - size * u}}>
        <div style={{position: 'absolute', left: '6%', right: '6%', top: size * u * 0.9, height: size * u * 0.16, borderRadius: '50%', background: faint(c.text, 24 - up * 12), filter: `blur(${9 * u}px)`}} />
        <div style={{width: size * u, height: size * u, borderRadius: round, background: color, transformOrigin: '50% 100%', transform: `translateY(${-up * 60 * u}px) scale(${1 + squash}, ${1 - squash})`, boxShadow: `inset ${14 * u}px ${18 * u}px ${34 * u}px ${faint('#FFFFFF', 60)}, inset ${-16 * u}px ${-22 * u}px ${40 * u}px ${faint('#000000', 22)}`}} />
      </div>
    );
  };
  return (
    <AbsoluteFill style={{background: `linear-gradient(${mixed('#FFFFFF', 36, c.background)} 0 58%, ${mixed(c.text, 7, c.background)})`}}>
      {toy(0, W * 0.032, H * 0.96, 92, mixed(c.primary, 72, c.background), '50%')}
      {toy(1, W * 0.965, H * 0.965, 104, mixed(c.info, 72, c.background), '34%')}
      {toy(2, W * 0.968, H * 0.17, 68, mixed(c.alt, 76, c.background), '50%')}
    </AbsoluteFill>
  );
};
const halftone: Draw = ({W, H, u, s, turn}) => {
  const c = useInks();
  const color = turn % 2 ? c.info : c.primary, step = 30 * u;
  const cx = turn % 2 ? W * 0.05 : W * 0.95, cy = turn % 3 ? H * 0.95 : H * 0.05, reach = 400 * u * (1 + Math.sin(s * 0.8) * 0.06);
  const marks = useMemo(() => many(Math.ceil(W / step)).flatMap((i) => many(Math.ceil(H / step)).map((j) => [i * step + (j % 2) * (step / 2), j * step, Math.hypot(i * step - cx, j * step - cy)])).filter((d) => d[2] < 460 * u), [W, H, u, cx, cy]);
  return <Svg W={W} H={H}>{marks.map(([x, y, d], i) => { const r = Math.max(0, 1 - d / reach) * step * 0.78; return r > 0.6 ? <circle key={i} cx={x} cy={y} r={r} fill={color} /> : null; })}</Svg>;
};
const shapes: Draw = ({W, H, u, turn, since}) => {
  const c = useInks();
  const p = enter(since, 0, 26, easeInOut);
  const left = turn % 2 === 1, x = (v: number) => (left ? v : W - v);
  const go = (a: number, cx: number, cy: number) => `rotate(${(1 - p) * a} ${cx} ${cy})`;
  const a = 215 * u;
  return (
    <Svg W={W} H={H}>
      <g transform={go(90, x(0), H)}><path d={`M${x(0)} ${H}V${H - a}A${a} ${a} 0 0 ${left ? 1 : 0} ${x(a)} ${H}Z`} fill={[c.primary, c.info, c.alt][turn % 3]} /></g>
      <g transform={go(-90, x(a * 0.5), 0)}><rect x={Math.min(x(0), x(a * 0.36))} y={0} width={a * 0.36} height={a * 0.5} fill={[c.alt, c.primary, c.info][turn % 3]} /></g>
      <circle cx={x(a * 0.72)} cy={a * 0.06} r={a * 0.17 * p} fill={c.text} />
      <g transform={go(45, W - x(0), H)}>{many(5).map((i) => <rect key={i} x={left ? W - 130 * u : 0} y={H - (20 + i * 22) * u} width={130 * u * p} height={9 * u} fill={c.text} />)}</g>
      <circle cx={W - x(0)} cy={0} r={a * 0.5 * p} fill={[c.info, c.alt, c.primary][turn % 3]} />
    </Svg>
  );
};
const fans: Draw = ({W, H, u, since}) => {
  const c = useInks();
  const p = enter(since, 0, 44, easeInOut), gold = faint(c.primary, 40);
  const fan = (x: number, y: number, from: number) => many(9).map((i) => { const a = ((from + (i / 8) * 90 * p) * Math.PI) / 180; return <path key={`${x}${y}${i}`} d={`M${x} ${y}L${x + Math.cos(a) * 310 * u} ${y + Math.sin(a) * 310 * u}`} />; });
  const step = 120 * u;
  return (
    <AbsoluteFill>
      <Svg W={W} H={H}><g fill="none" stroke={faint(c.primary, 7)} strokeWidth={2 * u}>{many(Math.ceil(H / (step / 2)) + 1).flatMap((j) => many(Math.ceil(W / step) + 1).map((i) => [1, 0.66, 0.33].map((k) => <circle key={`${i}${j}${k}`} cx={i * step + (j % 2) * (step / 2)} cy={j * (step / 2)} r={(step / 2) * k} />)))}</g>
        <g stroke={gold} strokeWidth={4 * u} fill="none">{fan(0, 0, 0)}{fan(W, 0, 90)}{fan(W, H, 180)}{fan(0, H, 270)}{[[0, 0], [W, 0], [W, H], [0, H]].map(([x, y], i) => <React.Fragment key={i}><circle cx={x} cy={y} r={310 * u * p} /><circle cx={x} cy={y} r={120 * u * p} fill={c.background} /></React.Fragment>)}</g>
      </Svg>
    </AbsoluteFill>
  );
};
const station: Draw = ({W, H, u}) => {
  const c = useInks();
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{backgroundImage: `linear-gradient(${faint(c.text, 5)} 0 46%, ${faint('#000000', 45)} 48% 52%, ${faint(c.text, 3)} 54%)`, backgroundSize: `100% ${120 * u}px`}} /><AbsoluteFill style={{backgroundImage: `linear-gradient(90deg, ${faint('#000000', 38)} 3px, transparent 3px)`, backgroundSize: `${78 * u}px 100%`}} />
      <div style={{position: 'absolute', inset: 0, border: `${20 * u}px solid ${mixed(c.text, 10, '#000000')}`}} /><div style={{position: 'absolute', left: W * 0.2, right: W * 0.2, top: -30 * u, height: 90 * u, background: faint(c.primary, 34), filter: `blur(${50 * u}px)`}} /><i style={{position: 'absolute', height: H}} />
    </AbsoluteFill>
  );
};
const terminal: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const cell = 34 * u, cols = Math.floor(W / cell), rows = Math.floor(H / cell);
  return (
    <AbsoluteFill style={{background: `radial-gradient(80% 80% at 50% 50%, ${faint(c.primary, 10)}, transparent)`}}>
      <Svg W={W} H={H}><g fontFamily="monospace" fontSize={26 * u} fill={c.primary}>{many(Math.round(cols / 3)).map((k) => {
        const x = Math.floor(R(`t${k}`) * cols), head = Math.floor((s * (2 + R(`v${k}`) * 3) + R(`o${k}`) * 90) % (rows + 14));
        return many(10).map((j) => { const y = head - j; return y >= 0 && y < rows ? <text key={`${k}-${j}`} x={x * cell} y={(y + 1) * cell} opacity={0.2 * (1 - j / 10)}>{'01<>/=+*#:'[Math.floor(R(`g${x}${y}`) * 10)]}</text> : null; });
      })}</g></Svg>
    </AbsoluteFill>
  );
};
const blocks: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const w = 118 * u, h = w / 2;
  const cube = (i: number, j: number, key: string, ox: number, oy: number) => {
    const z = (Math.sin(s * 1.3 - Math.hypot(i - 3, j - 3) * 0.8) + 1.2) * 34 * u;
    const x = ox + ((i - j) * w) / 2, y = oy + ((i + j) * h) / 2 - z;
    return (
      <g key={key}><path d={`M${x} ${y}l${w / 2} ${h / 2}l${-w / 2} ${h / 2}l${-w / 2} ${-h / 2}Z`} fill={mixed(c.info, 24 + ((i + j) % 3) * 9, c.background)} />
        <path d={`M${x - w / 2} ${y + h / 2}l${w / 2} ${h / 2}v${260 * u}h${-w / 2}Z`} fill={mixed(c.primary, 44, c.background)} /><path d={`M${x + w / 2} ${y + h / 2}l${-w / 2} ${h / 2}v${260 * u}h${w / 2}Z`} fill={mixed(c.primary, 62, c.background)} /></g>
    );
  };
  const field = (ox: number, oy: number, n: number, k: string) => many(n * 2 - 1).flatMap((d) => many(n).filter((i) => d - i >= 0 && d - i < n).map((i) => cube(i, d - i, `${k}${i}-${d - i}`, ox, oy)));
  return <Svg W={W} H={H}>{field(W * 0.02, H - 150 * u, 5, 'a')}{field(W * 0.98, H - 210 * u, 5, 'b')}</Svg>;
};
const wire: Draw = ({W, H, u, s}) => {
  const c = useInks();
  const size = 250 * u, at = (a: number, b: number) => { const r = 1 + 0.42 * Math.cos(b); const p = [r * Math.cos(a), 0.42 * Math.sin(b), r * Math.sin(a)]; const q = s * 0.35; const x = p[0] * Math.cos(q) - p[1] * Math.sin(q), y = p[0] * Math.sin(q) + p[1] * Math.cos(q); const z = p[2] * Math.cos(0.9) - y * Math.sin(0.9), v = p[2] * Math.sin(0.9) + y * Math.cos(0.9); const d = 4 / (4 + z); return `${(W * 0.93 + x * size * d).toFixed(1)} ${(H * 0.2 + v * size * d).toFixed(1)}`; };
  const loop = (f: (k: number) => string, n: number) => many(n + 1).map((k) => `${k ? 'L' : 'M'}${f((k / n) * Math.PI * 2)}`).join('');
  return (
    <AbsoluteFill>
      <div style={{position: 'absolute', left: '-60%', right: '-60%', bottom: 0, height: '38%', transform: 'perspective(600px) rotateX(60deg)', transformOrigin: '50% 100%', backgroundImage: `linear-gradient(${faint(c.info, 30)} 2px, transparent 2px), linear-gradient(90deg, ${faint(c.info, 30)} 2px, transparent 2px)`, backgroundSize: `${80 * u}px ${80 * u}px`, backgroundPosition: `0 ${((s * 14) % 80) * u}px`, WebkitMaskImage: 'linear-gradient(transparent, #000)', maskImage: 'linear-gradient(transparent, #000)'}} />
      <Svg W={W} H={H}><g fill="none" stroke={faint(c.primary, 42)} strokeWidth={1.6 * u}>{many(22).map((i) => <path key={i} d={loop((b) => at((i / 22) * Math.PI * 2, b), 14)} />)}{many(9).map((i) => <path key={`r${i}`} d={loop((a) => at(a, (i / 9) * Math.PI * 2), 40)} />)}</g></Svg>
    </AbsoluteFill>
  );
};
const particles: Draw = ({W, H, u, s, since}) => {
  const c = useInks();
  const p = enter(since, 0, 40);
  return <Svg W={W} H={H}>{many(230).map((i) => {
    const a = R(`pa${i}`) * Math.PI * 2 + s * (0.05 + R(`ps${i}`) * 0.12), far = (0.42 + R(`pr${i}`) * 0.5) * (1.7 - p * 0.7);
    return <circle key={i} cx={W / 2 + Math.cos(a) * far * W * 0.62} cy={H / 2 + Math.sin(a) * far * H * 0.66} r={(1.6 + R(`pz${i}`) * 3.4) * u} fill={mixed(c.primary, R(`pc${i}`) * 100, c.info)} opacity={0.55} />;
  })}</Svg>;
};

const all: Record<string, Draw> = {own, grid: (p) => <Grid {...p} />, dots: (p) => <Grid {...p} dots />, lines: Lines, paper, desk, room, space, board, slate, graph, aurora, blobs, mesh, tunnel, rays, pixels, blueprint, tape, bold, studio, halftone, shapes, fans, station, terminal, blocks, wire, particles, ...SCENERY,
  ...Object.fromEntries(Object.keys(WORLDS).map((name) => [name, ((p) => <World name={name as keyof typeof WORLDS} {...p} />) as Draw]))};
/** Backgrounds with so much to see that words outside a card need a veil behind them. */
export const BUSY = new Set<string>([...Object.keys(WORLDS), 'map', 'globe', 'synth']);

/** `starts`: the first frame of every scene, for backgrounds that change with it. */
export const Background: React.FC<{starts?: number[]; turn?: number}> = ({starts = [], turn: from = 0}) => {
  const {width: W, height: H, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const Drawn = all[useParts().backdrop];
  if (!Drawn) return null;
  const now = Math.max(0, starts.filter((x) => x <= frame).length - 1), turn = from + now;
  return <AbsoluteFill><Drawn W={W} H={H} u={Math.min(W, H) / 1080} s={frame / fps} turn={turn} since={frame - (starts[now] ?? 0)} /></AbsoluteFill>;
};

const NOISE = (size: number, strong: number) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${size}' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 ${strong} 0'/></filter><rect width='220' height='220' filter='url(#n)'/></svg>`)}")`;
/** The texture over everything. */
export const Finish: React.FC = () => {
  const {finish} = useParts();
  const frame = useCurrentFrame();
  if (finish === 'none') return null;
  const hop = Math.floor(frame / 4);
  const style: React.CSSProperties = finish === 'grain' ? {backgroundImage: NOISE(0.8, 0.62), backgroundPosition: `${(hop * 73) % 220}px ${(hop * 41) % 220}px`, mixBlendMode: 'multiply', opacity: 0.2}
    : finish === 'film' ? {backgroundImage: NOISE(0.9, 0.5), backgroundPosition: `${(hop * 73) % 220}px ${(hop * 41) % 220}px`, mixBlendMode: 'overlay', opacity: 0.4}
    : finish === 'scan' ? {backgroundImage: 'repeating-linear-gradient(rgba(0,0,0,0.26) 0 2px, transparent 2px 5px)', opacity: 0.7}
    : {background: 'radial-gradient(120% 115% at 50% 48%, transparent 55%, rgba(0,0,0,0.34))'};
  return <AbsoluteFill style={{pointerEvents: 'none', ...style}} />;
};
