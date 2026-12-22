import type {ListStyle, Loop, SubtitleStyle} from './look';
import {localAbout, localThemes} from '../local/themes';
import {autoEditorThemes} from '../local/themes-auto-editor';
import {cleanParts, styles, type StyleParts} from './styles';

// A theme controls the whole look. Swap themes to give a topic its own identity.
export type TitleStyle = 'tape' | 'bar' | 'underline' | 'plain' | 'frame';

export type Theme = {
  name: string;
  /** How its people are drawn: "line" outlines in the style's ink, "flat" in the style's own colours, "colour" a cartoon in full colour. */
  people?: 'line' | 'flat' | 'colour';
  /** How it looks and moves, in plain words. Shown wherever a look is chosen. */
  about?: string;
  colors: {
    primary: string; // highlight / "after" / current value
    negative: string; // "before" / bad
    info: string; // illustrations, console, neutral callouts
    alt: string; // a second series
    text: string;
    muted: string;
    panel: string; // card background
    scrim: string; // darkening behind overlays
    background: string; // chapter cards / fallback background
    tape: string; // title tape paper
    tapeText: string;
  };
  fonts: {
    display: string; // big numbers, titles
    body: string; // quotes, card text
    mono: string; // labels, sources, typewriter
    title: string; // chapter / cold open titles
    serif?: string; // italic accent words in layered type (TypeStack, captions "serif" variant)
  };
  /** Short-form (9:16) defaults: the client's approved caption look, saved with the brand. */
  reel?: {
    captionVariant?: 'caps' | 'serif' | 'native' | 'pill';
    captionY?: number; // centre of the caption line, 0-1 of frame height (keep inside the safe zone)
    captionSize?: number; // px at 1080x1920
    captionMaxChars?: number; // words are grouped up to this many characters (SOP: 7)
    emphasisColor?: string; // colour of emphasised caption words ('primary' or a hex)
  };
  /** Fonts he chose as files. `file` is a path or URL by the time it is drawn. */
  fontFiles?: {family: string; file: string}[];
  /** The main colours as chosen, when those in `colors` were moved to be readable. Set while drawing. */
  fills?: {primary: string; info: string; alt: string};
  /** The animation style it is drawn in, part by part. Left out: clean motion. */
  parts?: StyleParts;
  titleStyle: TitleStyle;
  listStyle?: ListStyle;
  backgroundLoop?: Loop;
  subtitles?: SubtitleStyle;
  motion: {
    enterFrames: number; // default entry duration
    exitFrames: number; // default exit fade
    staggerFrames: number; // gap between related elements
  };
};

