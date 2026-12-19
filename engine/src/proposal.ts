// What an AI proposes for a style, checked value by value. Anything it got wrong stays as it was.
import {CAPTIONS, contrast, parseHex, type CaptionName, type Look, type LookFont, type LookFonts, type SubtitleStyle} from './look.ts';
import {PARTS, styles, type PartName, type StyleParts} from './styles.ts';

type Any = Record<string, any>;
const isObject = (x: unknown): x is Any => !!x && typeof x === 'object' && !Array.isArray(x);

export const proposed = (look: Look, answer: unknown, fonts: string[]): {look: Look; said: string} => {
  const a = isObject(answer) ? answer : {};
  const hex = (v: unknown, was: string) => (typeof v === 'string' && parseHex(v)) || was;
  const own = [look.fonts.heading, ...('body' in look.fonts ? [look.fonts.body] : []), ...('subheading' in look.fonts ? [look.fonts.subheading] : [])];
  const font = (v: unknown, was: LookFont): LookFont => {
    const family = isObject(v) ? String(v.family ?? '') : '';
    return own.find((f) => f.family === family) ?? (fonts.includes(family) ? {family, source: 'google'} : was);
  };
  const c = isObject(a.colors) ? a.colors : {};
  const colors = {primary: hex(c.primary, look.colors.primary), secondary: hex(c.secondary, look.colors.secondary), tertiary: hex(c.tertiary, look.colors.tertiary), background: hex(c.background, look.colors.background), text: hex(c.text, look.colors.text)};
  // Text nobody can read is worse than the colours he had.
  const readable = contrast(colors.text, colors.background) >= 3;
  const f = isObject(a.fonts) ? a.fonts : {};
  const heading = font(f.heading, look.fonts.heading);
  const body = font(f.body, 'body' in look.fonts ? look.fonts.body : heading);
  const picked: LookFonts = f.count === 1 ? {count: 1, heading} : f.count === 2 ? {count: 2, heading, body} : f.count === 3 ? {count: 3, heading, subheading: font(f.subheading, body), body} : look.fonts;
  const next: Look = {...look, colors: readable ? colors : look.colors, fonts: picked, name: look.name || String(a.name ?? '').slice(0, 60), about: typeof a.about === 'string' && a.about ? a.about.slice(0, 300) : look.about};
  if (look.kind !== 'set') {
    const base = typeof a.base === 'string' && a.base in styles ? a.base : look.base;
    const parts = {...(look.parts ?? styles[look.base]?.parts ?? styles.clean.parts)} as Record<PartName, string>;
    const asked = isObject(a.parts) ? a.parts : {};
    for (const k of Object.keys(PARTS) as PartName[]) if (String(asked[k]) in PARTS[k].options) parts[k] = String(asked[k]);
    next.parts = parts as StyleParts;
    if (!look.id) next.base = base;
  }
  const s = a.subtitles;
  if (isObject(s) && String(s.style) in CAPTIONS) {
    const was = look.subtitles;
    const edge = isObject(s.edge) ? s.edge : {}, place = isObject(s.position) ? String(s.position.place) : '';
    next.subtitles = {
      style: s.style as CaptionName, font: font(s.font, was?.font ?? body), text: hex(s.text, was?.text ?? '#FFFFFF'), active: hex(s.active, was?.active ?? colors.primary),
      edge: {kind: ['none', 'outline', 'box'].includes(edge.kind) ? edge.kind : 'outline', color: hex(edge.color, '#111111')},
      position: ['bottom', 'lower-third', 'middle', 'top'].includes(place) ? {place: place as SubtitleStyle['position']['place']} : was?.position ?? {place: 'bottom'},
    };
  }
  return {look: next, said: typeof a.said === 'string' ? a.said.slice(0, 600) : ''};
};
