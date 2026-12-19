// A few seconds that show a style at work. A style with graphics of its own shows those, about something that suits it. The
// others show the general set. Played live in the app wherever a style is chosen or changed.
import React, {useMemo} from 'react';
import {defaultSubtitles, type SubtitleStyle} from './look';
import {KITS} from './story/kits';
import {Story} from './story/Story';
import type {SceneItem} from './story/types';
import {spread} from './story/words';
import {resolveTheme, type Theme} from './theme';

const SAID = ['Every video starts with one clear question.', 'Then we find the facts, plan the scenes and draw them.', 'Less time at the desk, and more videos on Friday.', 'So show one idea at a time.'];
const general = (title: string): SceneItem[] => [
  {start: 0, end: 2.5, type: 'title', props: {text: title, accent: title.trim().split(' ').pop(), kicker: 'One clear question'}},
  {start: 2.5, end: 5, type: 'list', props: {title: 'How it is made', items: [{text: 'Find the facts'}, {text: 'Plan the scenes', at: 0.5}, {text: 'Draw and render', at: 1}]}},
  {start: 5, end: 7.4, type: 'bars', props: {title: 'Minutes saved', unit: 'min', bars: [{label: 'Monday', value: 24}, {label: 'Friday', value: 52}]}},
  {start: 7.4, end: 9.4, type: 'statement', props: {text: 'Show one idea at a time', accent: 'one idea'}},
];

/** How long the sample of a style is, and which frame stands for it. */
export const sampleOf = (theme: Theme | string, palette?: Theme | string | null) => {
  const own = KITS[resolveTheme(theme, palette).parts?.kit ?? 'own']?.sample;
  return {fps: 30, width: 1920, height: 1080, frames: Math.round((own ? own.scenes[own.scenes.length - 1].end : 9.4) * 30), still: own?.still ?? 62};
};

/** `subtitles`: shown as well, with the words they would have. True takes those of the theme. `title`: words of his own on the title. */
export const LookSample: React.FC<{theme: Theme | string; palette?: Theme | string | null; title?: string; subtitles?: SubtitleStyle | true | null; urdu?: string | null; still?: number}> = ({theme, palette, title, subtitles, urdu}) => {
  const t = useMemo(() => resolveTheme(theme, palette), [theme, palette]);
  const kit = t.parts?.kit ?? 'own';
  const list = useMemo(() => {
    const own = KITS[kit]?.sample.scenes;
    return own ? own.map((s) => (title && s.type === 'title' ? {...s, props: {...s.props, text: title, accent: title.trim().split(' ').pop()}} : s)) : general(title || 'Make It Make Sense');
  }, [title, kit]);
  const words = useMemo(() => list.flatMap((s, i) => spread(SAID[i % SAID.length], s.start + 0.1, s.end - 0.2)), [list]);
  const shown = subtitles === true ? t.subtitles ?? defaultSubtitles(t) : subtitles ?? null;
  return <Story mode="story" theme={theme} palette={palette} scenes={list} words={shown ? words : undefined} subtitles={shown} urdu={urdu} />;
};
