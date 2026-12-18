import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {easeInOut, easeOut, enter, pop} from '../lib/anim';
import {useTheme} from '../lib/context';
import {Kicker, OverlayBase, useOverlay} from './base';

/** Title where the last word (or `accent`) is drawn in the accent color. */
const AccentTitle: React.FC<{text: string; accent?: string; size: number; color: string; accentColor: string; font: string}> = ({text, accent, size, color, accentColor, font}) => {
  const words = text.split(' ');
  const acc = accent ?? words[words.length - 1];
  const idx = text.lastIndexOf(acc);
  const head = idx >= 0 ? text.slice(0, idx) : text;
  const tail = idx >= 0 ? acc : '';
  return (
    <span style={{fontFamily: font, fontSize: size, fontWeight: 800, color, whiteSpace: 'nowrap'}}>
      {head}
      <span style={{color: accentColor}}>{tail}</span>
    </span>
  );
};

// ---------- ChapterCard: full-screen chapter title. Look depends on theme.titleStyle ----------
export type ChapterCardProps = OverlayBase & {title: string; kicker?: string; accent?: string; number?: number};
export const ChapterCard: React.FC<ChapterCardProps> = (p) => {
  const theme = useTheme();
  if (theme.titleStyle === 'frame') return <FrameChapter {...p} />;
  return <TapeChapter {...p} />;
};

/**
 * "frame" style (talking-head reference), measured at 30 fps:
 * f0-5   two dark panels close in from the sides, leaving a glowing gold vertical line
 * f5-14  the line shortens to title height
 * f14-23 the line splits into two brackets that slide apart, unmasking the framed title
 * f18-28 kicker with side rules fades in; slow 1.00 -> 1.03 push for the hold; hard cut out
 */
