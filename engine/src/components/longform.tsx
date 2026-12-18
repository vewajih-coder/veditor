// Long-form graphics.
//
// The look: deep navy-violet stage with a blue glow low-right, a purple glow top-left and a faint
// perspective grid floor; Montserrat Black caps headlines where the last word(s) turn magenta; small
// Roboto lowercase lines for the spoken phrase; violet gradient cards with tiny tracked caps labels.
// Motion: things slide in a short distance with a blur, nothing bounces.
import {NEUE, ROUNDED, TitleFont} from '../uh-fonts';
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {easeOut, enter} from '../lib/anim';
import {useTheme} from '../lib/context';
import type {OverlayBase} from './base';

const MAG = '#FA0064';
const VIO = '#7A1ED2';
const VIO_D = '#4A0C8C';
const LAV = '#CBBFE8';

const useIn = (delay = 0, dur = 9) => {
  const frame = useCurrentFrame();
  return enter(frame, delay, dur, easeOut);
};
const useOut = (dur: number, len = 6) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [dur - len, dur], [1, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
};
const slide = (p: number, dx = 0, dy = 24): React.CSSProperties => ({
  opacity: p,
  transform: `translate(${(1 - p) * dx}px, ${(1 - p) * dy}px)`,
  filter: p < 1 ? `blur(${((1 - p) * 10).toFixed(2)}px)` : undefined,
});

/** The stage behind full-screen graphics. */
export const UHStage: React.FC<{grid?: boolean}> = ({grid = true}) => {
  const theme = useTheme();
  return (
    <AbsoluteFill style={{background: theme.colors.background}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 55% 60% at 18% 8%, rgba(110,20,180,0.55), transparent 70%)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 50% 55% at 75% 95%, rgba(10,60,160,0.5), transparent 70%)'}} />
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 40% 40% at 95% 70%, rgba(120,10,90,0.35), transparent 70%)'}} />
      {grid && (
        <div style={{position: 'absolute', left: '-25%', right: '-25%', bottom: '-10%', height: '55%', transform: 'perspective(700px) rotateX(62deg)', transformOrigin: '50% 100%',
          backgroundImage: 'linear-gradient(rgba(255,255,255,0.06) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize: '90px 90px',
          maskImage: 'linear-gradient(to top, black 10%, transparent 90%)', WebkitMaskImage: 'linear-gradient(to top, black 10%, transparent 90%)'}} />
      )}
    </AbsoluteFill>
  );
};

/** Accent words may come as a list or a single string from the planner. */
const toList = (a?: string[] | string): string[] => (Array.isArray(a) ? a : a ? String(a).split(/[\s,]+/) : []);
const isAccent = (a: string[] | string | undefined, w: string) => toList(a).some((x) => x.toLowerCase().replace(/[^\w$%+<>]/g, '') === w.toLowerCase().replace(/[^\w$%+<>]/g, ''));

const caps = (size: number): React.CSSProperties => ({fontFamily: NEUE, fontWeight: 900, fontSize: size, textTransform: 'uppercase', letterSpacing: '-0.01em', lineHeight: 0.98, color: '#fff'});
const tracked = (size: number): React.CSSProperties => ({fontFamily: ROUNDED, fontWeight: 700, fontSize: size, textTransform: 'uppercase', letterSpacing: '0.02em', color: LAV});
const small = (size: number): React.CSSProperties => ({fontFamily: NEUE, fontWeight: 700, fontSize: size, color: '#fff', letterSpacing: '0.005em'});

/** "SCREW / CONTENT": a word list where words in `accent` turn magenta. */
const AccentLine: React.FC<{text: string; accent?: string[] | string; size: number}> = ({text, accent, size}) => (
  <div style={caps(size)}>
    {text.split(' ').map((w, i) => (
      <span key={i} style={{color: isAccent(accent, w) ? MAG : '#fff'}}>{w}{' '}</span>
    ))}
  </div>
);

