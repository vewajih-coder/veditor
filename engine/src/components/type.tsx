// Type kit: layered, word-timed typography measured from the reference reels.
//
// What the references do:
// - Words arrive one at a time ON the spoken word: blur 14px -> 0, fade, 10px rise, 1.08 -> 1 scale,
//   over ~5 frames at 30 fps. No bounce, no spin. Old words leave the same way, softly.
// - Two families play against each other: a heavy tight grotesk (caps or sentence case) and a
//   light italic serif, with big size jumps (a 40px "THE" over a 150px "MOVIE" over a serif "scenes").
// - Depth: a soft long shadow, and (in reels with a subject matte) words placed BEHIND the speaker.
// - Restraint: white plus one accent colour, never more.
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {easeInOut, easeOut, enter} from '../lib/anim';
import {colorOf, useTheme} from '../lib/context';
import type {Theme} from '../theme';
import {OverlayBase} from './base';

export type WordStyle = 'bold' | 'serif' | 'light' | 'small' | 'caps' | 'black';
export type StackWord = {text: string; style?: WordStyle; size?: number; color?: string; at?: number};
export type StackLine = {words: StackWord[]; align?: 'left' | 'center' | 'right'; offsetX?: number};

const SHADOW = '0 10px 34px rgba(0,0,0,0.42), 0 2px 6px rgba(0,0,0,0.35)';

/** Font settings for each word style. Sizes are px at a 1080-wide frame and scale with width. */
export const wordFont = (theme: Theme, style: WordStyle = 'bold', size?: number): React.CSSProperties => {
  const serif = theme.fonts.serif ?? 'Instrument Serif';
  switch (style) {
    case 'serif':
      return {fontFamily: serif, fontStyle: 'italic', fontWeight: 400, fontSize: size ?? 118, letterSpacing: '-0.01em'};
    case 'light':
      return {fontFamily: theme.fonts.display, fontWeight: 300, fontStyle: 'italic', fontSize: size ?? 96, letterSpacing: '-0.03em'};
    case 'small':
      return {fontFamily: theme.fonts.display, fontWeight: 800, fontSize: size ?? 40, textTransform: 'uppercase', letterSpacing: '0.02em'};
    case 'caps':
      return {fontFamily: theme.fonts.display, fontWeight: 800, fontSize: size ?? 84, textTransform: 'uppercase', letterSpacing: '-0.01em'};
    case 'black':
      return {fontFamily: theme.fonts.display, fontWeight: 900, fontSize: size ?? 150, textTransform: 'uppercase', letterSpacing: '-0.035em'};
    case 'bold':
    default:
      return {fontFamily: theme.fonts.display, fontWeight: 800, fontSize: size ?? 96, letterSpacing: '-0.035em'};
  }
};

