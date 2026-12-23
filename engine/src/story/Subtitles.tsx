// Subtitles in the styles of CAPTIONS (look.ts). Colours, font and place come from the look or from the project.
import React, {useMemo} from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {URDU_FONTS, spelled} from '../fonts';
import {enter} from '../lib/anim';
import {SUBTITLE_HEIGHT, captionOf, readableOn, subtitleY, unpunctuated, type SubtitleStyle} from '../look';
import type {Word} from './types';
import {group, isUrdu, showing} from './words';

/** `backing`: the colour of the page under the graphics. Unboxed subtitles get a soft plate of it, so a drawing's lines never run through the words. */
export const Subtitles: React.FC<{words: Word[]; look: SubtitleStyle; backing?: string}> = ({words, look, backing}) => {
  const {width: W, height: H, fps} = useVideoConfig();
  const frame = useCurrentFrame();
  const t = frame / fps;
  const tall = H > W;
  const format = tall ? '9:16' : '16:9';
  const c = captionOf(look.style);
  const groups = useMemo(() => group(words, c.chars * c.lines * (tall ? 1 : c.lines === 1 && c.words > 4 ? 2 : 1.4), tall ? c.words : c.words === 1 ? 1 : Math.round(c.words * 1.5), c.pause), [words, c, tall]);
  const now = showing(groups, t);
  if (!now) return null;
  const urdu = now.some((w) => isUrdu(w.word));
  const room = W * (tall ? 0.648 : 0.8);
  const plain = (w: string) => (look.punctuation === false ? unpunctuated(w) : w);
  const shown = (w: string) => plain(urdu ? w : c.caps ? w.toUpperCase() : c.lower ? w.toLowerCase() : w);
  // Long words get smaller instead of leaving the safe zone, and two lines never become three.
  const letters = Math.max(...now.map((w) => w.word.length)), all = now.reduce((n, w) => n + w.word.length + 1, 0);
  const wide = /anton|bebas|oswald|condensed/i.test(look.font.family) ? 0.46 : 0.6;
  const font = Math.min(c.size * (tall ? 1 : c.lines === 2 ? 0.8 : 0.88) * (urdu ? 0.8 : 1), room / (letters * wide), (room * c.lines * (c.lines === 2 ? 0.88 : 1)) / (all * wide));
  const {edge} = look;
  const boxed = look.style === 'boxed' || edge.kind === 'box', weight = c.weight ?? 800;
  const started = (w: Word) => t >= w.start - 0.04;
  return (
    <div style={{position: 'absolute', left: (W - room) / 2, width: room, top: subtitleY(look.position, format, SUBTITLE_HEIGHT[format]) * H, transform: 'translateY(-50%)', textAlign: 'center', direction: urdu ? 'rtl' : 'ltr', opacity: enter(frame, Math.round(now[0].start * fps) - 1, 4)}}>
      <span style={{
        display: 'inline-block', fontFamily: urdu ? URDU_FONTS : `'${spelled(look.font.family)}', sans-serif`, fontWeight: urdu ? 400 : weight, fontSize: font, lineHeight: urdu ? 1.9 : 1.2, color: look.text, textWrap: 'balance',
        ...(boxed ? {background: edge.kind === 'none' ? 'rgba(0,0,0,0.72)' : edge.color, padding: '0.2em 0.5em 0.25em', borderRadius: '0.28em'} : {}),
        ...(edge.kind === 'outline' && !boxed ? {WebkitTextStroke: `${Math.round(font * 0.14)}px ${edge.color}`, paintOrder: 'stroke fill'} : {}),
        ...(edge.kind === 'none' && !boxed ? {textShadow: '0 0.04em 0.22em rgba(0,0,0,0.55)'} : {}),
        ...(backing && !boxed ? {background: `color-mix(in srgb, ${backing} 72%, transparent)`, boxShadow: `0 0 0.45em 0.4em color-mix(in srgb, ${backing} 72%, transparent)`, borderRadius: '0.4em', padding: '0 0.2em'} : {}),
      }}>
        {now.map((w, i) => {
          const said = started(w), on = said && (i === now.length - 1 || !started(now[i + 1]));
          const lit = c.lit === 'said' ? said : c.lit === 'word' && on, pill = c.lit === 'pill' && on;
          const p = c.reveal ? enter(frame, Math.round(w.start * fps) - 1, 5) : 1;
          return <React.Fragment key={i}>{i > 0 && ' '}<span style={{display: 'inline-block', color: lit ? look.active : look.text, opacity: p, transform: c.pop ? `scale(${0.82 + p * 0.18})` : undefined, ...(pill ? {background: look.active, color: readableOn(look.active), borderRadius: '0.22em', boxShadow: `0 0 0 0.12em ${look.active}`, WebkitTextStroke: '0'} : {})}}>{shown(w.word)}</span></React.Fragment>;
        })}
      </span>
    </div>
  );
};
