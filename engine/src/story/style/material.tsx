// What cards, bars, rings, counted things and lines are made of, for every material of styles.ts.
// Everything takes its colours from the theme, so any colour set works on any material.
import React from 'react';
import {random, useCurrentFrame} from 'remotion';
import {enter} from '../../lib/anim';
import {useTheme} from '../../lib/context';
import {inkOn, isDark} from '../../look';
import {cleanParts, type StyleParts} from '../../styles';
import type {Theme} from '../../theme';
import {alive, come, type From} from './motion';

export type Material = StyleParts['material'];
export const useParts = () => useTheme().parts ?? cleanParts;

export const mixed = (a: string, much: number, b: string) => `color-mix(in srgb, ${a} ${much}%, ${b})`;
export const faint = (c: string, much: number) => `color-mix(in srgb, ${c} ${much}%, transparent)`;
/** Paper a shade lighter than what it lies on. Text in the theme's text colour always reads on it. */
export const sheet = (t: Theme) => (isDark(t.colors.background) ? mixed(t.colors.text, 13, t.colors.background) : mixed('#FFFFFF', 72, t.colors.background));
const seeded = (seed: number | string) => (k: number | string) => random(`${seed}/${k}`);

/** An edge cut with scissors or torn by hand, the same one every time for the same seed. */
export const jagged = (seed: number | string, deep = 1.6, points = 9, sides = 'trbl') => {
  const r = seeded(seed);
  const at = (i: number) => (i / points) * 100;
  const cut = (side: string, i: number) => (sides.includes(side) ? r(side + i) * deep : 0);
  const list: string[] = [];
  for (let i = 0; i <= points; i++) list.push(`${at(i)}% ${cut('t', i) * 2.2}%`);
  for (let i = 1; i < 4; i++) list.push(`${100 - cut('r', i)}% ${i * 25}%`);
  for (let i = points; i >= 0; i--) list.push(`${at(i)}% ${100 - cut('b', i) * 2.2}%`);
  for (let i = 3; i > 0; i--) list.push(`${cut('l', i)}% ${i * 25}%`);
  return `polygon(${list.join(',')})`;
};