// ---------- UHHeadline ----------
export type UHHeadlineProps = OverlayBase & {lines: string[]; accent?: string[]; sub?: string; kicker?: string; full?: boolean; align?: 'left' | 'center'; y?: number; size?: number};
/** Full-screen headline on the stage (`full`), or over the speaker at the top. */
export const UHHeadline: React.FC<UHHeadlineProps> = ({dur, lines, accent, sub, kicker, full = true, align = 'center', y, size = 110}) => {
  const p = useIn(0, 9);
  const p2 = useIn(6, 9);
  const o = useOut(dur);
  const top = y ?? (full ? 0.38 : 0.06);
  return (
    <AbsoluteFill style={{opacity: o}}>
      {full && <UHStage />}
      <div style={{position: 'absolute', top: `${top * 100}%`, left: align === 'left' ? 120 : 0, right: align === 'left' ? undefined : 0, textAlign: align}}>
        {kicker && <div style={{...tracked(22), marginBottom: 14, ...slide(p)}}>{kicker}</div>}
        {(Array.isArray(lines) ? lines : [String(lines)]).map((l, i) => (
          <div key={i} style={slide(useIn(i * 3, 9))}>
            <AccentLine text={l} accent={accent} size={size} />
          </div>
        ))}
        {sub && <div style={{...small(34), marginTop: 16, ...slide(p2)}}>{sub}</div>}
      </div>
    </AbsoluteFill>
  );
};

// ---------- UHPhrase: the small spoken line, with an optional big keyword under it ----------
export type UHPhraseProps = OverlayBase & {text: string; keyword?: string; keywordAt?: number; y?: number; keywordColor?: 'magenta' | 'violet' | 'white'};
export const UHPhrase: React.FC<UHPhraseProps> = ({dur, text, keyword, keywordAt = 0.4, y = 0.86, keywordColor = 'magenta'}) => {
  const {fps} = useVideoConfig();
  const p = useIn(0, 6);
  const k = useIn(Math.round(keywordAt * fps), 8);
  const o = useOut(dur, 5);
  const kc = keywordColor === 'violet' ? VIO : keywordColor === 'white' ? '#fff' : MAG;
  return (
    <div style={{position: 'absolute', left: 0, right: 0, top: `${y * 100}%`, textAlign: 'center', opacity: o, transform: keyword ? 'translateY(-60%)' : undefined}}>
      <div style={{...small(40), textShadow: '0 2px 12px rgba(0,0,0,0.6)', ...slide(p, 0, 10)}}>{text}</div>
      {keyword && <div style={{...caps(92), color: kc, marginTop: 4, textShadow: '0 6px 30px rgba(0,0,0,0.45)', ...slide(k, 0, 18)}}>{keyword}</div>}
    </div>
  );
};

