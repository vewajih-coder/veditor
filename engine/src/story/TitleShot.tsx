// A title of the Titles track as it was chosen: its look, how it comes in and goes, colour, size, font and place.
// Without any choice it is the style's own title, exactly as before.
import React, {useMemo} from 'react';
import {AbsoluteFill, Easing, interpolate, useCurrentFrame} from 'remotion';
import {useTheme, ThemeProvider} from '../lib/context';
import {visible} from '../look';
import {cleanParts} from '../styles';
import type {Theme} from '../theme';
import {BoxProvider, TitleTouchProvider, useBox, useShape, type TitleTouch} from './kit';
import {StyledTitle, type TitleProps} from './style/titles';
import {sizeOf, spotBox, sweepWord, type TitleAnim} from './titleset';

type Chosen = TitleProps & {look?: string; anim?: TitleAnim; colour?: string; size?: string; spot?: string; font?: 'title' | 'display' | 'body'};

/** Every way in is calm: it eases out, nothing overshoots, and only transform, opacity and clip move. */
const IN = 16, OUT = 10;
const ease = Easing.bezier(0.22, 1, 0.36, 1);
/** The ways in that move the title as one piece: the style's own word by word entrance is not played under them. */
const WHOLE = new Set<TitleAnim>(['rise', 'wipe', 'pop', 'slide']);
const MOTION: Record<TitleAnim, string> = {rise: 'smooth', type: 'type', words: 'smooth', wipe: 'smooth', pop: 'smooth', slide: 'smooth', sweep: 'smooth'};

const colourOf = (t: Theme, c?: string) => {
  const all: Record<string, string> = {text: t.colors.text, primary: t.colors.primary, secondary: t.colors.info, tertiary: t.colors.alt};
  return c && all[c] ? visible(all[c], t.colors.background, t.colors.text) : undefined;
};

/** The whole title's way in, for the ways that move it as one piece, and for every title a smooth way out. */
export const titleMove = (anim: TitleAnim | undefined, frame: number, dur: number): React.CSSProperties => {
  const p = interpolate(frame, [0, IN], [0, 1], {easing: ease, extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const q = interpolate(frame, [dur - OUT, dur], [1, 0], {easing: Easing.inOut(Easing.cubic), extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const leave = `translateY(${(1 - q) * -1.2}%)`;
  switch (anim) {
    case 'rise': return {opacity: Math.min(p, q), transform: `${leave} translateY(${(1 - p) * 5}%)`};
    case 'wipe': return {clipPath: `inset(-20% ${(1 - p) * 100}% -20% 0)`, opacity: q, transform: leave};
    case 'pop': return {opacity: Math.min(p, q), transform: `${leave} scale(${0.9 + 0.1 * p})`};
    case 'slide': return {opacity: Math.min(p, q), transform: `${leave} translateX(${(1 - p) * -6}%)`};
    default: return {opacity: q, transform: leave};
  }
};

export const TitleShot: React.FC<{p: Chosen; dur: number}> = ({p, dur}) => {
  const frame = useCurrentFrame();
  const t = useTheme();
  const box = useBox();
  const {tall} = useShape();
  const {look, anim, colour, size, spot, font} = p;
  const theme = useMemo(() => {
    if (!look && !anim && !colour && !font) return t;
    const ink = colourOf(t, colour);
    return {
      ...t,
      parts: {...(t.parts ?? cleanParts), ...(look ? {title: look} : {}), ...(anim ? {motion: MOTION[anim]} : {})},
      colors: ink ? {...t.colors, text: ink} : t.colors,
      fonts: font && t.fonts[font] ? {...t.fonts, title: t.fonts[font]} : t.fonts,
    } as Theme;
  }, [t, look, anim, colour, font]);
  const touch = useMemo<TitleTouch>(() => ({scale: sizeOf(size), ...(anim === 'words' ? {gap: 2.4} : {}), ...(anim === 'sweep' ? {mark: 'fill' as const} : {}), ...(anim && WHOLE.has(anim) ? {whole: true} : {})}), [size, anim]);
  const shown: TitleProps = anim === 'sweep' ? {...p, accent: sweepWord(p.text, p.accent)} : p;
  const where = useMemo(() => (spot ? spotBox(box, spot, tall) : box), [box, spot, tall]);
  return (
    <ThemeProvider theme={theme}>
      <BoxProvider value={where}>
        <TitleTouchProvider value={touch}>
          <AbsoluteFill style={titleMove(anim, frame, dur)}><StyledTitle p={shown} /></AbsoluteFill>
        </TitleTouchProvider>
      </BoxProvider>
    </ThemeProvider>
  );
};