/** Filters for lines that should not look like a computer drew them. Put on the page once. */
export const Pens: React.FC = () => {
  const {material} = useParts();
  const frame = useCurrentFrame();
  if (material !== 'marker' && material !== 'chalk' && material !== 'toon') return null;
  // The line trembles a little, a new drawing every few frames.
  const seed = material === 'chalk' ? 3 : 1 + (Math.floor(frame / 8) % 3);
  return (
    <svg width={0} height={0} style={{position: 'absolute'}}>
      <filter id="ve-hand" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency={material === 'toon' ? 0.008 : 0.016} numOctaves={2} seed={seed} result="n" />
        <feDisplacementMap in="SourceGraphic" in2="n" scale={material === 'toon' ? 5 : 9} result="d" />
        {material === 'chalk' && <><feTurbulence type="fractalNoise" baseFrequency={0.55} numOctaves={2} seed={7} result="g" /><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.35" result="m" /><feComposite in="d" in2="m" operator="in" /></>}
      </filter>
    </svg>
  );
};
export const hand = (m: Material): React.CSSProperties => (m === 'marker' || m === 'chalk' ? {filter: 'url(#ve-hand)'} : {});

/** A border that is drawn, whatever the size of the box. */
export const Outline: React.FC<{at: number; color: string; width?: number; round?: string; long?: number; inset?: string; style?: React.CSSProperties}> = ({at, color, width = 0.07, round = '0.3em', long = 22, inset = '0', style}) => {
  const p = enter(useCurrentFrame(), at, long, (x) => x * x * (3 - 2 * x));
  return (
    <svg style={{position: 'absolute', inset, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none', ...style}}>
      <rect x="0" y="0" width="100%" height="100%" rx={round} fill="none" stroke={color} strokeWidth={`${width}em`} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} />
    </svg>
  );
};

export const PaperClip: React.FC<{color: string; style?: React.CSSProperties}> = ({color, style}) => (
  <svg viewBox="0 0 40 100" fill="none" stroke={color} strokeWidth={5.5} strokeLinecap="round" style={{position: 'absolute', width: '0.62em', height: '1.55em', overflow: 'visible', filter: 'drop-shadow(0.04em 0.06em 0.03em rgba(0,0,0,0.35))', ...style}}>
    <path d="M30 30V72a11 11 0 0 1-22 0V20a14 14 0 0 1 28 0v56a18 18 0 0 1-8 15M19 34v36" />
  </svg>
);
export const Tape: React.FC<{color: string; style?: React.CSSProperties; seed?: number | string}> = ({color, style, seed = 1}) => (
  <div style={{position: 'absolute', width: '2.1em', height: '0.66em', background: faint(color, 62), clipPath: `polygon(0 0,3% 25%,0 50%,3% 75%,0 100%,100% 100%,97% 75%,100% 50%,97% 25%,100% 0)`, transform: `rotate(${(random(`tape${seed}`) - 0.5) * 14}deg)`, ...style}} />
);

/** The colours exactly as chosen, for filled shapes. As text or a thin line some would be too pale (yellow on cream),
 *  so t.colors holds darker or lighter ones for those. */
export const inks = (t: Theme): Theme['colors'] => ({...t.colors, ...t.fills});
export const useInks = () => inks(useTheme());
const cycle = (t: Theme, i: number) => { const c = inks(t); return [c.primary, c.info, c.alt][((i % 3) + 3) % 3]; };
/** The hex a card is filled with when that decides what can be written on it. Null: close to the background. */
export const cardFill = (t: Theme, m: Material, on: boolean, i = 0): string | null => {
  if (m === 'type' || m === 'tube' || m === 'draft' || m === 'ascii' || m === 'glow' || m === 'marker' || m === 'chalk' || m === 'clipped' || m === 'tape' || m === 'deco' || m === 'glass') return null;
  if (m === 'hud' || m === 'hair' || m === 'wash') return null;
  if (m === 'brutal' || m === 'geo' || m === 'label') return cycle(t, i);
  if (m === 'panel') return on ? inks(t).primary : inks(t).info;
  return on ? inks(t).primary : null;
};
export const cardInk = (t: Theme, m: Material, on: boolean, i = 0) => {
  const f = cardFill(t, m, on, i);
  return f ? inkOn(f, t) : t.colors.text;
};

type CardProps = {at?: number; on?: boolean; i?: number; from?: From; seed?: number | string; pad?: string; accent?: string; style?: React.CSSProperties; children?: React.ReactNode; /** A wide, low card in a list. */ row?: boolean};
/** One card. `on`: it is the one being talked about. `accent`: a colour it stands for, such as a side of a comparison. */
export const Card: React.FC<CardProps> = ({at = 0, on = false, i = 0, from = 'up', seed = i, pad = '0.6em 0.8em', accent, style, children, row}) => {
  const t = useTheme();
  const {material: m, motion} = useParts();
  const frame = useCurrentFrame();
  const c = t.colors, r = seeded(`card${seed}`);
  const fill = cardFill(t, m, on, i), line = accent ?? (on ? c.primary : faint(c.text, 45));
  const tilt = (much: number) => `rotate(${((r('tilt') - 0.5) * 2 * much).toFixed(2)}deg)`;
  const move = come(motion, frame, at, from, 12, seed);
  const life = alive(motion, frame, seed);
  let box: React.CSSProperties = {}, behind: React.ReactNode = null, before: React.ReactNode = null, own = '';
  switch (m) {
    case 'cutout':
      own = tilt(1.3);
      behind = <div style={{position: 'absolute', inset: 0, filter: `drop-shadow(0.05em 0.09em 0 ${faint('#000000', 30)})`}}><div style={{position: 'absolute', inset: 0, background: fill ?? sheet(t), clipPath: jagged(seed)}} /></div>;
      if (accent) before = <div style={{position: 'absolute', left: '8%', top: '-0.22em', width: '34%', height: '0.42em', background: accent, clipPath: jagged(`${seed}a`, 4)}} />;
      break;
    case 'clipped':
      own = tilt(1.5);
      box = {background: `repeating-linear-gradient(${faint(c.info, 0)} 0 1.05em, ${faint(c.info, 22)} 1.05em calc(1.05em + 2px)), ${sheet(t)}`, boxShadow: `0 0.2em 0.5em ${faint('#000000', 38)}, 0 0.03em 0.06em ${faint('#000000', 40)}`, ...(on ? {outline: `0.07em solid ${c.primary}`, outlineOffset: '-0.16em'} : {})};
      before = i % 2 ? <Tape color={accent ?? c.alt} seed={seed} style={{top: '-0.34em', left: '50%', marginLeft: '-1.05em'}} /> : <PaperClip color={accent ?? mixed(c.text, 62, '#FFFFFF')} style={{top: '-0.62em', right: '0.7em', transform: `rotate(${(r('clip') - 0.5) * 16}deg)`}} />;
      break;
    case 'toon':
      box = {background: fill ?? sheet(t), border: `0.11em solid ${c.text}`, borderRadius: '0.75em', boxShadow: `0 0.17em 0 ${c.text}`, ...(accent ? {borderTop: `0.36em solid ${accent}`} : {})};
      break;
    case 'orb': {
      const ball = accent ?? cycle(t, i);
      box = {background: fill ?? mixed(c.text, 14, c.background), border: `0.06em solid ${on ? c.text : faint(c.text, 30)}`, borderRadius: '1.1em', ...(row ? {marginInlineStart: '1.1em', paddingInlineStart: '1.2em'} : {marginTop: '1.05em', paddingTop: '1.05em'})};
      before = (
        <div style={{position: 'absolute', width: '1.7em', height: '1.7em', marginLeft: '-0.85em', ...(row ? {insetInlineStart: 0, marginLeft: 0, marginInlineStart: '-0.85em', top: '50%', marginTop: '-0.85em'} : {left: '50%', top: '-0.95em'}), transform: `translateY(${(Math.sin(frame / 22 + i) * 0.05).toFixed(3)}em)`}}>
          <div style={{position: 'absolute', inset: 0, borderRadius: '50%', background: ball, boxShadow: `0 0 ${on ? 1.2 : 0.6}em ${faint(ball, 65)}`, overflow: 'hidden'}}><div style={{position: 'absolute', left: '36%', top: '-8%', width: '100%', height: '116%', borderRadius: '50%', background: faint('#000000', 18)}} /><div style={{position: 'absolute', left: '18%', top: '22%', width: '20%', height: '20%', borderRadius: '50%', background: faint('#FFFFFF', 35)}} /></div>
          {i % 2 === 0 && <div style={{position: 'absolute', left: '-26%', right: '-26%', top: '36%', height: '28%', border: `0.07em solid ${faint(c.text, 70)}`, borderRadius: '50%', transform: 'rotate(-16deg)', clipPath: 'inset(45% -20% -20% -20%)'}} />}
        </div>
      );
      break;
    }
    case 'marker': case 'chalk':
      behind = <>
        {on && <div style={{position: 'absolute', inset: '0.1em', opacity: enter(frame, at + 10, 10) * (m === 'chalk' ? 0.28 : 0.2), backgroundImage: `repeating-linear-gradient(-52deg, ${c.primary} 0 0.09em, transparent 0.09em 0.24em)`, ...hand(m)}} />}
        <Outline at={at} color={accent ?? (on ? c.primary : c.text)} width={0.08} round="0.35em" style={hand(m)} />
      </>;
      break;
    case 'glow':
      box = {background: `linear-gradient(160deg, ${faint(c.text, 15)}, ${faint(c.text, 5)})`, border: `0.035em solid ${on || accent ? line : faint(c.text, 24)}`, borderRadius: '0.6em', boxShadow: `0 0.5em 1.3em ${faint('#000000', 45)}, inset 0 0.05em 0 ${faint(c.text, 28)}${on ? `, 0 0 1em ${faint(c.primary, 55)}, inset 0 0 0.9em ${faint(c.primary, 22)}` : ''}`};
      break;
    case 'glass':
      box = {background: isDark(c.background) ? faint(c.text, on ? 24 : 12) : `rgba(255,255,255,${on ? 0.74 : 0.5})`, border: `0.04em solid ${isDark(c.background) ? faint(c.text, 45) : '#FFFFFF'}`, borderRadius: '0.8em', backdropFilter: 'blur(26px) saturate(1.4)', boxShadow: `0 0.35em 1.1em ${faint(c.text, 20)}`};
      if (on || accent) before = <div style={{position: 'absolute', left: '0.5em', right: '0.5em', bottom: '0.2em', height: '0.13em', borderRadius: 9, background: line}} />;
      break;
    case 'type':
      box = {borderTop: `0.12em solid ${accent ?? (on ? c.primary : c.text)}`, paddingLeft: 0, paddingRight: 0};
      break;
    case 'tube': {
      const glow = accent ?? (on ? c.primary : c.info);
      box = {border: `0.07em solid ${mixed(glow, 72, '#FFFFFF')}`, borderRadius: '0.55em', background: faint(c.background, 70), boxShadow: `0 0 0.28em ${glow}, 0 0 1.1em ${faint(glow, on ? 85 : 40)}, inset 0 0 0.28em ${faint(glow, 80)}, inset 0 0 1em ${faint(glow, 28)}`};
      break;
    }
    case 'ink':
      own = tilt(1);
      box = {background: fill ?? sheet(t), border: `0.1em solid ${c.text}`, boxShadow: `0.17em 0.17em 0 ${c.text}`};
      behind = <div style={{position: 'absolute', inset: 0, backgroundImage: `radial-gradient(${accent ?? c.primary} 32%, transparent 36%)`, backgroundSize: '0.24em 0.24em', opacity: on ? 0 : 0.34, WebkitMaskImage: 'linear-gradient(135deg, transparent 62%, #000)', maskImage: 'linear-gradient(135deg, transparent 62%, #000)'}} />;
      break;
    case 'pixel': {
      const edge = accent ?? (on ? c.text : faint(c.text, 70));
      box = {background: fill ?? mixed(c.text, 12, c.background), margin: '0.12em', boxShadow: `0 -0.12em 0 ${edge}, 0 0.12em 0 ${edge}, -0.12em 0 0 ${edge}, 0.12em 0 0 ${edge}, inset -0.12em -0.12em 0 ${faint('#000000', 28)}, inset 0.12em 0.12em 0 ${faint('#FFFFFF', 18)}`};
      break;
    }
    case 'draft':
      box = {background: faint(c.text, on ? 12 : 5)};
      behind = <Outline at={at} color={line} width={on ? 0.06 : 0.04} round="0" long={26} />;
      before = <>
        {([[0, 0], [1, 0], [0, 1], [1, 1]] as const).map(([x, y]) => <div key={`${x}${y}`} style={{position: 'absolute', [x ? 'right' : 'left']: '-0.22em', [y ? 'bottom' : 'top']: '-0.22em', width: '0.44em', height: '0.44em', background: `linear-gradient(${accent ?? c.primary},${accent ?? c.primary}) center / 100% 0.05em no-repeat, linear-gradient(${accent ?? c.primary},${accent ?? c.primary}) center / 0.05em 100% no-repeat`, opacity: enter(frame, at + 14, 6)}} />)}
      </>;
      break;
    case 'tape':
      box = {background: faint(c.text, on ? 18 : 9), borderLeft: `0.16em solid ${accent ?? (on ? c.primary : c.info)}`, boxShadow: `-0.07em 0 0 ${faint(c.info, 70)}, 0.07em 0 0 ${faint(c.primary, 70)}`};
      break;
    case 'brutal':
      own = tilt(0.8);
      box = {background: fill!, border: `0.11em solid ${c.text}`, boxShadow: `${on ? 0.3 : 0.18}em ${on ? 0.3 : 0.18}em 0 ${c.text}`};
      break;
    case 'clay':
      box = {background: fill ?? sheet(t), borderRadius: '1em', boxShadow: `inset 0.13em 0.15em 0.28em ${faint('#FFFFFF', 65)}, inset -0.14em -0.19em 0.36em ${faint('#000000', 17)}, 0 0.42em 0.6em -0.12em ${faint(c.text, 34)}`, ...(accent ? {borderTop: `0.34em solid ${accent}`} : {})};
      break;
    case 'dots':
      box = {background: fill ?? sheet(t), borderBottom: `0.14em solid ${accent ?? c.text}`};
      behind = on ? null : <div style={{position: 'absolute', inset: 0, backgroundImage: `radial-gradient(${accent ?? c.info} 38%, transparent 42%)`, backgroundSize: '0.3em 0.3em', opacity: 0.45, WebkitMaskImage: 'linear-gradient(120deg, transparent 70%, #000)', maskImage: 'linear-gradient(120deg, transparent 70%, #000)'}} />;
      break;
    case 'geo':
      box = {background: fill!, borderRadius: i % 2 ? '0 0 0 1.5em' : '0 1.5em 0 0', outline: on ? `0.1em solid ${c.text}` : undefined, outlineOffset: '0.12em'};
      break;
    case 'deco':
      box = {border: `0.05em solid ${line === faint(c.text, 45) ? c.primary : line}`, outline: `0.025em solid ${faint(c.primary, 70)}`, outlineOffset: '0.13em', margin: '0.16em', background: on ? faint(c.primary, 20) : mixed(c.text, 5, c.background)};
      before = <><i style={gem(c.primary, {left: '-0.17em', top: '50%'})} /><i style={gem(c.primary, {right: '-0.17em', top: '50%'})} /></>;
      break;
    case 'tile':
      box = {background: `linear-gradient(${mixed(c.text, 15, c.background)} 0 49%, ${mixed(c.text, 8, c.background)} 51% 100%)`, borderRadius: '0.2em', boxShadow: `0 0.12em 0.25em ${faint('#000000', 60)}, inset 0 0.03em 0 ${faint(c.text, 22)}`, ...(on || accent ? {borderLeft: `0.18em solid ${line}`} : {})};
      if (on && fill) box.background = `linear-gradient(${fill} 0 49%, ${mixed(fill, 86, '#000000')} 51% 100%)`;
      break;
    case 'ascii':
      box = {border: `0.06em dashed ${line}`, background: on ? faint(c.primary, 14) : c.background};
      before = <>{([['left', 'top'], ['right', 'top'], ['left', 'bottom'], ['right', 'bottom']] as const).map(([x, y]) => <span key={x + y} style={{position: 'absolute', [x]: '-0.32em', [y]: '-0.66em', lineHeight: 1.2, fontFamily: 'monospace', color: line === faint(c.text, 45) ? c.muted : line, background: c.background}}>+</span>)}</>;
      break;
    case 'iso': {
      const face = fill ?? sheet(t);
      box = {background: face, marginRight: '0.3em', marginBottom: '0.3em', boxShadow: Array.from({length: 8}, (_, k) => `${(k + 1) * 0.05}em ${(k + 1) * 0.05}em 0 ${mixed(accent ?? (on ? c.primary : c.info), 78, '#000000')}`).join(', ')};
      break;
    }
    case 'hud':
      box = {background: faint(mixed(c.background, 70, '#000000'), on ? 90 : 74), border: `0.04em solid ${faint(c.text, 34)}`, borderInlineStart: `0.2em solid ${line === faint(c.text, 45) ? c.info : line}`, borderRadius: '0.12em', boxShadow: `0 0.2em 0.6em ${faint('#000000', 50)}`};
      break;
    case 'panel':
      box = {background: `linear-gradient(${faint('#FFFFFF', 42)} 0, ${faint('#FFFFFF', 10)} 46%, ${faint('#000000', 12)} 50%, transparent), ${fill}`, border: `0.07em solid ${mixed(accent ?? fill!, 35, '#FFFFFF')}`, borderRadius: '0.5em', boxShadow: `0 0.2em 0.5em ${faint('#000000', 45)}`};
      break;
    case 'sticker':
      own = tilt(1.1);
      box = {background: fill ?? sheet(t), border: '0.13em solid #FFFFFF', outline: `0.045em solid ${faint('#000000', 26)}`, borderRadius: '0.6em', boxShadow: `0 0.22em 0.4em ${faint('#000000', 38)}`, ...(accent ? {borderTop: `0.36em solid ${accent}`} : {})};
      break;
    case 'app':
      box = {background: fill ?? sheet(t), borderRadius: '0.75em', boxShadow: `0 0.04em 0.1em ${faint('#000000', 22)}, 0 0.3em 0.9em ${faint('#000000', 20)}`, ...(accent ? {borderTop: `0.2em solid ${accent}`} : {})};
      break;
    case 'label':
      box = {background: fill!, borderRadius: '0.28em', ...(on ? {outline: '0.07em solid #FFFFFF', outlineOffset: '0.1em'} : {}), ...(row ? {marginInlineStart: '0.9em'} : {marginTop: '0.7em'})};
      before = row ? <><i style={{position: 'absolute', insetInlineStart: '-0.7em', top: '50%', width: '0.7em', height: '0.06em', background: c.text}} /><i style={{position: 'absolute', insetInlineStart: '-0.95em', top: '50%', marginTop: '-0.14em', width: '0.3em', height: '0.3em', borderRadius: '50%', background: c.text}} /></> : <><i style={{position: 'absolute', left: '50%', top: '-0.55em', height: '0.55em', width: '0.06em', background: c.text}} /><i style={{position: 'absolute', left: '50%', marginLeft: '-0.12em', top: '-0.75em', width: '0.3em', height: '0.3em', borderRadius: '50%', background: c.text}} /></>;
      break;
    case 'hair':
      box = {borderTop: `0.04em solid ${accent ?? faint(c.text, on ? 100 : 42)}`, paddingLeft: 0, paddingRight: 0};
      if (on) before = <i style={{position: 'absolute', insetInlineStart: 0, top: '-0.13em', width: '0.24em', height: '0.24em', borderRadius: '50%', background: accent ?? c.primary}} />;
      break;
    case 'wash': {
      const tint = accent ?? (on ? c.primary : c.info);
      behind = <><div style={{position: 'absolute', inset: '-0.2em -0.3em', borderRadius: '46% 54% 48% 52% / 58% 44% 56% 42%', background: faint(tint, on ? 22 : 13), filter: 'blur(0.1em)'}} /><div style={{position: 'absolute', inset: '0 0.1em', borderRadius: '52% 48% 55% 45% / 44% 58% 42% 56%', background: faint(tint, 13), boxShadow: `inset 0 0 0.5em ${faint(tint, 30)}`}} /></>;
      break;
    }
    default:
      box = {background: fill ?? mixed(c.text, 9, c.background), borderRadius: '0.42em', ...(accent ? {borderTop: `0.14em solid ${accent}`} : {})};
  }
  return (
    <div style={{...(style?.flex !== undefined ? {flex: style.flex, width: style.width, minWidth: style.minWidth, alignSelf: style.alignSelf} : {width: style?.width, maxWidth: style?.maxWidth}), display: 'flex', ...move}}>
      <div style={{position: 'relative', padding: pad, flex: '1 1 auto', minWidth: 0, boxSizing: 'border-box', ...style, width: undefined, maxWidth: undefined, ...box, transform: [own, life].filter(Boolean).join(' ') || undefined}}>
        <div className="ve-loose" style={{display: 'contents'}}>{behind}{before}</div>
        <div style={{position: 'relative', display: style?.display ?? 'block', flexDirection: style?.flexDirection, alignItems: style?.alignItems, gap: style?.gap, alignContent: style?.alignContent, height: style?.display === 'grid' ? '100%' : undefined, gridTemplateColumns: style?.gridTemplateColumns, minWidth: 0}}>{children}</div>
      </div>
    </div>
  );
};
const gem = (color: string, at: React.CSSProperties): React.CSSProperties => ({position: 'absolute', width: '0.3em', height: '0.3em', marginTop: '-0.15em', background: color, transform: 'rotate(45deg)', ...at});

/** The small thing in front of a list line. `p`: how far it has come in. */
export const Bullet: React.FC<{n: number; on: boolean; p: number; style: 'numbers' | 'checks'}> = ({n, on, p, style}) => {
  const t = useTheme();
  const {material: m} = useParts();
  const c = t.colors;
  const solid = m === 'flat' || m === 'cutout' || m === 'toon' || m === 'orb' || m === 'ink' || m === 'pixel' || m === 'brutal' || m === 'clay' || m === 'dots' || m === 'geo' || m === 'iso' || m === 'tile' || m === 'sticker' || m === 'app';
  const bg = solid ? (on ? c.primary : m === 'flat' || m === 'tile' ? mixed(c.text, 14, c.background) : m === 'orb' ? cycle(t, n) : c.info) : 'transparent';
  const ink = bg.startsWith('#') ? inkOn(bg, t) : on ? c.primary : c.text;
  const shape: React.CSSProperties = ({
    flat: {borderRadius: style === 'numbers' ? '0.35em' : '50%'}, cutout: {clipPath: jagged(`b${n}`, 7, 4), transform: `rotate(${(random(`bu${n}`) - 0.5) * 14}deg)`}, clipped: {border: `0.09em solid ${on ? c.primary : c.text}`, borderRadius: '50%', transform: 'rotate(-8deg)'},
    toon: {border: `0.1em solid ${c.text}`, borderRadius: '50%'}, orb: {borderRadius: '50%', boxShadow: `0 0 0.6em ${faint(on ? c.primary : cycle(t, n), 70)}`}, ink: {border: `0.1em solid ${c.text}`, transform: 'rotate(-6deg)', boxShadow: `0.09em 0.09em 0 ${c.text}`},
    pixel: {boxShadow: `inset -0.12em -0.12em 0 ${faint('#000000', 30)}`}, brutal: {border: `0.1em solid ${c.text}`, boxShadow: `0.1em 0.1em 0 ${c.text}`}, clay: {borderRadius: '50%', boxShadow: `inset 0.08em 0.1em 0.16em ${faint('#FFFFFF', 60)}, inset -0.08em -0.1em 0.2em ${faint('#000000', 25)}`},
    tube: {border: `0.07em solid ${on ? c.primary : c.info}`, borderRadius: '50%', boxShadow: `0 0 0.5em ${on ? c.primary : c.info}`}, glow: {border: `0.04em solid ${faint(c.text, 40)}`, borderRadius: '50%', boxShadow: on ? `0 0 0.8em ${c.primary}` : undefined}, glass: {background: 'rgba(255,255,255,0.4)', borderRadius: '0.45em', border: '0.04em solid rgba(255,255,255,0.8)'},
    deco: {border: `0.05em solid ${c.primary}`, transform: 'rotate(45deg)'}, geo: {borderRadius: n % 3 === 0 ? '50%' : n % 3 === 1 ? 0 : '0 100% 0 0'}, dots: {borderRadius: '50%'}, iso: {boxShadow: `0.1em 0.1em 0 ${mixed(on ? c.primary : c.info, 70, '#000000')}`}, tile: {borderRadius: '0.12em'}, sticker: {borderRadius: '50%', border: '0.1em solid #FFFFFF', boxSizing: 'border-box'}, app: {borderRadius: '50%'}, hud: {border: `0.06em solid ${on ? c.primary : c.info}`}, panel: {background: faint('#FFFFFF', 24), borderRadius: '50%', color: 'inherit'}, label: {background: faint('#FFFFFF', 26), borderRadius: '0.25em', color: 'inherit'},
    wash: {background: faint(on ? c.primary : c.info, 26), borderRadius: '46% 54% 48% 52% / 58% 44% 56% 42%'},
  } as Record<string, React.CSSProperties>)[m] ?? {};
  const bare = m === 'type' || m === 'ascii' || m === 'draft' || m === 'tape' || m === 'hair';
  const turned = m === 'deco' ? 'rotate(-45deg)' : undefined;
  return (
    <div style={{flex: 'none', minWidth: '1.5em', width: bare ? undefined : '1.5em', height: '1.5em', boxSizing: 'border-box', position: 'relative', display: 'grid', placeItems: 'center', background: bg, color: ink, ...shape}}>
      {(m === 'marker' || m === 'chalk') && <svg viewBox="0 0 40 40" style={{position: 'absolute', inset: '-0.08em', overflow: 'visible', ...hand(m)}} fill="none" stroke={on ? c.primary : c.text} strokeWidth={2.6} strokeLinecap="round"><path d="M30 6C16-2 2 8 3 21s16 19 27 12S40 10 24 4" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} /></svg>}
      {style === 'numbers'
        ? <span style={{fontFamily: `'${t.fonts.display}', sans-serif`, fontWeight: 700, fontSize: bare ? '1em' : m === 'pixel' ? '0.6em' : '0.72em', lineHeight: 1, transform: turned, whiteSpace: 'nowrap'}}>{m === 'ascii' ? `[${n + 1}]` : m === 'draft' || m === 'tape' || m === 'type' || m === 'hair' ? String(n + 1).padStart(2, '0') : n + 1}</span>
        : <svg viewBox="0 0 20 20" width="0.9em" height="0.9em" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" style={{transform: turned}}><path d="m4.5 10.5 3.7 3.7L15.5 6.5" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - p} /></svg>}
    </div>
  );
};

/** One bar of a chart, growing from the left. `go` 0 to 1. */
export const Bar: React.FC<{color: string; go: number; share: number; seed: number}> = ({color, go, share, seed}) => {
  const t = useTheme();
  const {material: m} = useParts();
  const c = t.colors;
  const width = `${Math.max(1.5, share * 100)}%`;
  if (m === 'marker' || m === 'chalk') return (
    <div style={{height: '1.35em', width, position: 'relative', clipPath: `inset(-20% ${((1 - go) * 104 - 4).toFixed(1)}% -20% -4%)`, ...hand(m)}}>
      <div style={{position: 'absolute', inset: 0, backgroundImage: `repeating-linear-gradient(-58deg, ${color} 0 0.1em, transparent 0.1em 0.23em)`}} /><div style={{position: 'absolute', inset: 0, border: `0.08em solid ${color}`, borderRadius: '0.12em'}} />
    </div>
  );
  if (m === 'iso') {
    const d = '0.4em';
    return (
      <div style={{height: '1.5em', width: `calc(${width} * ${go.toFixed(3)})`, minWidth: '0.5em', position: 'relative', marginTop: '0.2em'}}>
        <div style={{position: 'absolute', left: 0, right: d, top: d, bottom: 0, background: color}} />
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: d, background: mixed(color, 66, '#FFFFFF'), clipPath: `polygon(${d} 0, 100% 0, calc(100% - ${d}) 100%, 0 100%)`}} />
        <div style={{position: 'absolute', right: 0, width: d, top: 0, bottom: 0, background: mixed(color, 66, '#000000'), clipPath: `polygon(0 ${d}, 100% 0, 100% calc(100% - ${d}), 0 100%)`}} />
      </div>
    );
  }
  const step = m === 'ascii' ? Math.ceil(go * 24) / 24 : m === 'pixel' ? Math.ceil(go * 16) / 16 : m === 'cutout' ? Math.ceil(go * 7) / 7 : go;
  const skin: React.CSSProperties = ({
    cutout: {background: color, clipPath: jagged(`bar${seed}`, 1.2)}, clipped: {background: `repeating-linear-gradient(90deg, ${faint('#FFFFFF', 22)} 0 0.05em, transparent 0.05em 0.5em), ${color}`, boxShadow: `0 0.1em 0.2em ${faint('#000000', 35)}`},
    toon: {background: `linear-gradient(${faint('#FFFFFF', 30)} 0 26%, transparent 26%), ${color}`, border: `0.1em solid ${c.text}`, borderRadius: 99, boxSizing: 'border-box'}, orb: {background: `linear-gradient(90deg, ${faint(color, 35)}, ${color})`, borderRadius: 99, boxShadow: `0 0 0.7em ${faint(color, 60)}`},
    glow: {background: `linear-gradient(90deg, ${faint(color, 18)}, ${color})`, borderRadius: '0.3em', boxShadow: `0 0 0.8em ${faint(color, 50)}, inset 0 0.05em 0 ${faint('#FFFFFF', 45)}`}, glass: {background: `linear-gradient(${faint('#FFFFFF', 38)}, transparent 55%), ${color}`, borderRadius: '0.5em', border: '0.04em solid rgba(255,255,255,0.8)'},
    type: {background: color}, tube: {border: `0.08em solid ${mixed(color, 70, '#FFFFFF')}`, borderRadius: 99, boxSizing: 'border-box', boxShadow: `0 0 0.6em ${color}, inset 0 0 0.6em ${faint(color, 80)}`}, ink: {background: `radial-gradient(${faint('#000000', 28)} 30%, transparent 34%) 0 0 / 0.26em 0.26em, ${color}`, border: `0.09em solid ${c.text}`, boxSizing: 'border-box'},
    pixel: {background: `repeating-linear-gradient(90deg, ${color} 0 0.42em, ${faint(color, 55)} 0.42em 0.5em)`, boxShadow: `inset 0 -0.2em 0 ${faint('#000000', 28)}`}, draft: {border: `0.05em solid ${color}`, boxSizing: 'border-box', backgroundImage: `repeating-linear-gradient(-45deg, ${faint(color, 55)} 0 0.04em, transparent 0.04em 0.24em)`},
    tape: {background: `repeating-linear-gradient(${color} 0 0.12em, ${faint(color, 55)} 0.12em 0.18em)`, boxShadow: `-0.1em 0 0 ${faint(c.info, 80)}, 0.1em 0 0 ${faint(c.alt, 80)}`}, brutal: {background: color, border: `0.1em solid ${c.text}`, boxSizing: 'border-box', boxShadow: `0.12em 0.12em 0 ${c.text}`},
    clay: {background: color, borderRadius: 99, boxShadow: `inset 0.1em 0.14em 0.22em ${faint('#FFFFFF', 55)}, inset -0.1em -0.16em 0.26em ${faint('#000000', 24)}, 0 0.2em 0.25em ${faint(c.text, 25)}`}, dots: {background: `linear-gradient(90deg, ${color} 35%, transparent 100%), radial-gradient(${color} 46%, transparent 50%) 0 0 / 0.28em 0.28em`},
    hud: {background: color, boxShadow: `inset 0 0 0 0.06em ${faint('#000000', 55)}, 0 0 0.5em ${faint(color, 45)}`}, panel: {background: `linear-gradient(${faint('#FFFFFF', 55)}, transparent 52%), ${color}`, borderRadius: 99, border: `0.07em solid ${mixed(color, 35, '#FFFFFF')}`, boxSizing: 'border-box'}, sticker: {background: color, borderRadius: '0.35em', border: '0.1em solid #FFFFFF', boxSizing: 'border-box', boxShadow: `0 0.12em 0.25em ${faint('#000000', 36)}`},
    app: {background: color, borderRadius: '0.35em'}, label: {background: color, borderRadius: '0.2em'}, hair: {height: '0.12em', marginTop: '0.6em', background: color}, wash: {background: `linear-gradient(90deg, ${faint(color, 42)}, ${faint(color, 78)} 92%, ${color})`, borderRadius: '0.2em 0.5em 0.35em 0.3em', filter: 'blur(0.02em)'},
    ascii: {background: `repeating-linear-gradient(90deg, ${color} 0 0.5em, transparent 0.5em 0.6em)`}, geo: {background: color, borderRadius: '0 0.675em 0.675em 0'}, deco: {background: `repeating-linear-gradient(${color} 0 0.16em, transparent 0.16em 0.22em)`}, tile: {background: `repeating-linear-gradient(90deg, transparent 0 0.62em, ${c.background} 0.62em 0.7em), linear-gradient(${color} 0 47%, ${mixed(color, 70, '#000000')} 47% 53%, ${color} 53%)`, borderRadius: '0.1em'},
  } as Record<string, React.CSSProperties>)[m] ?? {background: color, borderRadius: '0.12em'};
  // Rounded and bordered bars grow in width, so their ends are never squashed.
  return <div style={{height: '1.35em', width: `calc(${width} * ${step.toFixed(3)})`, ...skin, opacity: step > 0 ? 1 : 0}} />;
};