// ---------- UHStatCards: "RESULTS · WITH OUR CLIENTS" cards sliding across ----------
export type UHStat = {label: string; value: string; suffix?: string; sub?: string; at?: number};
export type UHStatCardsProps = OverlayBase & {header?: string; cards: UHStat[]};
export const UHStatCards: React.FC<UHStatCardsProps> = ({dur, header, cards}) => {
  const frame = useCurrentFrame();
  const {fps, width: W} = useVideoConfig();
  const o = useOut(dur);
  const times = cards.map((c, i) => c.at ?? (i * dur) / fps / cards.length);
  let cur = 0;
  times.forEach((t, i) => {
    if (frame >= t * fps) cur = i;
  });
  const shift = interpolate(frame, [times[cur] * fps, times[cur] * fps + 12], [cur ? cur - 1 : 0, cur], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeOut});
  const cardW = W * 0.29;
  const gap = W * 0.06;
  return (
    <AbsoluteFill style={{opacity: o}}>
      <UHStage />
      {header && <div style={{...tracked(24), position: 'absolute', top: 92, left: 0, right: 0, textAlign: 'center', ...slide(useIn(0, 8))}}>{header}</div>}
      <div style={{position: 'absolute', top: 90, right: 100, display: 'flex', gap: 8}}>
        {cards.map((_, i) => <div key={i} style={{width: i === cur ? 30 : 8, height: 8, borderRadius: 4, background: i === cur ? MAG : 'rgba(255,255,255,0.35)'}} />)}
      </div>
      {cards.map((c, i) => {
        const x = W / 2 - cardW / 2 + (i - shift) * (cardW + gap);
        const focus = 1 - Math.min(1, Math.abs(i - shift));
        return (
          <div key={i} style={{position: 'absolute', top: 260, left: x, width: cardW, height: 300, borderRadius: 14, padding: '34px 36px', boxSizing: 'border-box',
            background: `linear-gradient(160deg, ${VIO} 0%, ${VIO_D} 100%)`, boxShadow: '0 30px 80px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(255,255,255,0.12)',
            opacity: 0.25 + 0.75 * focus, filter: focus < 0.99 ? `blur(${((1 - focus) * 6).toFixed(1)}px)` : undefined}}>
            <div style={{...tracked(20), color: '#fff'}}>{c.label}</div>
            <div style={{...caps(120), marginTop: 18, textTransform: 'none'}}>
              {c.value}
              {c.suffix && <span style={{color: '#FFD0E2'}}>{c.suffix}</span>}
            </div>
            {c.sub && <div style={{...small(32), marginTop: 18}}>{c.sub}</div>}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---------- UHList: numbered rows, the current one fills violet ----------
export type UHListProps = OverlayBase & {title?: string; accent?: string[]; items: {text: string; at?: number}[]; full?: boolean};
export const UHList: React.FC<UHListProps> = ({dur, title, accent, items, full = true}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const o = useOut(dur);
  let cur = -1;
  items.forEach((it, i) => {
    if (frame >= (it.at ?? i * 0.8) * fps) cur = i;
  });
  return (
    <AbsoluteFill style={{opacity: o}}>
      {full && <UHStage />}
      <div style={{position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', width: 760}}>
        {title && <div style={{marginBottom: 28, ...slide(useIn(0, 8))}}><AccentLine text={title} accent={accent} size={56} /></div>}
        {items.map((it, i) => {
          const p = enter(frame, Math.round((it.at ?? i * 0.8) * fps), 8, easeOut);
          const active = i === cur;
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 22, height: 74, marginBottom: 12, padding: '0 26px', borderRadius: 10,
              background: active ? `linear-gradient(90deg, ${VIO}, #9A3BF0)` : 'rgba(255,255,255,0.04)', boxShadow: active ? `0 0 40px ${VIO}88` : undefined, ...slide(p, -30, 0)}}>
              <span style={{...small(20), opacity: 0.6}}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{...caps(32), flex: 1, opacity: active || i < cur ? 1 : 0.55}}>{it.text}</span>
              {i <= cur && <span style={{...small(26), color: active ? '#fff' : LAV}}>✓</span>}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- UHQuote: magenta quote mark, caps quote word by word over darkened footage ----------
export type UHQuoteProps = OverlayBase & {text: string; accent?: string[]; who?: string; perWord?: number};
export const UHQuote: React.FC<UHQuoteProps> = ({dur, text, accent, who, perWord = 0.22}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const o = useOut(dur);
  const words = text.split(' ');
  const shown = Math.floor(frame / (perWord * fps)) + 1;
  return (
    <AbsoluteFill style={{opacity: o}}>
      <AbsoluteFill style={{background: 'linear-gradient(90deg, rgba(6,0,18,0.92) 0%, rgba(6,0,18,0.7) 55%, rgba(6,0,18,0.45) 100%)', opacity: useIn(0, 6)}} />
      <div style={{position: 'absolute', left: 120, top: 250, width: 900}}>
        <div style={{fontFamily: NEUE, fontWeight: 900, fontSize: 170, color: MAG, lineHeight: 0.6, height: 90, ...slide(useIn(0, 8))}}>“</div>
        <div style={{...caps(64), marginTop: 30}}>
          {words.slice(0, shown).map((w, i) => (
            <span key={i} style={{color: isAccent(accent, w) ? MAG : '#fff'}}>{w} </span>
          ))}
        </div>
        {who && <div style={{...tracked(22), marginTop: 34, ...slide(useIn(8, 8))}}>{who}</div>}
      </div>
    </AbsoluteFill>
  );
};

// ---------- UHNameTag: first appearance of a person ----------
export type UHNameTagProps = OverlayBase & {name: string; accent?: string[]; sub?: string};
export const UHNameTag: React.FC<UHNameTagProps> = ({dur, name, accent, sub}) => {
  const p = useIn(0, 9);
  const o = useOut(dur);
  return (
    <div style={{position: 'absolute', left: 90, top: 70, opacity: o, ...slide(p, -20, 0)}}>
      <div style={{width: 56, height: 6, borderRadius: 3, background: MAG, marginBottom: 14}} />
      <AccentLine text={name} accent={accent} size={60} />
      {sub && <div style={{...tracked(18), marginTop: 8}}>{sub}</div>}
    </div>
  );
};

// ---------- UHLessonNumber: "LESSON 01" chapter beat ----------
export type UHLessonNumberProps = OverlayBase & {number: number | string; title?: string};
export const UHLessonNumber: React.FC<UHLessonNumberProps> = ({dur, number, title}) => {
  const frame = useCurrentFrame();
  const o = useOut(dur);
  const p = useIn(0, 10);
  const t = useIn(16, 10);
  const n = typeof number === 'number' ? String(number).padStart(2, '0') : number;
  const numOut = title ? interpolate(frame, [18, 28], [1, 0.12], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'}) : 1;
  return (
    <AbsoluteFill style={{opacity: o}}>
      <UHStage />
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', flexDirection: 'column'}}>
        <div style={{...tracked(24), color: MAG, ...slide(p)}}>Lesson</div>
        <div style={{...caps(300), color: MAG, opacity: numOut * p, textShadow: `0 0 60px ${MAG}66`, transform: `scale(${0.92 + 0.08 * p})`}}>{n}</div>
        {title && <div style={{position: 'absolute', ...caps(96), color: MAG, ...slide(t)}}>{title}</div>}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------- UHLessons: "TOP 4 LESSONS" tilted cards, the current one lifted ----------
export type UHLessonsProps = OverlayBase & {title: string; accent?: string[]; count: number; current?: number; kicker?: string; label?: string};
export const UHLessons: React.FC<UHLessonsProps> = ({dur, title, accent, count, current = 0, kicker, label = 'Lesson'}) => {
  const frame = useCurrentFrame();
  const o = useOut(dur);
  return (
    <AbsoluteFill style={{opacity: o}}>
      <UHStage />
      <div style={{position: 'absolute', left: 140, top: 120, ...slide(useIn(0, 8))}}><AccentLine text={title} accent={accent} size={64} /></div>
      {kicker && <div style={{position: 'absolute', right: 140, top: 130, textAlign: 'right', ...slide(useIn(4, 8))}}><div style={{...tracked(14)}}>learned from</div><div style={{...small(30), fontWeight: 700}}>{kicker}</div></div>}
      <div style={{position: 'absolute', left: 140, top: 300, display: 'flex', gap: 40}}>
        {Array.from({length: count}, (_, i) => {
          const p = enter(frame, 6 + i * 4, 10, easeOut);
          const on = i + 1 === current;
          return (
            <div key={i} style={{width: 300, height: 400, borderRadius: 16, padding: 28, boxSizing: 'border-box', transform: `perspective(900px) rotateY(-14deg) translateY(${on ? -24 : 0}px)`,
              background: on ? `linear-gradient(160deg, ${VIO}, ${VIO_D})` : 'linear-gradient(160deg, rgba(60,30,100,0.55), rgba(20,10,40,0.6))', boxShadow: on ? `0 30px 80px ${VIO}66` : '0 20px 60px rgba(0,0,0,0.5)',
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between', ...slide(p, 0, 40)}}>
              <div><div style={{...tracked(16), color: '#fff'}}>{label}</div><div style={{width: 40, height: 4, background: MAG, marginTop: 10}} /></div>
              <div style={{...caps(130)}}>{String(i + 1).padStart(2, '0')}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- UHWhip: the motion-blur slide transition between shots ----------
export const UHWhip: React.FC<OverlayBase & {dir?: 'left' | 'right'}> = ({dur, dir = 'left'}) => {
  const frame = useCurrentFrame();
  const t = frame / Math.max(1, dur);
  const a = Math.sin(Math.min(1, t) * Math.PI);
  return (
    <AbsoluteFill style={{pointerEvents: 'none', backdropFilter: `blur(${(a * 28).toFixed(1)}px)`, WebkitBackdropFilter: `blur(${(a * 28).toFixed(1)}px)`,
      background: `linear-gradient(${dir === 'left' ? 90 : 270}deg, rgba(10,40,120,${0.18 * a}), rgba(80,10,140,${0.18 * a}))`}} />
  );
};