/** Blur-in / blur-out progress of one word. Returns style to spread on the word's span. */
export const useWordMotion = (startFrame: number, dur: number, exitFrames = 5, index = 0): React.CSSProperties => {
  const frame = useCurrentFrame();
  const p = enter(frame, startFrame, 5, easeOut);
  const outStart = dur - exitFrames - index; // later words leave a frame earlier: a soft ripple out
  const q = interpolate(frame, [outStart, outStart + exitFrames], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  const vis = p * (1 - q);
  const blur = (1 - p) * 14 + q * 10;
  return {
    opacity: vis,
    filter: blur > 0.05 ? `blur(${blur.toFixed(2)}px)` : undefined,
    transform: `translateY(${((1 - p) * 10 - q * 6).toFixed(2)}px) scale(${(1.08 - 0.08 * p).toFixed(4)})`,
    display: 'inline-block',
  };
};

const StackWordView: React.FC<{w: StackWord; i: number; dur: number; fps: number; scale: number}> = ({w, i, dur, fps, scale}) => {
  const theme = useTheme();
  const start = Math.round((w.at ?? i * 0.18) * fps);
  const motion = useWordMotion(start, dur, theme.motion.exitFrames, 0);
  const f = wordFont(theme, w.style, w.size);
  return (
    <span
      style={{
        ...f,
        fontSize: (f.fontSize as number) * scale,
        color: colorOf(theme, w.color ?? 'text'),
        textShadow: SHADOW,
        lineHeight: 0.92,
        whiteSpace: 'pre',
        marginRight: '0.22em',
        transformOrigin: '50% 80%',
        ...motion,
      }}
    >
      {w.text}
    </span>
  );
};

// ---------- TypeStack: layered mixed-type headline, each word timed to speech ----------
export type TypeStackProps = OverlayBase & {
  lines: StackLine[];
  x?: number; // 0-1 horizontal centre of the block
  y?: number; // 0-1 top of the block
  width?: number; // 0-1 of frame width
  lineGap?: number; // em, negative pulls lines together (reference stacks overlap slightly)
  behind?: boolean; // reels with a subject matte draw this behind the speaker
};
export const TypeStack: React.FC<TypeStackProps> = ({dur, lines, x = 0.5, y = 0.16, width = 0.86, lineGap = -0.06}) => {
  const {fps, width: W, height: H} = useVideoConfig();
  const theme = useTheme();
  const scale = W / 1080;
  let n = 0;
  return (
    <div style={{position: 'absolute', left: (x - width / 2) * W, top: y * H, width: width * W, display: 'flex', flexDirection: 'column'}}>
      {lines.map((ln, li) => {
        // Fit each line to the block width: estimate its width from character counts (Montserrat caps run
        // ~0.68 em per character, the serif ~0.42) and shrink the whole line if it would overflow.
        const est = ln.words.reduce((a, w) => {
          const f = wordFont(theme, w.style, w.size);
          const k = w.style === 'serif' ? 0.42 : w.style === 'small' ? 0.72 : 0.68;
          return a + (f.fontSize as number) * scale * (w.text.length * k + 0.22);
        }, 0);
        const fit = Math.min(1, (width * W) / Math.max(1, est));
        return (
          <div
            key={li}
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: ln.align === 'left' ? 'flex-start' : ln.align === 'right' ? 'flex-end' : 'center',
              marginTop: li ? `${lineGap}em` : 0,
              transform: `${ln.offsetX ? `translateX(${ln.offsetX * W}px) ` : ''}scale(${fit.toFixed(3)})`,
              transformOrigin: ln.align === 'left' ? '0% 50%' : ln.align === 'right' ? '100% 50%' : '50% 50%',
            }}
          >
            {ln.words.map((w) => (
              <StackWordView key={n} w={w} i={n++} dur={dur} fps={fps} scale={scale} />
            ))}
          </div>
        );
      })}
    </div>
  );
};

// ---------- WordCaption: short-form captions per the Captions SOP ----------
// Single line, chunks of up to `maxChars` characters (SOP: 7), no punctuation, ALL CAPS (variant
// "caps"), white fill, subtle shadow, sitting high inside the 9:16 safe zone. Emphasis words pop
// larger in the accent colour ("caps") or switch to the italic serif ("serif" variant, the classy
// look from the inspiration reels). "native" is level 1 of the reel style guide: small white sentence-case
// phrases, as if typed in Instagram Edits. "pill" is the level 2/3 look from the samples: a translucent
// dark pill holding the phrase, the word being spoken in white, the rest grey.
export type CapWord = {word: string; start: number; end: number; emph?: boolean};
export type WordCaptionProps = OverlayBase & {
  words: CapWord[]; // seconds from the overlay start
  variant?: 'caps' | 'serif' | 'native' | 'pill';
  y?: number;
  size?: number;
  maxChars?: number;
};