/** How a ring is drawn: a line of this width, in pieces, or a filled pie. */
export const ring = (m: Material): {kind: 'ring' | 'pie' | 'parts'; thick: number; parts: number} =>
  m === 'cutout' || m === 'clipped' || m === 'ink' || m === 'geo' || m === 'brutal' || m === 'dots' || m === 'sticker' ? {kind: 'pie', thick: 1, parts: 0}
    : m === 'pixel' || m === 'ascii' || m === 'tape' || m === 'tile' ? {kind: 'parts', thick: 0.34, parts: 20}
    : {kind: 'ring', thick: m === 'draft' || m === 'deco' || m === 'type' ? 0.12 : m === 'hair' ? 0.03 : m === 'tube' ? 0.09 : m === 'clay' || m === 'toon' ? 0.36 : m === 'marker' || m === 'chalk' ? 0.16 : 0.24, parts: 0};

/** One of the counted things. `p`: how far it is filled. */
export const Unit: React.FC<{p: number; i: number}> = ({p, i}) => {
  const t = useTheme();
  const {material: m} = useParts();
  const c = t.colors, main = c.primary, quiet = mixed(c.text, 16, c.background);
  const shape = m === 'toon' || m === 'ink' || m === 'clipped' || m === 'marker' || m === 'chalk' || m === 'glass' || m === 'sticker' || m === 'panel' || m === 'app' ? 'person' : m === 'pixel' ? 'heart' : m === 'cutout' || m === 'ascii' || m === 'tape' || m === 'draft' || m === 'brutal' || m === 'tile' || m === 'iso' ? 'box' : m === 'deco' ? 'gem' : m === 'geo' ? ['round', 'box', 'half'][i % 3] : 'round';
  const path = {
    person: 'M50 8a17 17 0 1 1 0 34 17 17 0 0 1 0-34ZM18 92V70a22 22 0 0 1 22-22h20a22 22 0 0 1 22 22v22Z', heart: 'M20 10h20v10h20V10h20v10h10v30H80v10H70v10H60v10H40V70H30V60H20V50H10V20h10Z',
    box: 'M12 12h76v76H12Z', gem: 'M50 4 92 50 50 96 8 50Z', half: 'M10 70a40 40 0 0 1 80 0Z', round: 'M50 8a42 42 0 1 1 0 84 42 42 0 0 1 0-84Z',
  }[shape]!;
  const outlined = m === 'toon' || m === 'ink' || m === 'brutal' || m === 'marker' || m === 'chalk' || m === 'draft' || m === 'tube' || m === 'clipped';
  const line = m === 'draft' || m === 'tube' ? (p > 0 ? main : faint(c.text, 45)) : c.text;
  const glow = m === 'tube' || m === 'glow' || m === 'orb' ? {filter: p > 0 ? `drop-shadow(0 0 8px ${main})` : undefined} : hand(m);
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" style={{overflow: 'visible', ...glow}}>
      <path d={path} fill={m === 'tube' || m === 'draft' ? 'none' : quiet} stroke={outlined ? line : 'none'} strokeWidth={6} strokeLinejoin="round" />
      <g style={{transformOrigin: '50px 50px', transform: `scale(${p})`}}><path d={path} fill={m === 'tube' ? faint(main, 40) : m === 'draft' ? faint(main, 55) : main} stroke={outlined ? line : 'none'} strokeWidth={6} strokeLinejoin="round" /></g>
      {m === 'iso' && <path d="M12 12 24 2h76L88 12ZM88 12 100 2v76L88 88Z" fill={faint('#000000', 22)} />}
    </svg>
  );
};

