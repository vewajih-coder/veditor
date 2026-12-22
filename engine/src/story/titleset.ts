// The Titles track (t3): one look and one way in for the whole video, and what each title changes on top. Kept in
// project.json as `titles`, read by Story.tsx in the app and by props_of() in studio/film.py for the export.
import {PARTS, type StyleParts} from '../styles.ts';
import type {Box} from './box.ts';
import type {SceneItem} from './types.ts';

export const TITLE_ANIMS = {
  rise: 'Soft rise', type: 'Type-on', words: 'Word by word', wipe: 'Mask wipe', pop: 'Scale pop', slide: 'Slide', sweep: 'Highlight sweep',
} as const;
export type TitleAnim = keyof typeof TITLE_ANIMS;
/** 'style': what the video's style draws. The others are the title parts of styles.ts. */
export type TitleLook = 'style' | StyleParts['title'];
export const TITLE_LOOKS: Record<TitleLook, string> = {style: 'As the style draws it', ...PARTS.title.options};

/** Where a title may sit. Only inside the safe zone, never at an edge or in the top left where labels go. */
export const TITLE_SPOTS = {centre: 'Centre', upper: 'Upper middle', lower: 'Lower middle', left: 'Left side', right: 'Right side'} as const;
export type TitleSpot = keyof typeof TITLE_SPOTS;
export const TITLE_SIZES = {small: 'Small', medium: 'Medium', large: 'Large'} as const;
export type TitleSize = keyof typeof TITLE_SIZES;
/** Colours of the style's own palette. */
export const TITLE_COLOURS = {text: 'Text', primary: 'Main colour', secondary: 'Second colour', tertiary: 'Third colour'} as const;
export type TitleColour = keyof typeof TITLE_COLOURS;
export const TITLE_FONTS = {title: 'Title font', display: 'Display font', body: 'Body font'} as const;
export type TitleFont = keyof typeof TITLE_FONTS;

/** What one title changes. Text, highlight and times replace the storyboard's. */
export type TitleEdit = {look?: TitleLook; anim?: TitleAnim; colour?: TitleColour; size?: TitleSize; spot?: TitleSpot; font?: TitleFont; text?: string; accent?: string; start?: number; end?: number};
export type TitleSet = {look?: TitleLook; anim?: TitleAnim; each?: Record<string, TitleEdit>};
/** A saved title style, kept beside his own styles. */
export type MyTitleStyle = {id: string; name: string; look: TitleLook; anim: TitleAnim; colour?: TitleColour; size?: TitleSize; font?: TitleFont; spot?: TitleSpot};

/** The same rule as noStop() in values.ts: no full stop at the end, an ellipsis stays. */
const noStop = (s: string) => s.trim().replace(/(?<!\.)[.۔]$/, '');

const SIZE: Record<TitleSize, number> = {small: 0.78, medium: 1, large: 1.16};
export const sizeOf = (s?: string) => SIZE[s as TitleSize] ?? 1;
/** Shortest time a title stays, in seconds. */
export const LEAST = 1;

/** Lines kept as typed, without empty ones, extra spaces or a full stop at the end of any line. */
export const cleanTitle = (text: string) => text.split('\n').map((l) => noStop(l.replace(/\s+/g, ' '))).filter(Boolean).join('\n');

const pick = <T extends string>(v: unknown, all: Record<T, string>): T | undefined => (typeof v === 'string' && v in all ? (v as T) : undefined);

