// Nine seconds that show a style at work, made of the same scenes a video is made of: its title, a list, a comparison and
// a sentence. Played live in the app wherever a style is chosen or changed.
import React, {useMemo} from 'react';
import {defaultSubtitles, type SubtitleStyle} from './look';
import {Story} from './story/Story';
import {spread} from './story/words';
import {resolveTheme, type Theme} from './theme';

export const SAMPLE = {fps: 30, frames: 282, width: 1920, height: 1080};

const SAID = ['Every video starts with one clear question.', 'Then we find the facts, plan the scenes and draw them.', 'Less time at the desk, and more videos on Friday.', 'So show one idea at a time.'];
const scenes = (title: string) => [
  {start: 0, end: 2.5, type: 'title', props: {text: title, accent: title.trim().split(' ').pop(), kicker: 'One clear question'}},
  {start: 2.5, end: 5, type: 'list', props: {title: 'How it is made', items: [{text: 'Find the facts'}, {text: 'Plan the scenes', at: 0.5}, {text: 'Draw and render', at: 1}]}},
  {start: 5, end: 7.4, type: 'bars', props: {title: 'Minutes saved', unit: 'min', bars: [{label: 'Monday', value: 24}, {label: 'Friday', value: 52}]}},
  {start: 7.4, end: 9.4, type: 'statement', props: {text: 'Show one idea at a time', accent: 'one idea'}},
];

/** `subtitles`: shown as well, with the words they would have. True takes those of the theme. */
export const LookSample: React.FC<{theme: Theme | string; palette?: Theme | string | null; title?: string; subtitles?: SubtitleStyle | true | null; urdu?: string | null}> = ({theme, palette, title = 'Make It Make Sense', subtitles, urdu}) => {
  const list = useMemo(() => scenes(title), [title]);
  const words = useMemo(() => list.flatMap((s, i) => spread(SAID[i], s.start + 0.1, s.end - 0.2)), [list]);
  const t = useMemo(() => resolveTheme(theme, palette), [theme, palette]);
  const shown = subtitles === true ? t.subtitles ?? defaultSubtitles(t) : subtitles ?? null;
  return <Story mode="story" theme={theme} palette={palette} scenes={list} words={shown ? words : undefined} subtitles={shown} urdu={urdu} />;
};