/** An arrow between two things. `p`: how far it is drawn. */
export const Link: React.FC<{p: number; down: boolean; small?: boolean}> = ({p, down, small}) => {
  const t = useTheme();
  const {material: m} = useParts();
  const c = t.colors;
  const box: React.CSSProperties = {flex: 'none', width: down ? '1.1em' : small ? '0.8em' : '1.2em', height: down ? '0.7em' : undefined, transform: down ? 'rotate(90deg)' : undefined, overflow: 'visible'};
  if (m === 'ascii') return <span style={{fontFamily: 'monospace', color: c.primary, whiteSpace: 'nowrap', display: 'inline-block', transform: down ? 'rotate(90deg)' : undefined, clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`, fontSize: '0.8em'}}>{'-->'}</span>;
  if (m === 'clipped') return (
    <svg viewBox="0 0 60 30" style={box} fill="none" stroke={c.primary} strokeWidth={3.5} strokeLinecap="round"><path d="M-8 10Q30 34 68 10" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} />{[-8, 68].map((x, k) => <circle key={x} cx={x} cy={9} r={6} fill={c.primary} stroke={faint('#000000', 30)} strokeWidth={1.5} opacity={k ? (p > 0.9 ? 1 : 0) : p > 0 ? 1 : 0} />)}</svg>
  );
  if (m === 'toon' || m === 'ink' || m === 'brutal' || m === 'clay' || m === 'cutout' || m === 'geo' || m === 'iso' || m === 'pixel' || m === 'dots' || m === 'sticker' || m === 'panel') {
    const d = m === 'pixel' ? 'M2 10H34V2h8v6h8v4h8v6h-8v4h-8v6h-8v-8H2Z' : m === 'geo' ? 'M16 0 46 15 16 30Z' : 'M2 9H34V0L58 15 34 30V21H2Z';
    return <svg viewBox="0 0 60 30" style={{...box, transform: `${box.transform ?? ''} scale(${p})`}}><path d={d} fill={c.primary} stroke={m === 'toon' || m === 'ink' || m === 'brutal' ? c.text : 'none'} strokeWidth={3.4} strokeLinejoin="round" /></svg>;
  }
  return (
    <svg viewBox="0 0 60 30" style={{...box, ...hand(m), ...(m === 'tube' || m === 'glow' || m === 'orb' ? {filter: `drop-shadow(0 0 6px ${c.primary})`} : {})}} fill="none" stroke={c.primary} strokeWidth={m === 'draft' || m === 'deco' || m === 'hair' ? 3 : 6} strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 15H56M42 3l15 12-15 12" pathLength={1} strokeDasharray={m === 'orb' ? '0.04 0.05' : 1} strokeDashoffset={m === 'orb' ? 0 : 1 - p} opacity={m === 'orb' ? p : p > 0 ? 1 : 0} />
    </svg>
  );
};

/** How Claude's own drawings are coloured in, so they belong to the style. */
export const drawn = (t: Theme, m: Material, fill: string, stroke: string, width: number): React.SVGProps<SVGPathElement> => {
  const c = t.colors, has = fill !== 'none';
  switch (m) {
    case 'toon': case 'ink': case 'brutal': return has && stroke === 'none' ? {fill, stroke: c.text, strokeWidth: 9} : {fill, stroke, strokeWidth: Math.max(9, width)};
    case 'marker': case 'chalk': return has ? {fill, fillOpacity: 0.26, stroke: stroke === 'none' ? fill : stroke, strokeWidth: 8} : {fill, stroke, strokeWidth: width};
    case 'draft': return has ? {fill, fillOpacity: 0.16, stroke: stroke === 'none' ? fill : stroke, strokeWidth: 4} : {fill, stroke, strokeWidth: Math.min(5, width)};
    case 'tube': return has ? {fill, fillOpacity: 0.14, stroke: stroke === 'none' ? fill : stroke, strokeWidth: 7} : {fill, stroke, strokeWidth: 7};
    case 'ascii': return has ? {fill, fillOpacity: 0.14, stroke: stroke === 'none' ? fill : stroke, strokeWidth: 6, strokeDasharray: '16 9'} : {fill, stroke, strokeWidth: 6};
    case 'deco': return has ? {fill, fillOpacity: 0.85, stroke: c.primary, strokeWidth: 4} : {fill, stroke, strokeWidth: Math.min(6, width)};
    case 'hair': return has ? {fill, fillOpacity: 0.1, stroke: stroke === 'none' ? fill : stroke, strokeWidth: 4} : {fill, stroke, strokeWidth: Math.min(4, width)};
    case 'wash': return has ? {fill, fillOpacity: 0.5, stroke: fill, strokeOpacity: 0.5, strokeWidth: 5} : {fill, stroke, strokeWidth: width};
    default: return {fill, stroke, strokeWidth: width};
  }
};
/** What is done to a whole drawing. */
export const coat = (t: Theme, m: Material): React.CSSProperties => {
  const c = t.colors;
  const shade = (x: string) => ({filter: x});
  switch (m) {
    case 'cutout': return shade(`drop-shadow(0 0 0 ${sheet(t)}) drop-shadow(5px 0 0 #FFFFFF) drop-shadow(-5px 0 0 #FFFFFF) drop-shadow(0 5px 0 #FFFFFF) drop-shadow(0 -5px 0 #FFFFFF) drop-shadow(6px 9px 0 ${faint('#000000', 28)})`);
    case 'clipped': return shade(`drop-shadow(4px 9px 7px ${faint('#000000', 40)})`);
    case 'marker': case 'chalk': return hand(m);
    case 'tube': return shade(`drop-shadow(0 0 5px ${c.primary}) drop-shadow(0 0 18px ${faint(c.info, 70)})`);
    case 'glow': case 'orb': return shade(`drop-shadow(0 0 14px ${faint(c.primary, 60)})`);
    case 'sticker': return shade(`drop-shadow(6px 0 0 #FFFFFF) drop-shadow(-6px 0 0 #FFFFFF) drop-shadow(0 6px 0 #FFFFFF) drop-shadow(0 -6px 0 #FFFFFF) drop-shadow(0 8px 8px ${faint('#000000', 34)})`);
    case 'clay': return shade(`drop-shadow(0 12px 10px ${faint(c.text, 30)})`);
    case 'brutal': return shade(`drop-shadow(10px 10px 0 ${c.text})`);
    case 'ink': return shade(`drop-shadow(7px 7px 0 ${faint(c.text, 80)})`);
    case 'iso': return shade(`drop-shadow(3px 3px 0 ${mixed(c.info, 70, '#000000')}) drop-shadow(5px 5px 0 ${mixed(c.info, 70, '#000000')})`);
    case 'tape': return shade(`drop-shadow(-5px 0 0 ${faint(c.info, 60)}) drop-shadow(5px 0 0 ${faint(c.primary, 60)})`);
    default: return {};
  }
};
