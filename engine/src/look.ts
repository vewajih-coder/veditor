// A look he makes himself: the colours he pastes, the fonts he picks, and the examples that inspired it.
// Saved as <projects folder>/_VEditor/looks/<id>/look.json, so any project can reuse it. Font files he picks are copied to
// _VEditor/looks/fonts. Saved ones are called "my-<something>". A changed built-in look is saved under its own name
// ("paper-red"), next to the original, which stays in theme.ts: deleting the file brings the original back.
import type {StyleParts} from './styles';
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

export const LIST_STYLES = {numbers: 'Numbers', checks: 'Check marks', cards: 'Cards', line: 'Side line'} as const;
export type ListStyle = keyof typeof LIST_STYLES;
/** What moves quietly behind the graphics. */
export const LOOPS = {drift: 'Soft light', grid: 'Moving grid', dots: 'Dots', lines: 'Slow lines', plain: 'Plain'} as const;
export type Loop = keyof typeof LOOPS;

/** How subtitles group their words and what happens to the spoken one. Sizes are for a 9:16 frame 1080 wide. The last
 *  eight follow the presets of auto-captions-skill (social-media-skills, MIT). `wear` is what each one starts with. */
type Caption = {
  label: string; about: string; words: number; chars: number; lines: 1 | 2; size: number; pause?: number;
  /** What shows the spoken word: its colour, the colour of all words so far, a pill behind it, or nothing. */
  lit?: 'word' | 'said' | 'pill';
  /** Words come in as they are spoken. */
  reveal?: boolean; pop?: boolean; caps?: boolean; lower?: boolean; weight?: number;
  wear?: {font: string; text: string; active: string; edge: SubtitleStyle['edge']};
};
const heavy = (font: string, active: string) => ({font, text: '#FFFFFF', active, edge: {kind: 'outline' as const, color: '#000000'}});
export const CAPTIONS = {
  'word-pop': {label: 'Word pop', about: 'A few words, each one growing in as it is said.', words: 4, chars: 14, lines: 1, size: 84, lit: 'word', reveal: true, pop: true},
  karaoke: {label: 'Karaoke', about: 'A short line that fills with colour as it is spoken.', words: 6, chars: 22, lines: 1, size: 60, lit: 'said'},
  line: {label: 'Line', about: 'A plain line, with no colour on the spoken word.', words: 8, chars: 22, lines: 1, size: 60},
  boxed: {label: 'Boxed', about: 'A short line on a box.', words: 6, chars: 22, lines: 1, size: 60, lit: 'word'},
  highlight: {label: 'Highlight', about: 'One to three words with a thick outline, the spoken one in yellow. The usual look of TikTok, Reels and Shorts.', words: 3, chars: 18, lines: 1, size: 84, lit: 'word', pause: 0.3, wear: heavy('Poppins', '#FFD43B')},
  bold: {label: 'Bold', about: 'Big, narrow capitals, one or two words at a time, the spoken one in green. For high energy.', words: 2, chars: 14, lines: 1, size: 118, lit: 'word', caps: true, weight: 400, pause: 0.25, wear: heavy('Anton', '#4ADE80')},
  pill: {label: 'Pill', about: 'Up to four words, the spoken one on a coloured pill. Clean, and easy to put your colour on.', words: 4, chars: 22, lines: 1, size: 78, lit: 'pill', weight: 700, pause: 0.3, wear: heavy('Poppins', '#7C3AED')},
  reveal: {label: 'Reveal', about: 'Words appear as they are said, over up to two lines. Calm and good for explainers.', words: 7, chars: 20, lines: 2, size: 72, reveal: true, weight: 700, pause: 0.4, wear: heavy('Poppins', '#FFFFFF')},
  'two-line': {label: 'Two lines', about: 'Two short lines, the spoken word in cyan. For fast speech and longer videos.', words: 7, chars: 22, lines: 2, size: 70, lit: 'word', pause: 0.35, wear: heavy('Poppins', '#22D3EE')},
  clean: {label: 'Clean', about: 'Whole sentences on a soft dark band, up to two lines. For YouTube and LinkedIn.', words: 14, chars: 42, lines: 2, size: 50, weight: 600, wear: {font: 'Inter', text: '#FFFFFF', active: '#FFFFFF', edge: {kind: 'box', color: '#14141A'}}},
  minimal: {label: 'Minimal', about: 'Quiet lower-case words with a soft shadow and no outline. For calm voices.', words: 4, chars: 24, lines: 1, size: 60, lower: true, weight: 500, pause: 0.35, wear: {font: 'Inter', text: '#FFFFFF', active: '#FFFFFF', edge: {kind: 'none', color: '#000000'}}},
  'one-word': {label: 'One word', about: 'One huge word at a time. Strong for a hook, tiring after half a minute.', words: 1, chars: 14, lines: 1, size: 150, caps: true, weight: 400, pause: 0.2, wear: heavy('Anton', '#FFFFFF')},
} satisfies Record<string, Caption>;
export type CaptionName = keyof typeof CAPTIONS;
export const captionOf = (name: string): Caption => (CAPTIONS as Record<string, Caption>)[name] ?? CAPTIONS['word-pop'];
export type SubtitleStyle = {
  style: CaptionName;
  font: LookFont;
  text: Hex;
  /** The word being spoken. */
  active: Hex;
  edge: {kind: 'none' | 'outline' | 'box'; color: Hex};
  /** `y` is the centre of the subtitle, 0 at the top and 1 at the bottom, used when place is "custom". */
  position: {place: 'bottom' | 'lower-third' | 'middle' | 'top' | 'custom'; y?: number};
  /** False: no full stops, commas, question marks or quotes on screen. Apostrophes and hyphens inside a word stay. */
  punctuation?: boolean;
};

