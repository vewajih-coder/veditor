// A whole video from its storyboard: the look's background, one scene at a time, subtitles and the voice.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {URDU_FILE, ensureFonts} from '../fonts';
import {ThemeProvider, asset, useTheme} from '../lib/context';
import {inkOn, visible, type SubtitleStyle} from '../look';
import {cleanParts} from '../styles';
import {resolveTheme, type Theme} from '../theme';
import {BUSY, Background, Finish} from './Background';
import {BoxProvider, sceneBox} from './kit';
import {scenes} from './scenes';
import {Subtitles} from './Subtitles';
import {WithCast} from './style/cast';
import {Cover, sceneMove} from './style/change';
import {Pens} from './style/material';
import type {StoryProject} from './types';

/** Main colours that can be told from the background. */
const seen = (t: Theme): Theme => {
  const c = t.colors, see = (x: string) => visible(x, c.background, c.text);
  return {...t, fills: {primary: c.primary, info: c.info, alt: c.alt}, colors: {...c, primary: see(c.primary), info: see(c.info), alt: see(c.alt), negative: see(c.negative)}};
};
/** The theme with one of its colours as the whole background: every scene of a flat-colour style gets the next one. */
const turned = (t: Theme, n: number): Theme => {
  const c = t.colors, k = n % 4;
  if (!k) return t;
  const background = [c.background, c.info, c.primary, c.text][k], text = k === 3 ? c.background : inkOn(background, t);
  return seen({...t, colors: {...c, background, text, muted: `color-mix(in srgb, ${text} 74%, ${background})`, primary: k === 2 ? c.background : c.primary, info: k === 1 ? c.alt : c.info, alt: k === 1 ? c.primary : c.alt, tape: text, tapeText: background}});
};
const MEASURE = '.ve-fitting, .ve-fitting * {transform: none !important} .ve-fitting .ve-loose {display: none !important}';

/** Draws nothing until the look's fonts are here, because text is measured to fit its box. */
export const Stage: React.FC<{theme: Theme; subtitles?: SubtitleStyle | null; urdu?: string | null; starts?: number[]; turn?: number; children: React.ReactNode}> = ({theme: chosen, subtitles, urdu, starts, turn, children}) => {
  const theme = useMemo(() => seen(chosen), [chosen]);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Loading the fonts'));
  const {width, height} = useVideoConfig();
  const files = JSON.stringify([theme.fonts, theme.fontFiles, subtitles?.font, urdu]);
  useEffect(() => {
    let on = true;
    const own = subtitles?.font.source === 'file' && subtitles.font.file ? [{family: subtitles.font.family, file: subtitles.font.file}] : [];
    void ensureFonts([...Object.values(theme.fonts), ...(subtitles ? [subtitles.font.family] : [])], [...(theme.fontFiles ?? []), ...own, ...(urdu ? [{family: URDU_FILE, file: urdu}] : [])]).then(() => on && setReady(true));
    return () => void (on = false);
  }, [files]);
  // Only after the scenes are on the page, never between the fonts and the drawing.
  useEffect(() => {
    if (ready) continueRender(handle);
  }, [ready]);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.colors.background, overflow: 'hidden'}}>
        <style>{MEASURE}</style>
        <Pens />
        <Background starts={starts} turn={turn} />
        {ready && <BoxProvider value={sceneBox(width, height, subtitles)}>{children}</BoxProvider>}
        <Finish />
      </AbsoluteFill>
    </ThemeProvider>
  );
};

export const Scene: React.FC<{type: string; props: Record<string, any>; dur: number; turn?: number; first?: boolean; last?: boolean}> = ({type, props, dur, turn = 0, first = true, last = true}) => {
  const frame = useCurrentFrame();
  const t = useTheme();
  const {change, backdrop, cast} = t.parts ?? cleanParts;
  const theme = useMemo(() => (backdrop === 'flat' ? turned(t, turn) : t), [t, turn, backdrop]);
  const Drawn = scenes[type];
  if (!Drawn) return null;
  // A slow push keeps a held picture alive.
  const push = type === 'image' ? 1 : interpolate(frame, [0, dur], [1, 1.022]);
  const inside = <AbsoluteFill style={{transform: `scale(${push})`}}><Drawn p={props} dur={dur} /></AbsoluteFill>;
  return (
    <ThemeProvider theme={theme}>
      {BUSY.has(backdrop) && type !== 'title' && type !== 'image' && <AbsoluteFill style={{background: `color-mix(in srgb, ${t.colors.background} 66%, transparent)`, opacity: Math.min(1, frame / 8, (dur - frame) / 5)}} />}
      <AbsoluteFill style={sceneMove(change, frame, dur, first)}>
        {theme !== t && <AbsoluteFill style={{background: theme.colors.background}} />}
        {cast === 'person' || cast === 'robot' || cast === 'stick' ? <WithCast type={type}>{inside}</WithCast> : inside}
      </AbsoluteFill>
      <Cover change={change} frame={frame} dur={dur} first={first} last={last} theme={t} turn={turn} />
    </ThemeProvider>
  );
};

export const Story: React.FC<StoryProject> = (p) => {
  const theme = useMemo(() => resolveTheme(p.theme, p.palette), [p.theme, p.palette]);
  const {fps} = useVideoConfig();
  const subtitles = p.subtitles === undefined ? theme.subtitles ?? null : p.subtitles;
  const starts = p.scenes.map((s) => Math.round(s.start * fps));
  return (
    <Stage theme={theme} subtitles={subtitles} urdu={p.urdu} starts={starts} turn={p.turn}>
      {p.scenes.map((s, i) => {
        const from = Math.round(s.start * fps);
        const dur = Math.max(1, Math.round(s.end * fps) - from);
        return <Sequence key={s.id ?? i} from={from} durationInFrames={dur} name={s.id ?? s.type}><Scene type={s.type} props={s.props} dur={dur} turn={(p.turn ?? 0) + i} first={i === 0} last={i === p.scenes.length - 1} /></Sequence>;
      })}
      {subtitles && p.words && <Subtitles words={p.words} look={subtitles} />}
      {p.voice && <Audio src={asset(p.voice)} />}
    </Stage>
  );
};