const FrameChapter: React.FC<ChapterCardProps> = ({dur, title, kicker, accent}) => {
  const {frame, theme} = useOverlay(dur);
  const close = enter(frame, 0, 5, easeInOut);
  const shrink = enter(frame, 5, 9, easeOut);
  const open = enter(frame, 14, 9, easeOut);
  const kick = enter(frame, 18, 10);
  const push = interpolate(frame, [14, dur], [1, 1.03], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const W = 760; // frame width when open
  const lineH = interpolate(shrink, [0, 1], [1080, 96]);
  const halfW = (W / 2) * open;
  const gold = theme.colors.primary;
  const panel = (side: 'left' | 'right') => (
    <div style={{position: 'absolute', top: 0, bottom: 0, width: '50%', [side]: 0, transform: `translateX(${(side === 'left' ? -1 : 1) * (1 - close) * 100}%)`, background: `radial-gradient(ellipse at ${side === 'left' ? '100%' : '0%'} 50%, #12203a 0%, ${theme.colors.background} 70%)`}} />
  );
  return (
    <AbsoluteFill>
      {panel('left')}
      {panel('right')}
      <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', transform: `scale(${push})`}}>
        {/* title revealed between the brackets */}
        <div style={{position: 'relative', height: 96, width: W, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
          <div style={{position: 'absolute', left: W / 2 - halfW, width: halfW * 2, top: 0, bottom: 0, overflow: 'hidden', background: 'linear-gradient(180deg, rgba(30,40,62,0.9), rgba(14,20,36,0.9))', boxShadow: `0 0 40px ${gold}33`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <AccentTitle text={title} accent={accent} size={58} color={theme.colors.text} accentColor={gold} font={theme.fonts.title} />
          </div>
          {[-1, 1].map((s) => (
            <div key={s} style={{position: 'absolute', left: W / 2 + s * halfW - 2, top: '50%', width: 4, height: lineH, transform: 'translateY(-50%)', background: gold, boxShadow: `0 0 18px ${gold}, 0 0 4px #fff`, opacity: close}} />
          ))}
        </div>
        {kicker && (
          <div style={{position: 'absolute', top: 'calc(50% - 90px)', display: 'flex', alignItems: 'center', gap: 16, opacity: kick}}>
            <div style={{width: 40, height: 1, background: theme.colors.muted}} />
            <Kicker size={18}>{kicker}</Kicker>
            <div style={{width: 40, height: 1, background: theme.colors.muted}} />
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

/**
 * "tape" / "bar" / "underline" styles (faceless reference): a label revealed by a
 * left-to-right mask wipe over a darkened frame, number above in mono.
 */
const TapeChapter: React.FC<ChapterCardProps> = ({dur, title, kicker, number}) => {
  const {frame, theme, outP} = useOverlay(dur);
  const bg = enter(frame, 0, 4);
  const wipe = enter(frame, 3, 10, easeOut);
  const kick = enter(frame, 10, 8);
  const st = theme.titleStyle;
  const label: React.CSSProperties =
    st === 'tape'
      ? {background: theme.colors.tape, color: theme.colors.tapeText, padding: '18px 44px', transform: 'rotate(-2deg)', boxShadow: '0 10px 30px rgba(0,0,0,0.4)'}
      : st === 'bar'
        ? {background: theme.colors.tape, color: theme.colors.tapeText, padding: '14px 40px', borderRadius: 8}
        : {color: theme.colors.text, borderBottom: `10px solid ${theme.colors.primary}`, padding: '0 10px 6px'};
  return (
    <AbsoluteFill style={{background: `rgba(0,0,0,${0.7 * bg})`, alignItems: 'center', justifyContent: 'center', opacity: outP}}>
      {(number !== undefined || kicker) && (
        <Kicker size={26} color={theme.colors.primary} style={{marginBottom: 26, opacity: kick}}>
          {number !== undefined ? `Part ${number}` : ''}
          {number !== undefined && kicker ? ' · ' : ''}
          {kicker}
        </Kicker>
      )}
      <div style={{clipPath: `inset(-20% ${100 - wipe * 100}% -20% -5%)`}}>
        <div style={{...label, fontFamily: theme.fonts.title, fontSize: 96, lineHeight: 1}}>{title}</div>
      </div>
    </AbsoluteFill>
  );
};

// ---------- TitleCard: cold-open title over footage (big, centered, with kicker) ----------
export type TitleCardProps = OverlayBase & {title: string; kicker?: string; accent?: string};
export const TitleCard: React.FC<TitleCardProps> = ({dur, title, kicker, accent}) => {
  const {frame, theme, outP} = useOverlay(dur);
  const words = title.split(' ');
  return (
    <AbsoluteFill style={{alignItems: 'center', justifyContent: 'center', background: `rgba(0,0,0,${0.45 * enter(frame, 0, 6)})`, opacity: outP}}>
      {kicker && <Kicker size={24} color={theme.colors.primary} style={{marginBottom: 20, opacity: enter(frame, 0, 8)}}>{kicker}</Kicker>}
      <div style={{display: 'flex', gap: 24, flexWrap: 'wrap', justifyContent: 'center', maxWidth: 1500}}>
        {words.map((w, i) => {
          const p = enter(frame, 4 + i * 3, 8);
          const isAcc = accent ? accent.split(' ').includes(w) : i === words.length - 1;
          return (
            <span key={i} style={{fontFamily: theme.fonts.title, fontSize: 120, fontWeight: 800, color: isAcc ? theme.colors.primary : theme.colors.text, opacity: p, transform: `translateY(${(1 - p) * 30}px)`, display: 'inline-block'}}>
              {w}
            </span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- EndCard: subscribe/CTA end screen with two video slots ----------
export type EndCardProps = OverlayBase & {line?: string; cta?: string};
export const EndCard: React.FC<EndCardProps> = ({dur, line = 'Watch next', cta = 'Subscribe'}) => {
  const {frame, theme} = useOverlay(dur);
  const a = enter(frame, 0, 10);
  return (
    <AbsoluteFill style={{background: theme.colors.background, alignItems: 'center', justifyContent: 'center', gap: 50}}>
      <Kicker size={30} color={theme.colors.primary} style={{opacity: a}}>{line}</Kicker>
      <div style={{display: 'flex', gap: 60}}>
        {[0, 1].map((i) => (
          <div key={i} style={{width: 620, height: 350, borderRadius: 16, border: `2px dashed ${theme.colors.muted}66`, transform: `scale(${pop(frame, 4 + i * 5, 12)})`}} />
        ))}
      </div>
      <div style={{padding: '16px 46px', borderRadius: 999, background: theme.colors.primary, color: theme.colors.background, fontSize: 36, fontWeight: 800, fontFamily: theme.fonts.body, transform: `scale(${pop(frame, 14, 12)})`}}>{cta}</div>
    </AbsoluteFill>
  );
};