/** A word without its punctuation: "world," "(yes)" and "end." lose the marks; "don't" and "well-known" keep theirs. */
export const unpunctuated = (w: string): string => w.replace(/[.,!?;:"“”‘’«»…()[\]{}۔،؟]|(?<![\p{L}\p{N}])['’-]+|['’-]+(?![\p{L}\p{N}])|^[—–-]+$/gu, '');

/** Parts of the frame the apps cover with their own buttons and captions, as a share of the height. */
export const SAFE = {'16:9': {top: 0.06, bottom: 0.06}, '9:16': {top: 0.13, bottom: 0.21}} as const;

/** The strip kept free for subtitles, as a share of the height. */
export const SUBTITLE_HEIGHT = {'16:9': 0.14, '9:16': 0.1} as const;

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
  /** A whole style, or only colours and fonts to put on one. Missing in older files, see kindOf. */
  kind?: 'style' | 'set';
  colors: {primary: Hex; secondary: Hex; tertiary: Hex; background: Hex; text: Hex};
  fonts: LookFonts;
  /** Used by every project with this look that does not choose its own. */
  subtitles?: SubtitleStyle;
  /** The built-in look that supplies everything not chosen here, such as timings. */
  base: string;
  /** The animation style, part by part. Left out: the one of `base`. */
  parts?: StyleParts;
  titleStyle?: TitleStyle;
  listStyle?: ListStyle;
  backgroundLoop?: Loop;
  /** In plain words, shown wherever a look is chosen. */
  about?: string;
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

export const readableOn = (bg: Hex): Hex => (contrast('#111111', bg) >= contrast('#FFFFFF', bg) ? '#111111' : '#FFFFFF');

export const isDark = (bg: string) => !isHex(bg) || luminance(bg) < 0.3;

const isHex = (c: string) => /^#[0-9a-f]{6}$/i.test(c);
/** A colour that can not be told from the background (navy on black) is moved towards the text colour until it can. */
export const visible = (color: string, background: string, text: string, least = 2.6): string => {
  if (![color, background, text].every(isHex)) return color;
  let c = color;
  for (let t = 0.1; contrast(c, background) < least && t <= 1; t += 0.1) c = mix(color, text, t);
  return c;
};
/** What to write on a filled shape: the look's own background or text colour, whichever reads better. Black or white when neither does. */
export const inkOn = (fill: string, t: Theme): string => {
  const {background, text} = t.colors;
  if (![fill, background, text].every(isHex)) return background;
  const best = (list: string[]) => list.reduce((a, b) => (contrast(b, fill) > contrast(a, fill) ? b : a));
  const own = best([background, text]);
  return contrast(own, fill) >= 4 ? own : best([own, '#FFFFFF', '#111111']);
};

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
    ...chosen({parts: t.parts, listStyle: t.listStyle, backgroundLoop: t.backgroundLoop, subtitles: t.subtitles}),
    colors: {primary: t.colors.primary.toUpperCase(), secondary: t.colors.info.toUpperCase(), tertiary: t.colors.alt.toUpperCase(), background: t.colors.background.toUpperCase(), text: t.colors.text.toUpperCase()},
  };
};

/** Without what was left out, so a theme that was not changed stays exactly the same. */
const chosen = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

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
    ...chosen({listStyle: look.listStyle ?? base.listStyle, backgroundLoop: look.backgroundLoop ?? base.backgroundLoop, subtitles: look.subtitles ?? base.subtitles, parts: look.parts ?? base.parts}),
    ...(look.about ? {about: look.about} : {}),
  };
};

/** Subtitles that suit a look when nothing was chosen: its own text font, white with a dark edge, its main colour on the spoken word. */
export const defaultSubtitles = (t: Theme): SubtitleStyle => {
  const file = t.fontFiles?.find((f) => f.family === t.fonts.body)?.file;
  return {
    style: 'word-pop',
    font: file ? {family: t.fonts.body, source: 'file', file} : {family: t.fonts.body, source: 'google'},
    text: '#FFFFFF',
    active: luminance(t.colors.primary) > 0.18 ? t.colors.primary.toUpperCase() : '#FFD400',
    edge: {kind: 'outline', color: '#111111'},
    position: {place: 'bottom'},
  };
};
