import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {enter, exit} from '../lib/anim';
import {Position, place, useTheme} from '../lib/context';

/** Every overlay receives its own length in frames plus its props from project.json. */
export type OverlayBase = {dur: number; position?: Position; delay?: number};

/** Shared timing for an overlay: frame, fps, theme, entry 0->1 and exit 1->0. */
export const useOverlay = (dur: number, delay = 0) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const inP = enter(frame, delay, theme.motion.enterFrames);
  const outP = exit(frame, dur, theme.motion.exitFrames);
  return {frame, fps, theme, inP, outP};
};

/** Dark rounded card used by most overlays. */
export const Card: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  accentTop?: boolean;
}> = ({children, style, accentTop}) => {
  const theme = useTheme();
  return (
    <div
      style={{
        background: theme.colors.panel,
        borderRadius: 18,
        padding: '28px 36px',
        border: '1px solid rgba(255,255,255,0.08)',
        borderTop: accentTop ? `3px solid ${theme.colors.primary}` : undefined,
        boxShadow: '0 30px 80px rgba(0,0,0,0.45)',
        backdropFilter: 'blur(6px)',
        color: theme.colors.text,
        fontFamily: theme.fonts.body,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Places an overlay and applies the standard rise-and-fade entry and quick fade exit. */
export const Placed: React.FC<{
  position?: Position;
  inP: number;
  outP: number;
  rise?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({position = 'tl', inP, outP, rise = 24, children, style}) => {
  const base = place(position);
  const extra = `translateY(${(1 - inP) * rise}px)`;
  return (
    <div
      style={{
        ...base,
        ...style,
        opacity: inP * outP,
        transform: base.transform ? `${base.transform} ${extra}` : extra,
      }}
    >
      {children}
    </div>
  );
};

/** Mono, letter-spaced caps label: sources, kickers, section names. */
export const Kicker: React.FC<{children: React.ReactNode; color?: string; size?: number; style?: React.CSSProperties}> = ({
  children,
  color,
  size = 22,
  style,
}) => {
  const theme = useTheme();
  return (
    <div
      style={{
        fontFamily: theme.fonts.mono,
        fontSize: size,
        letterSpacing: '0.22em',
        textTransform: 'uppercase',
        color: color ?? theme.colors.muted,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

export const useFps = () => useVideoConfig().fps;