/** The props a title is drawn with: the storyboard's, the video's choices, then its own. */
export const titleProps = (props: Record<string, any>, set: TitleSet | null | undefined, edit: TitleEdit = {}): Record<string, any> => {
  const out: Record<string, any> = {...props};
  const look = pick(edit.look, TITLE_LOOKS) ?? pick(set?.look, TITLE_LOOKS) ?? pick(props.look, TITLE_LOOKS);
  const anim = pick(edit.anim, TITLE_ANIMS) ?? pick(set?.anim, TITLE_ANIMS) ?? pick(props.anim, TITLE_ANIMS);
  if (look && look !== 'style') out.look = look;
  else delete out.look;
  if (anim) out.anim = anim;
  for (const [k, all] of [['colour', TITLE_COLOURS], ['size', TITLE_SIZES], ['spot', TITLE_SPOTS], ['font', TITLE_FONTS]] as const) {
    const v = pick(edit[k], all as Record<string, string>);
    if (v) out[k] = v;
  }
  if (typeof edit.text === 'string' && cleanTitle(edit.text)) out.text = edit.text;
  if (typeof edit.accent === 'string') out.accent = edit.accent.trim() || undefined;
  out.text = cleanTitle(String(out.text ?? ''));
  return out;
};

/** Titles never overlap each other: a later one waits for the one before, and keeps at least LEAST seconds. */
export const unclash = <S extends {start: number; end: number}>(list: S[]): S[] => {
  const sorted = [...list].sort((a, b) => a.start - b.start);
  let last = -Infinity;
  return sorted.map((s) => {
    const start = Math.max(s.start, last);
    const end = Math.max(s.end, start + LEAST);
    last = end;
    return start === s.start && end === s.end ? s : {...s, start: round(start), end: round(end)};
  });
};
const round = (n: number) => Math.round(n * 1000) / 1000;

const isTitle = (s: {type: string; track?: string}) => s.type === 'title';

/** Every scene, with the title choices put into the titles. */
export const applyTitles = <S extends SceneItem>(scenes: S[], set: TitleSet | null | undefined): S[] => {
  if (!set || (!set.look && !set.anim && !Object.keys(set.each ?? {}).length)) return scenes;
  const timed = scenes.map((s) => {
    if (!isTitle(s)) return s;
    const e = (s.id && set.each?.[s.id]) || {};
    const start = typeof e.start === 'number' && e.start >= 0 ? e.start : s.start;
    const end = typeof e.end === 'number' && e.end > start ? e.end : Math.max(s.end, start + LEAST);
    return {...s, start, end, props: titleProps(s.props, set, e)};
  });
  // unclash() keeps the order of start, so the n-th title by time gets the n-th answer.
  const order = timed.filter(isTitle).sort((a, b) => a.start - b.start);
  const done = unclash(order);
  const moved = new Map(order.map((s, i) => [s, done[i]]));
  return timed.map((s) => (isTitle(s) ? (moved.get(s) as S) : s));
};

/**
 * The part of the scene box a title may use. 9:16 is always centred in the safe zone. In 16:9 a title can sit
 * higher, lower or to a side, but never against an edge and never in the top left corner.
 */
export const spotBox = (box: Box, spot: string | undefined, tall: boolean): Box => {
  const s = (tall ? 'centre' : spot) as TitleSpot | undefined;
  const inset = (x: number, y: number, w: number, h: number): Box => ({x: box.x + box.w * x, y: box.y + box.h * y, w: box.w * w, h: box.h * h});
  switch (s) {
    case 'upper': return inset(0.08, 0.04, 0.84, 0.5);
    case 'lower': return inset(0.08, 0.46, 0.84, 0.5);
    case 'left': return inset(0.02, 0.2, 0.56, 0.6);
    case 'right': return inset(0.42, 0.2, 0.56, 0.6);
    default: return tall ? inset(0.02, 0.1, 0.96, 0.8) : box;
  }
};

/** The word a highlight sweep marks when none was chosen: the longest one. */
export const sweepWord = (text: string, accent?: string) => {
  if (accent?.trim()) return accent;
  const words = text.split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}%$€£]/gu, '')).filter(Boolean);
  return words.reduce((a, b) => (b.length > a.length ? b : a), '');
};

/** Name of a saved title style as its id: plain letters and dashes. */
export const titleStyleId = (name: string) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'title-style';
