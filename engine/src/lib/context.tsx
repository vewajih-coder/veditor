import React, {createContext, useContext, useMemo} from 'react';
import {spelled} from '../fonts';
import {Theme, themes} from '../theme';

const ThemeCtx = createContext<Theme>(themes['amber-night']);
export const ThemeProvider: React.FC<{theme: Theme; children: React.ReactNode}> = ({theme, children}) => {
  const value = useMemo(() => ({...theme, fonts: Object.fromEntries(Object.entries(theme.fonts).map(([k, v]) => [k, v && spelled(v)])) as Theme['fonts']}), [theme]);
  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
};
export const useTheme = () => useContext(ThemeCtx);

export type Position = 'tl' | 'tr' | 'bl' | 'br' | 'top' | 'bottom' | 'center' | 'left' | 'right' | 'panelTop' | 'panelBottom';

/** Absolute placement inside a 1920x1080 frame with safe margins. */
export const place = (p: Position = 'tl'): React.CSSProperties => {
  const m = {x: 96, y: 80};
  switch (p) {
    case 'tl':
      return {position: 'absolute', left: m.x, top: m.y};
    case 'tr':
      return {position: 'absolute', right: m.x, top: m.y, textAlign: 'right'};
    case 'bl':
      return {position: 'absolute', left: m.x, bottom: m.y + 60};
    case 'br':
      return {position: 'absolute', right: m.x, bottom: m.y + 60, textAlign: 'right'};
    case 'top':
      return {position: 'absolute', left: 0, right: 0, top: m.y, display: 'flex', justifyContent: 'center'};
    case 'bottom':
      return {position: 'absolute', left: 0, right: 0, bottom: m.y + 60, display: 'flex', justifyContent: 'center'};
    case 'left':
      return {position: 'absolute', left: m.x, top: '50%', transform: 'translateY(-50%)'};
    case 'right':
      return {position: 'absolute', right: m.x, top: '50%', transform: 'translateY(-50%)'};
    // Talking-head layout: media panel on the left, speaker PiP on the right.
    case 'panelTop':
      return {position: 'absolute', left: 170, top: 120, width: 1000};
    case 'panelBottom':
      return {position: 'absolute', left: 170, top: 690, width: 1000};
    case 'center':
    default:
      return {position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center'};
  }
};

export type ColorKey = 'primary' | 'negative' | 'info' | 'alt' | 'text' | 'muted';
export const colorOf = (theme: Theme, c?: string) =>
  c && c in theme.colors ? (theme.colors as Record<string, string>)[c] : c ?? theme.colors.primary;

/** Resolve an asset path: URLs and data URIs pass through, anything else is served from public/. */
import {staticFile} from 'remotion';
export const asset = (src: string) => (/^(https?:|data:|blob:)/.test(src) ? src : staticFile(src.replace(/^\//, '')));
