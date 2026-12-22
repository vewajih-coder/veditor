// What every scene is built with: the part of the frame it may use, text that always fits, and calm entrances.
import React, {createContext, useContext, useLayoutEffect, useRef} from 'react';
import {random, useCurrentFrame, useVideoConfig} from 'remotion';
import {URDU_FONTS, spelled} from '../fonts';
import {easeInOut, enter} from '../lib/anim';
import {useTheme} from '../lib/context';
import type {Theme} from '../theme';
import {useBox, type Box} from './box';
import {faint, hand, useParts, type Material} from './style/material';
import {come, perLetter, type From, type Motion} from './style/motion';
import {isUrdu} from './words';

export {BoxProvider, sceneBox, useBox, useShape, type Box} from './box';

/** Colour names the planner uses. */
export const paint = (t: Theme, name: string | undefined, fallback = 'none'): string => {
  const c = t.colors;
  const all: Record<string, string> = {primary: c.primary, secondary: c.info, tertiary: c.alt, text: c.text, muted: c.muted, panel: raised(t), background: c.background, negative: c.negative, none: 'none'};
  return all[name ?? fallback] ?? all[fallback] ?? 'none';
};

/** A surface a little away from the background, on light and dark looks. */
export const raised = (t: Theme, much = 9) => `color-mix(in srgb, ${t.colors.text} ${much}%, ${t.colors.background})`;
export const hairline = (t: Theme) => `color-mix(in srgb, ${t.colors.text} 22%, ${t.colors.background})`;

/** Fonts that exist in one weight. Asked for bold, the browser smears them. */
const ONE_WEIGHT = new Set(['Bebas Neue', 'Permanent Marker', 'Instrument Serif', 'Archivo Black', 'Special Elite', 'Patrick Hand', 'Righteous', 'Bangers', 'Press Start 2P', 'VT323', 'Anton', 'Limelight'].map(spelled));
export type Kind = 'title' | 'display' | 'body';
/** Font of a text. Urdu joins and stacks its letters, so it gets its own font, no bold, no spacing and taller lines. */
export const face = (t: Theme, text: string, kind: Kind, weight?: number): React.CSSProperties =>
  isUrdu(text)
    ? {fontFamily: URDU_FONTS, fontWeight: 400, lineHeight: 2, direction: 'rtl', letterSpacing: 'normal', textTransform: 'none'}
    : {fontFamily: `'${t.fonts[kind]}', sans-serif`, textWrap: 'balance', fontWeight: ONE_WEIGHT.has(t.fonts[kind]) ? 400 : weight ?? (kind === 'body' ? 600 : 800), lineHeight: kind === 'body' ? 1.25 : 1.04, letterSpacing: kind === 'title' ? '-0.02em' : kind === 'body' ? '-0.01em' : 0};

/** What the Titles track asks of a title's words: bigger or smaller, slower word by word, a sweep under the highlight. */
/** whole: the title comes in as one piece (its way in moves it), so its words are already there. */
export type TitleTouch = {scale?: number; gap?: number; mark?: 'fill'; whole?: boolean};
const TouchCtx = createContext<TitleTouch>({});
export const TitleTouchProvider = TouchCtx.Provider;

/**
 * Text and shapes sized in em. Starts at `max` pixels and gets smaller until everything is inside the box, so a long
 * line or a long word is never cut off. Movements are switched off while it measures, so every frame gets the same size.
 */
export const Fit: React.FC<{max: number; what: unknown; children: React.ReactNode; align?: 'center' | 'left'; box?: Box; gap?: string}> = ({max: given, what, children, align = 'center', box: own, gap = '0.5em'}) => {
  const box = own ?? useBox();
  const max = Math.round(given * (useContext(TouchCtx).scale ?? 1));
  const ref = useRef<HTMLDivElement>(null);
  const key = JSON.stringify(what);
  const rtl = isUrdu(key);
  useLayoutEffect(() => {
    const el = ref.current!;
    let size = max;
    el.classList.add('ve-fitting');
    const over = () => {
      el.style.fontSize = `${size}px`;
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) return true;
      // Centred content can stick out at the top and the left, where scrolling does not see it.
      return [...el.querySelectorAll<HTMLElement>('[data-fit]')].some((c) => c.offsetWidth > box.w + 1 || (c.scrollWidth > c.clientWidth + 2 && !c.dataset.loose) || c.offsetHeight > el.clientHeight + 1);
    };
    while (over() && size > 12) size *= 0.95;
    el.classList.remove('ve-fitting');
  }, [key, max, box.w, box.h, box.x, box.y]);
  return (
    <div ref={ref} style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: align === 'center' ? 'center' : 'stretch', textAlign: align === 'left' ? 'start' : align, direction: rtl ? 'rtl' : 'ltr', gap}}>
      {children}
    </div>
  );
};

