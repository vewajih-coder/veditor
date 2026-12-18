// A look he makes himself: the colours he pastes, the fonts he picks, and the examples that inspired it.
// Saved as <projects folder>/_VEditor/looks/<id>/look.json, so any project can reuse it. Font files he picks are copied to
// _VEditor/looks/fonts. Saved ones are called "my-<something>". A changed built-in look is saved under its own name
// ("paper-red"), next to the original, which stays in theme.ts: deleting the file brings the original back.
import type {Theme, TitleStyle} from './theme';

/** '#RRGGBB', always upper case. Use parseHex on anything typed or pasted. */
export type Hex = string;

export type LookFont = {
  family: string;
  /** google and installed fonts are found by family; a file is copied to looks/fonts and named here. */
  source: 'google' | 'installed' | 'file';
  file?: string;
};

/** One font for everything, heading + body, or heading + subheading + body. */
export type LookFonts =
  | {count: 1; heading: LookFont}
  | {count: 2; heading: LookFont; body: LookFont}
  | {count: 3; heading: LookFont; subheading: LookFont; body: LookFont};

export const fontFor = (f: LookFonts, use: 'heading' | 'subheading' | 'body'): LookFont => {
  if (f.count === 1 || use === 'heading') return f.heading;
  return use === 'subheading' && f.count === 3 ? f.subheading : f.body;
};

export const SUBTITLE_STYLES = ['word-pop', 'karaoke', 'line', 'boxed'] as const;
export type SubtitleStyle = {
  style: (typeof SUBTITLE_STYLES)[number];
  font: LookFont;
  text: Hex;
  /** The word being spoken. */
  active: Hex;
  edge: {kind: 'none' | 'outline' | 'box'; color: Hex};
  /** `y` is the centre of the subtitle, 0 at the top and 1 at the bottom, used when place is "custom". */
  position: {place: 'bottom' | 'lower-third' | 'middle' | 'top' | 'custom'; y?: number};
};

/** Parts of the frame the apps cover with their own buttons and captions, as a share of the height. */
export const SAFE = {'16:9': {top: 0.06, bottom: 0.06}, '9:16': {top: 0.13, bottom: 0.21}} as const;

/** Centre of a subtitle that is `height` tall (share of the frame), kept inside the safe zone whatever was asked for. */
export const subtitleY = (p: SubtitleStyle['position'], format: keyof typeof SAFE, height: number): number => {
  const asked = {bottom: 1, 'lower-third': 0.7, middle: 0.5, top: 0, custom: p.y ?? 0.5}[p.place];
  const {top, bottom} = SAFE[format];
  return Math.min(1 - bottom - height / 2, Math.max(top + height / 2, asked));
};

export type Inspiration = {
  kind: 'image' | 'video' | 'link' | 'folder';
  /** A path on this PC, or the URL of a link. Files are read where they are, never moved or changed. */
  at: string;
  /** What he likes about it. Claude reads this with the example when it plans the storyboard and the animation. */
  note?: string;
};

export type Look = {
  version: 1;
  id: string;
  name: string;
  colors: {primary: Hex; secondary: Hex; tertiary: Hex; background: Hex; text: Hex};
  fonts: LookFonts;
  /** Chosen with the subtitles, in phase 3. */
  subtitles?: SubtitleStyle;
  /** The built-in look that supplies everything not chosen here, such as timings. */
  base: string;
  titleStyle?: TitleStyle;
  listStyle?: string;
  backgroundLoop?: string;
  inspiration: Inspiration[];
};

/** What is on disk: the choices, and the finished theme the renderer uses as it is. */
export type SavedLook = Look & {theme: Theme};

/** Accepts what people paste: "ff7a00", "#FF7A00", "#f70", with spaces around it. Anything else is null. */
export const parseHex = (text: string): Hex | null => {
  const m = /^\s*#?([0-9a-f]{3}|[0-9a-f]{6})\s*$/i.exec(text);
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return '#' + h.toUpperCase();
};