export const cleanCaption = (w: string) => w.replace(/[.,!?;:"“”()…]/g, '').replace(/^'+|'+$/g, '');

/** Group words into caption chunks of at most maxChars characters (a long word stands alone). */
export const chunkWords = (words: CapWord[], maxChars = 7) => {
  const out: CapWord[][] = [];
  let cur: CapWord[] = [];
  for (const w of words) {
    const len = cur.reduce((a, c) => a + cleanCaption(c.word).length + 1, 0) + cleanCaption(w.word).length;
    const gap = cur.length ? w.start - cur[cur.length - 1].end : 0;
    if (cur.length && (len > maxChars || gap > 0.25 || w.emph || cur.some((c) => c.emph))) {
      out.push(cur);
      cur = [];
    }
    cur.push(w);
  }
  if (cur.length) out.push(cur);
  return out;
};

export const WordCaption: React.FC<WordCaptionProps> = ({words, variant, y, size, maxChars}) => {
  const frame = useCurrentFrame();
  const {fps, width: W, height: H} = useVideoConfig();
  const theme = useTheme();
  const r = theme.reel ?? {};
  const v = variant ?? r.captionVariant ?? 'caps';
  const cy = (y ?? r.captionY ?? 0.64) * H;
  const base = (size ?? r.captionSize ?? 78) * (W / 1080);
  const accent = colorOf(theme, r.emphasisColor ?? 'primary');
  const t = frame / fps;
  const phrase = v === 'native' || v === 'pill';
  const chunks = chunkWords(phrase ? words.map((w) => ({...w, emph: false})) : words, maxChars ?? (phrase ? 18 : r.captionMaxChars ?? 7));
  const idx = chunks.findIndex((c, i) => t >= c[0].start - 0.02 && (i === chunks.length - 1 ? t <= c[c.length - 1].end + 0.6 : t < chunks[i + 1][0].start - 0.02));
  if (idx < 0) return null;
  const chunk = chunks[idx];
  const emph = chunk.some((c) => c.emph);
  const local = frame - Math.round(chunk[0].start * fps);
  const p = enter(local, 0, emph ? 6 : 4, easeOut);
  const pop = emph ? interpolate(local, [0, 4, 9], [0.7, 1.12, 1], {extrapolateRight: 'clamp', easing: easeOut}) : 0.9 + 0.1 * p;
  const text = chunk.map((c) => cleanCaption(c.word)).join(' ');
  let style: React.CSSProperties;
  if (v === 'serif') {
    style = emph
      ? {fontFamily: theme.fonts.serif ?? 'Instrument Serif', fontStyle: 'italic', fontWeight: 400, fontSize: base * 1.5, color: theme.colors.text}
      : {fontFamily: theme.fonts.display, fontWeight: 800, fontSize: base, color: theme.colors.text, letterSpacing: '-0.02em'};
  } else if (v === 'native') {
    style = {fontFamily: theme.fonts.body, fontWeight: 600, fontSize: base * 0.7, color: '#fff'};
  } else if (v === 'pill') {
    style = {fontFamily: theme.fonts.body, fontWeight: 700, fontSize: base * 0.5, color: '#fff', background: 'rgba(40,40,44,0.72)', padding: '0.22em 0.55em', borderRadius: '0.4em'};
  } else {
    style = {fontFamily: theme.fonts.display, fontWeight: 900, fontSize: emph ? base * 1.3 : base, textTransform: 'uppercase', letterSpacing: '-0.01em', color: emph ? accent : theme.colors.text};
  }
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: cy, display: 'flex', justifyContent: 'center', transform: 'translateY(-50%)'}}>
      <span
        style={{
          ...style,
          lineHeight: 1,
          whiteSpace: 'nowrap',
          textShadow: v === 'pill' ? undefined : v === 'native' ? '0 2px 8px rgba(0,0,0,0.6)' : '0 6px 22px rgba(0,0,0,0.45), 0 1px 3px rgba(0,0,0,0.5)',
          opacity: p,
          filter: p < 1 ? `blur(${((1 - p) * 8).toFixed(2)}px)` : undefined,
          transform: `scale(${pop.toFixed(4)})`,
          display: 'inline-block',
        }}
      >
        {v === 'pill'
          ? chunk.map((c, i) => (
              <span key={i} style={{color: t >= c.start - 0.03 && (i === chunk.length - 1 || t < chunk[i + 1].start) ? '#fff' : 'rgba(255,255,255,0.55)'}}>
                {cleanCaption(c.word)}
                {i < chunk.length - 1 ? ' ' : ''}
              </span>
            ))
          : v === 'serif' && !emph
            ? text.toLowerCase()
            : text}
      </span>
    </div>
  );
};