/** Comes in once, in the movement of the style. `at` is in frames from the start of the scene. */
export const In: React.FC<{at?: number; from?: Exclude<From, 'word'>; long?: number; seed?: number | string; style?: React.CSSProperties; children?: React.ReactNode; fit?: boolean}> = ({at = 0, from = 'up', long, seed, style, children, fit}) => {
  const frame = useCurrentFrame();
  const t = useTheme();
  const {motion} = useParts();
  const move = come(motion, frame, at, from, long ?? Math.max(10, t.motion.enterFrames * 1.4), seed ?? at);
  return <div {...(fit ? {'data-fit': ''} : {})} style={{...style, ...move, opacity: Number(move.opacity ?? 1) * Number(style?.opacity ?? 1)}}>{children}</div>;
};

/** When each part appears: on its own line when the script says so, else one after the other early in the scene. */
export const useTimes = (parts: {at?: number}[], dur: number, first = 8) => {
  const {fps} = useVideoConfig();
  const step = Math.min(14, (dur * 0.45) / Math.max(1, parts.length));
  let last = -1;
  return parts.map((p, i) => (last = Math.max(last + 3, typeof p.at === 'number' ? Math.round(p.at * fps) : Math.round(first + i * step))));
};

/** How the words that matter are marked, besides their colour. */
const MARK: Partial<Record<Material, 'fill' | 'ring'>> = {cutout: 'fill', clipped: 'ring', marker: 'ring', chalk: 'ring'};