/** Several codes pasted at once ("#111, #222 #333"), in order. */
export const parseHexList = (text: string): Hex[] =>
  text.split(/[\s,;]+/).map(parseHex).filter((h): h is Hex => h !== null);

const rgb = (h: Hex) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const mix = (a: Hex, b: Hex, t: number): Hex => {
  const [x, y] = [rgb(a), rgb(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
};
const alpha = (h: Hex, a: number) => `rgba(${rgb(h).join(',')},${a})`;

const luminance = (h: Hex) => {
  const [r, g, b] = rgb(h).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** WCAG contrast, 1 to 21. The editor warns when text on the background is under 4.5. */
export const contrast = (a: Hex, b: Hex) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

const readableOn = (bg: Hex): Hex => (contrast('#111111', bg) >= contrast('#FFFFFF', bg) ? '#111111' : '#FFFFFF');

const same = (a: string, b: string) => a.toUpperCase() === b.toUpperCase();
const COLORS = {primary: 'primary', secondary: 'info', tertiary: 'alt', background: 'background', text: 'text'} as const;
export type ColorName = keyof typeof COLORS;

/** The choices a ready-made look stands for, so it can be opened in the editor. */
export const lookFromTheme = (t: Theme, id = t.name, name = t.name): Look => {
  const font = (family: string): LookFont => {
    const file = t.fontFiles?.find((f) => f.family === family)?.file;
    return file ? {family, source: 'file', file} : {family, source: 'google'};
  };
  const {title, display, body} = t.fonts;
  const fonts: LookFonts = title === display && display === body ? {count: 1, heading: font(title)}
    : display === body ? {count: 2, heading: font(title), body: font(body)}
    : {count: 3, heading: font(title), subheading: font(display), body: font(body)};
  return {
    version: 1, id, name, base: t.name, fonts, titleStyle: t.titleStyle, inspiration: [],
    colors: {primary: t.colors.primary.toUpperCase(), secondary: t.colors.info.toUpperCase(), tertiary: t.colors.alt.toUpperCase(), background: t.colors.background.toUpperCase(), text: t.colors.text.toUpperCase()},
  };
};

/** Colours that follow from the five (cards, quiet text, the title strip) are only worked out again when one they depend on changed. */
export const themeFromLook = (look: Look, base: Theme): Theme => {
  const {primary, secondary, tertiary, background, text} = look.colors;
  const b = base.colors;
  const paper = !same(background, b.background ?? ''), ink = !same(text, b.text ?? ''), key = !same(primary, b.primary ?? '');
  const light = luminance(background) > 0.4;
  const used = look.fonts.count === 1 ? [look.fonts.heading] : look.fonts.count === 2 ? [look.fonts.heading, look.fonts.body] : [look.fonts.heading, look.fonts.subheading, look.fonts.body];
  return {
    ...base,
    name: look.id,
    colors: {
      ...b, // "negative" stays the base look's: bad news should not take a brand colour
      primary,
      info: secondary,
      alt: tertiary,
      text,
      background,
      muted: paper || ink ? mix(text, background, 0.4) : b.muted,
      panel: paper || ink ? alpha(mix(background, text, 0.06), 0.9) : b.panel,
      scrim: paper ? (light ? 'rgba(255,255,255,0.25)' : alpha(mix(background, '#000000', 0.6), 0.5)) : b.scrim,
      tape: key ? primary : b.tape,
      tapeText: key ? readableOn(primary) : b.tapeText,
    },
    fonts: {...base.fonts, title: fontFor(look.fonts, 'heading').family, display: fontFor(look.fonts, 'subheading').family, body: fontFor(look.fonts, 'body').family},
    fontFiles: used.filter((f) => f.source === 'file' && f.file).map((f) => ({family: f.family, file: f.file!})),
    titleStyle: look.titleStyle ?? base.titleStyle,
  };
};