// ---------- StatementCard: full-frame line on a deep gradient, accent words in colour ----------
// (Mark Tilbury "LIFE PICKS IT FOR YOU", "Freedom = Happiness"; Neil Patel's line cards.)
export type StatementCardProps = OverlayBase & {text: string; accent?: string[]; serif?: string[]; kicker?: string; wordGap?: number};
export const StatementCard: React.FC<StatementCardProps> = ({dur, text, accent = [], serif = [], kicker, wordGap = 0.16}) => {
  const frame = useCurrentFrame();
  const {fps, width: W, height: H} = useVideoConfig();
  const theme = useTheme();
  const vertical = H > W;
  const words = text.split(' ');
  const bg = enter(frame, 0, 5, easeOut);
  const out = interpolate(frame, [dur - 4, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const size = (vertical ? 120 : 104) * (W / (vertical ? 1080 : 1920));
  const isIn = (list: string[], w: string) => list.some((a) => a.toLowerCase() === cleanCaption(w).toLowerCase());
  return (
    <AbsoluteFill style={{opacity: out}}>
      <AbsoluteFill style={{opacity: bg, background: `radial-gradient(ellipse at 50% 40%, #232027 0%, ${theme.colors.background} 72%)`}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', padding: vertical ? '0 90px' : '0 220px', flexDirection: 'column'}}>
        {kicker && <div style={{...wordFont(theme, 'small', 34 * (W / 1080)), color: theme.colors.muted, marginBottom: 26, opacity: enter(frame, 2, 6)}}>{kicker}</div>}
        <div style={{textAlign: 'center', lineHeight: 1.04}}>
          {words.map((w, i) => (
            <StatementWord key={i} w={w} i={i} gap={wordGap} fps={fps} dur={dur} size={size} accent={isIn(accent, w)} serif={isIn(serif, w)} />
          ))}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
const StatementWord: React.FC<{w: string; i: number; gap: number; fps: number; dur: number; size: number; accent: boolean; serif: boolean}> = ({w, i, gap, fps, dur, size, accent, serif}) => {
  const theme = useTheme();
  const motion = useWordMotion(Math.round(i * gap * fps) + 3, dur + 20);
  const f = serif ? wordFont(theme, 'serif', size * 1.12) : wordFont(theme, 'bold', size);
  return <span style={{...f, color: accent ? theme.colors.primary : theme.colors.text, marginRight: '0.24em', textShadow: SHADOW, ...motion}}>{w}</span>;
};

// ---------- ChapterDial: recurring chapter tracker (Iman Gadzhi's compass, Neil Patel's icon rail) ----------
// A ring of N numbered segments. Each chapter, the dial turns so the current segment sits at the top,
// fills it with the accent and writes its label; past chapters stay softly filled. Seeing the same
// device again tells the viewer where they are in the video.
export type ChapterDialProps = OverlayBase & {total: number; current: number; labels?: string[]; title?: string; kicker?: string};
export const ChapterDial: React.FC<ChapterDialProps> = ({dur, total, current, labels = [], title, kicker}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H} = useVideoConfig();
  const theme = useTheme();
  const S = Math.min(W, H) * 0.62;
  const R = S / 2;
  const segA = 360 / total;
  const appear = enter(frame, 0, 8, easeOut);
  const turn = enter(frame, 6, 16, easeInOut);
  const fill = enter(frame, 18, 10, easeOut);
  const lbl = enter(frame, 24, 8, easeOut);
  const out = interpolate(frame, [dur - 5, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const prevRot = -((current - 1.5) * segA);
  const rot = interpolate(turn, [0, 1], [prevRot + segA, -((current - 0.5) * segA)]);
  const arc = (i: number, r1: number, r2: number) => {
    const a0 = ((i * segA - 90 + 1.2) * Math.PI) / 180, a1 = (((i + 1) * segA - 90 - 1.2) * Math.PI) / 180;
    const p = (r: number, a: number) => `${R + r * Math.cos(a)} ${R + r * Math.sin(a)}`;
    return `M ${p(r2, a0)} A ${r2} ${r2} 0 0 1 ${p(r2, a1)} L ${p(r1, a1)} A ${r1} ${r1} 0 0 0 ${p(r1, a0)} Z`;
  };
  return (
    <AbsoluteFill style={{opacity: out}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 50%, #1b1a1f 0%, ${theme.colors.background} 70%)`, opacity: appear}} />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
        <div style={{position: 'relative', width: S, height: S, transform: `scale(${0.9 + 0.1 * appear})`, opacity: appear}}>
          <svg width={S} height={S} style={{position: 'absolute', inset: 0, transform: `rotate(${rot}deg)`}}>
            <circle cx={R} cy={R} r={R - 2} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth={1.5} />
            {Array.from({length: total}, (_, i) => {
              const isCur = i === current - 1;
              const done = i < current - 1;
              const op = isCur ? 0.25 + 0.75 * fill : done ? 0.32 : 0.08;
              return <path key={i} d={arc(i, R * 0.72, R * 0.96)} fill={isCur || done ? theme.colors.primary : '#ffffff'} opacity={op} />;
            })}
            {Array.from({length: total}, (_, i) => {
              const a = (((i + 0.5) * segA - 90) * Math.PI) / 180;
              const x = R + R * 0.84 * Math.cos(a), y = R + R * 0.84 * Math.sin(a);
              return (
                <text key={i} x={x} y={y} fill={i === current - 1 ? theme.colors.background : theme.colors.text} opacity={i === current - 1 ? 1 : 0.7} fontFamily={theme.fonts.display} fontWeight={800} fontSize={R * 0.13} textAnchor="middle" dominantBaseline="central" transform={`rotate(${(i + 0.5) * segA} ${x} ${y})`}>
                  {i + 1}
                </text>
              );
            })}
          </svg>
          <div style={{position: 'absolute', inset: R * 0.3, borderRadius: '50%', background: 'radial-gradient(circle at 40% 35%, #2a2830, #121115)', boxShadow: `inset 0 0 0 2px ${theme.colors.primary}55, 0 30px 80px rgba(0,0,0,0.6)`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column'}}>
            {kicker && <div style={{...wordFont(theme, 'small', R * 0.07), color: theme.colors.muted, opacity: lbl}}>{kicker}</div>}
            <div style={{...wordFont(theme, 'black', R * 0.34), color: theme.colors.text, lineHeight: 1}}>{current}</div>
          </div>
        </div>
        {(title ?? labels[current - 1]) && (
          <div style={{marginTop: S * 0.08, textAlign: 'center', opacity: lbl, filter: `blur(${(1 - lbl) * 10}px)`, transform: `translateY(${(1 - lbl) * 10}px)`}}>
            <span style={{...wordFont(theme, 'serif', R * 0.24), color: theme.colors.text, textShadow: SHADOW}}>{title ?? labels[current - 1]}</span>
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- LightLeak: warm film-flash transition used between beats (inspiration reels) ----------
export type LightLeakProps = OverlayBase & {color?: string; side?: 'left' | 'right'};
export const LightLeak: React.FC<LightLeakProps> = ({dur, color, side = 'left'}) => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const t = frame / Math.max(1, dur);
  const a = Math.sin(Math.min(1, t) * Math.PI);
  const x = side === 'left' ? -20 + 140 * t : 120 - 140 * t;
  const c = colorOf(theme, color ?? '#FFB36B');
  return (
    <AbsoluteFill style={{mixBlendMode: 'screen', pointerEvents: 'none', opacity: a}}>
      <AbsoluteFill style={{background: `radial-gradient(ellipse 60% 90% at ${x}% 45%, ${c}EE 0%, ${c}55 35%, transparent 70%)`}} />
      <AbsoluteFill style={{background: `radial-gradient(ellipse 30% 60% at ${x + 25}% 60%, #ffffffAA 0%, transparent 60%)`}} />
    </AbsoluteFill>
  );
};

// ---------- NativeText: plain IG/TikTok text boxes (engagement reels, "Read caption" hooks, CTAs) ----------
export type NativeTextProps = OverlayBase & {text: string; y?: number; size?: number; boxed?: boolean; sub?: string};
export const NativeText: React.FC<NativeTextProps> = ({text, y = 0.2, size = 44, boxed = true, sub}) => {
  const frame = useCurrentFrame();
  const {width: W, height: H} = useVideoConfig();
  const theme = useTheme();
  const p = enter(frame, 0, 4, easeOut);
  const s = size * (W / 1080);
  const line: React.CSSProperties = boxed
    ? {background: 'rgba(255,255,255,0.97)', color: '#111', padding: '0.14em 0.42em', borderRadius: '0.3em', boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone'}
    : {color: '#fff', textShadow: '0 2px 10px rgba(0,0,0,0.55)'};
  return (
    <div style={{position: 'absolute', left: W * 0.1, right: W * 0.14, top: y * H, textAlign: 'center', opacity: p, transform: `scale(${0.96 + 0.04 * p})`}}>
      <span style={{fontFamily: theme.fonts.body, fontWeight: 700, fontSize: s, lineHeight: 1.5, ...line}}>{text}</span>
      {sub && (
        <div style={{marginTop: s * 0.6}}>
          <span style={{fontFamily: theme.fonts.body, fontWeight: 700, fontSize: s * 0.8, lineHeight: 1.5, ...line}}>{sub}</span>
        </div>
      )}
    </div>
  );
};

// ---------- SafeZone: preview-only guide from a Premiere guide preset ----------
// "9x16 Guide.guides" (Safe Margins Reactions Side), as fractions of the frame: top 12.48 %, bottom
// 80.08 %, left 6.63 %, right 95.68 % above 45.06 % height and 82.42 % below it (the like/comment/share
// column). The hook-thumbnail zone (grid crop) is 22 %-77.9 % of the height.
export const SAFE = {top: 0.1248, bottom: 0.8008, left: 0.0663, rightUpper: 0.9568, rightLower: 0.8242, step: 0.4506, thumbTop: 0.22, thumbBottom: 0.779};
/** Is a box (fractions of the frame) inside the 9:16 safe zone? */
export const inSafeZone = (x0: number, y0: number, x1: number, y1: number) =>
  y0 >= SAFE.top && y1 <= SAFE.bottom && x0 >= SAFE.left && x1 <= (y1 > SAFE.step ? SAFE.rightLower : SAFE.rightUpper);
export const SafeZone: React.FC<OverlayBase & {thumb?: boolean}> = ({thumb = true}) => {
  const {width: W, height: H} = useVideoConfig();
  const red = 'rgba(255,40,40,0.28)';
  const box = (l: number, t: number, w: number, h: number) => ({position: 'absolute' as const, left: l * W, top: t * H, width: w * W, height: h * H, background: red});
  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      <div style={box(0, 0, 1, SAFE.top)} />
      <div style={box(0, SAFE.bottom, 1, 1 - SAFE.bottom)} />
      <div style={box(0, SAFE.top, SAFE.left, SAFE.bottom - SAFE.top)} />
      <div style={box(SAFE.rightUpper, SAFE.top, 1 - SAFE.rightUpper, SAFE.step - SAFE.top)} />
      <div style={box(SAFE.rightLower, SAFE.step, 1 - SAFE.rightLower, SAFE.bottom - SAFE.step)} />
      {thumb && <div style={{position: 'absolute', left: 0, right: 0, top: SAFE.thumbTop * H, height: (SAFE.thumbBottom - SAFE.thumbTop) * H, border: '3px dashed rgba(80,200,255,0.7)'}} />}
      <div style={{position: 'absolute', left: 20, top: H - 60, color: '#fff', fontSize: 26, fontFamily: 'Inter'}}>safe zone (red) / hook thumbnail zone (blue), preview only</div>
    </AbsoluteFill>
  );
};