export const themes: Record<string, Theme> = {
  'amber-night': {
    name: 'amber-night',
    about: 'Near-black stage with amber highlights. Hand-written marker titles on a strip of grey tape, tall condensed numbers. Quick, punchy entrances.',
    colors: {
      primary: '#F5A623',
      negative: '#FF4D4D',
      info: '#5EC8F2',
      alt: '#9BE15D',
      text: '#F4F4F2',
      muted: '#A3A3A8',
      panel: 'rgba(16,17,22,0.82)',
      scrim: 'rgba(0,0,0,0.35)',
      background: '#0B0C10',
      tape: '#D9D9D6',
      tapeText: '#1B1C20',
    },
    fonts: {display: 'Barlow Condensed', body: 'Inter', mono: 'JetBrains Mono', title: 'Permanent Marker'},
    titleStyle: 'tape',
    motion: {enterFrames: 9, exitFrames: 3, staggerFrames: 6},
  },
  'mint-lab': {
    name: 'mint-lab',
    about: 'Very dark green with fresh mint highlights. Clean, wide technical titles with a solid bar. Fast and crisp.',
    colors: {
      primary: '#3DDC97',
      negative: '#FF6B6B',
      info: '#7AA2FF',
      alt: '#FFD166',
      text: '#EEF6F2',
      muted: '#93A39B',
      panel: 'rgba(8,20,16,0.82)',
      scrim: 'rgba(0,10,6,0.38)',
      background: '#07110D',
      tape: '#3DDC97',
      tapeText: '#062016',
    },
    fonts: {display: 'Space Grotesk', body: 'Inter', mono: 'IBM Plex Mono', title: 'Space Grotesk'},
    titleStyle: 'bar',
    motion: {enterFrames: 8, exitFrames: 3, staggerFrames: 5},
  },
  // Talking-head studio look: navy room, warm gold accents, framed titles.
  'studio-gold': {
    name: 'studio-gold',
    about: 'Deep navy room with warm gold accents. Plain bold titles inside a thin frame. Steady and professional.',
    colors: {
      primary: '#F2A541',
      negative: '#FF5C5C',
      info: '#7FB2FF',
      alt: '#5FD3A6',
      text: '#F5F3EE',
      muted: '#9AA3B5',
      panel: 'rgba(14,20,36,0.86)',
      scrim: 'rgba(4,8,18,0.55)',
      background: '#0A1222',
      tape: '#F2A541',
      tapeText: '#0A1222',
    },
    fonts: {display: 'Inter', body: 'Inter', mono: 'JetBrains Mono', title: 'Inter'},
    titleStyle: 'frame',
    motion: {enterFrames: 8, exitFrames: 4, staggerFrames: 5},
  },
  // Warm dark look from the third talking-head reference: brown-black, coral accent, serif titles.
  'warm-ink': {
    name: 'warm-ink',
    about: 'Brown-black paper feel with a coral accent. Elegant serif titles inside a thin frame. Slower and softer.',
    colors: {
      primary: '#E8775A',
      negative: '#D9534F',
      info: '#8FB8DE',
      alt: '#E9C46A',
      text: '#F3EDE6',
      muted: '#A89C92',
      panel: 'rgba(32,24,20,0.88)',
      scrim: 'rgba(10,6,4,0.5)',
      background: '#17110E',
      tape: '#E8775A',
      tapeText: '#17110E',
    },
    fonts: {display: 'Inter', body: 'Inter', mono: 'JetBrains Mono', title: 'Playfair Display'},
    titleStyle: 'frame',
    motion: {enterFrames: 10, exitFrames: 4, staggerFrames: 6},
  },
  'paper-red': {
    name: 'paper-red',
    about: 'Charcoal stage with strong red and navy. Tall poster-style titles with an underline. Measured, with fast exits.',
    colors: {
      primary: '#E63946',
      negative: '#6C757D',
      info: '#1D3557',
      alt: '#2A9D8F',
      text: '#FFFFFF',
      muted: '#D6D6D6',
      panel: 'rgba(20,20,20,0.85)',
      scrim: 'rgba(0,0,0,0.3)',
      background: '#121212',
      tape: '#F1FAEE',
      tapeText: '#E63946',
    },
    fonts: {display: 'Oswald', body: 'Inter', mono: 'IBM Plex Mono', title: 'Bebas Neue'},
    titleStyle: 'underline',
    motion: {enterFrames: 10, exitFrames: 3, staggerFrames: 7},
  },
  // Looks kept on this PC only (engine/local/themes.ts), such as a client's.
  ...localThemes,
  // The 12 looks from the Premiere Auto Editor (../presets), as "ae-<preset>" themes.
  ...autoEditorThemes,
};

for (const [name, about] of Object.entries(localAbout)) if (themes[name]) themes[name].about = about;

/** A style with the colours and fonts it comes with. */
export const themeOfStyle = (id: string): Theme | undefined => {
  const s = styles[id];
  return s && {name: s.id, about: s.about, people: PEOPLE[s.id] ?? 'flat', ...s.look, parts: s.parts};
};

/** Styles whose world is drawn in lines get line people; cartoon and game worlds keep people in full colour. Every other one dresses them in its own colours. */
const PEOPLE: Record<string, Theme['people']> = Object.fromEntries([
  ...['scenes-1', 'hook-1', 'one-line', 'minimalistic', 'dan-koe', 'dark-story', 'blueprint', 'graph-paper', 'whiteboard', 'chalkboard', 'terminal', 'stick-figure', 'graph', 'editorial'].map((id) => [id, 'line' as const]),
  ...['cartoon', 'comic', 'sims', 'roblox', 'clay', 'zack-d-films', 'pixel', 'ps2', 'minecraft', 'low-poly', 'pop-up-book', 'flat-vector'].map((id) => [id, 'colour' as const]),
]);

/** The colours and fonts of one theme on the animation style of another. */
export const dressed = (style: Theme, set: Theme): Theme => ({
  ...style, colors: set.colors, fonts: set.fonts, fontFiles: set.fontFiles,
  // A strip, frame or line under the title belongs to the plain style only.
  titleStyle: (style.parts ?? cleanParts).title === 'own' ? set.titleStyle : style.titleStyle,
});

/** `set`: other colours and fonts than the style's own. */
export const resolveTheme = (t: string | Partial<Theme> | undefined, set?: string | Partial<Theme> | null): Theme => {
  if (set) return dressed(resolveTheme(t), resolveTheme(set));
  if (!t) return themes['amber-night'];
  if (typeof t === 'string') return themes[t] ?? themeOfStyle(t) ?? themes['amber-night'];
  const base = themes[t.name ?? 'amber-night'] ?? themeOfStyle(t.name!) ?? themes['amber-night'];
  return {
    ...base,
    ...t,
    colors: {...base.colors, ...(t.colors ?? {})},
    fonts: {...base.fonts, ...(t.fonts ?? {})},
    motion: {...base.motion, ...(t.motion ?? {})},
    reel: {...(base.reel ?? {}), ...(t.reel ?? {})},
  } as Theme;
};