export const Words: React.FC<{text: string; accent?: string | string[]; at?: number; gap?: number; color?: string; accentColor?: string; mark?: boolean}> = ({text, accent, at = 0, gap = 2, color, accentColor, mark = true}) => {
  const t = useTheme();
  const {motion, material, cast} = useParts();
  const touch = useContext(TouchCtx), slow = touch.gap ?? 1;
  const clean = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}%$€£]/gu, '');
  const marked = new Set((Array.isArray(accent) ? accent : [accent ?? '']).flatMap((a) => String(a).split(/\s+/)).map(clean).filter(Boolean));
  const words = text.split(/\s+/).filter(Boolean);
  // Written and typed words wait for the one before. A long text is written faster, so it is there in time.
  const pace = Math.min(perLetter(motion), 52 / Math.max(1, text.length));
  let letters = 0;
  return (
    <>
      {words.map((w, i) => {
        const hot = marked.has(clean(w)), from = touch.whole ? at - 60 : pace ? at + letters * pace : at + i * gap * slow;
        letters += w.length + 1;
        return (
          <React.Fragment key={i}>
            {i > 0 && ' '}
            <Word w={w} at={from} long={pace ? w.length * pace : 11} motion={motion} pen={cast === 'pen'} mark={hot && mark ? touch.mark ?? MARK[material] : undefined} color={hot ? ((touch.mark ?? MARK[material]) === 'fill' && mark ? color ?? t.colors.text : accentColor ?? t.colors.primary) : color ?? t.colors.text} />
          </React.Fragment>
        );
      })}
    </>
  );
};
const ABC = 'ABCDEFGHIKLMNOPRSTUVXYZ';
const Word: React.FC<{w: string; at: number; long: number; color: string; motion: Motion; pen: boolean; mark?: 'fill' | 'ring'}> = ({w, at, long, color, motion, pen, mark}) => {
  const frame = useCurrentFrame();
  const t = useTheme();
  const {material} = useParts();
  const done = at + long + 4, m = enter(frame, done, 9, easeInOut), rtl = isUrdu(w);
  const under = mark === 'fill' ? <span className="ve-loose" style={{position: 'absolute', left: '-0.1em', right: '-0.1em', top: '10%', bottom: '4%', background: faint(t.fills?.alt ?? t.colors.alt, 88), transform: `scaleX(${m}) skewX(-6deg) rotate(-0.8deg)`, transformOrigin: rtl ? '100% 50%' : '0 50%', zIndex: -1}} />
    : mark === 'ring' ? <svg className="ve-loose" viewBox="0 0 200 80" preserveAspectRatio="none" style={{position: 'absolute', left: '-0.22em', top: '-0.1em', width: 'calc(100% + 0.44em)', height: 'calc(100% + 0.2em)', overflow: 'visible', ...hand(material)}} fill="none" stroke={t.colors.primary} strokeWidth={5} strokeLinecap="round"><path d="M150 8C90-4 8 8 5 42s70 36 118 32 76-22 70-42S140 6 92 10" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - m} opacity={m > 0 ? 1 : 0} /></svg> : null;
  const hold: React.CSSProperties = {position: 'relative', display: 'inline-block', color, ...(mark === 'fill' ? {zIndex: 0} : {})};
  if (motion === 'flip' && !rtl) return (
    <span style={hold}>{under}{[...w].map((ch, j) => {
      const from = at + j * 0.8, n = Math.floor((frame - from) / 2), there = n >= 3 + (j % 3);
      return <span key={j} style={{display: 'inline-grid', opacity: frame >= from ? 1 : 0}}><span style={{gridArea: '1 / 1', visibility: there ? 'visible' : 'hidden'}}>{ch}</span>{!there && <span style={{gridArea: '1 / 1', width: 0, justifySelf: 'center', display: 'grid', justifyItems: 'center', transform: `scaleY(${0.4 + ((frame - from) % 2) * 0.3})`}}>{/\p{Lu}/u.test(ch) ? ABC[Math.floor(random(`${w}${j}${n}`) * 23)] : ABC[Math.floor(random(`${w}${j}${n}`) * 23)].toLowerCase()}</span>}</span>;
    })}</span>
  );
  if (motion === 'write' || motion === 'chalk' || motion === 'type') {
    const raw = Math.min(1, Math.max(0, (frame - at) / Math.max(1, long)));
    const p = motion === 'type' ? Math.floor(raw * w.length) / w.length : raw;
    const hide = ((1 - p) * 116 - 8).toFixed(1);
    return (
      <span style={hold}>{under}
        <span style={{display: 'inline-block', opacity: frame < at ? 0 : 1, clipPath: p < 1 ? `inset(-30% ${rtl ? '-8%' : `${hide}%`} -30% ${rtl ? `${hide}%` : '-8%'})` : undefined}}>{w}</span>
        {pen && frame >= at && raw < 1 && <Pen x={rtl ? 1 - raw : raw} bob={frame} />}
      </span>
    );
  }
  return <span style={{...hold, ...come(motion, frame, at, 'word', 11, `${w}${at}`)}}>{under}{w}</span>;
};
/** The marker, its tip where the writing is. */
const Pen: React.FC<{x: number; bob: number}> = ({x, bob}) => {
  const t = useTheme(), {material} = useParts();
  // A stick of chalk, and the dust that falls from it.
  if (material === 'chalk') return (
    <svg className="ve-loose" viewBox="0 0 60 120" style={{position: 'absolute', left: `${x * 100}%`, top: `${0.6 + Math.sin(bob * 1.1) * 0.13}em`, width: '0.4em', height: '0.8em', overflow: 'visible', zIndex: 5}}>
      {[0, 1, 2, 3, 4, 5].map((i) => { const p = (bob * 0.09 + i / 6) % 1; return <circle key={i} cx={((i * 37) % 23) - 14} cy={p * 110} r={2.6} fill="#FFFFFF" opacity={0.55 * (1 - p)} />; })}
      <g transform="rotate(-34)"><rect x={-11} y={0} width={22} height={92} rx={7} fill="#F6F4EA" /><rect x={3} y={2} width={8} height={88} rx={4} fill="#C9C6B8" /></g>
    </svg>
  );
  return (
    <svg className="ve-loose" viewBox="0 0 60 200" style={{position: 'absolute', left: `${x * 100}%`, top: `${0.62 + Math.sin(bob * 1.1) * 0.12}em`, width: '0.62em', height: '2.05em', transform: 'rotate(-38deg)', transformOrigin: '50% 0', overflow: 'visible', zIndex: 5, filter: 'drop-shadow(0.06em 0.1em 0.06em rgba(0,0,0,0.3))'}}>
      <path d="M26 0h8l7 22H19Z" fill={t.colors.primary} /><path d="M15 22h30v26H15Z" fill="#D8D8D8" /><path d="M11 48h38v142a8 8 0 0 1-8 8H19a8 8 0 0 1-8-8Z" fill="#26282E" /><path d="M11 92h38v34H11Z" fill={t.colors.primary} /><path d="M17 52h6v136h-6Z" fill="rgba(255,255,255,0.22)" />
    </svg>
  );
};

/** Small line above or below: sections, units, where a number comes from. */
export const Small: React.FC<{children: React.ReactNode; at?: number; color?: string; size?: string; style?: React.CSSProperties}> = ({children, at = 0, color, size = '0.3em', style}) => {
  const t = useTheme();
  return <In at={at} from="fade" style={{...face(t, String(children), 'body', 600), fontSize: size, color: color ?? t.colors.muted, ...style}}>{children}</In>;
};

export const Head: React.FC<{text?: string; at?: number; size?: string}> = ({text, at = 0, size = '0.62em'}) => {
  const t = useTheme();
  return text ? <div data-fit="" style={{...face(t, text, 'title'), fontSize: size, color: t.colors.text, maxWidth: '100%'}}><Words text={text} at={at} /></div> : null;
};

export const draw = (frame: number, at: number, long: number) => enter(frame, at, long, easeInOut);
