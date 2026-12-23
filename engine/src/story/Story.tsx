// A whole video from its storyboard: the look's background, one scene at a time, subtitles and the voice.
import React, {useEffect, useMemo, useState} from 'react';
import {AbsoluteFill, Audio, Sequence, continueRender, delayRender, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {URDU_FILE, ensureFonts} from '../fonts';
import {ThemeProvider, asset, useTheme} from '../lib/context';
import {CastProvider, SceneStart} from './Character';
import {defaultSubtitles, inkOn, visible, type SubtitleStyle} from '../look';
import {cleanParts} from '../styles';
import {resolveTheme, type Theme} from '../theme';
import {BUSY, Background, Finish} from './Background';
import {BoxProvider, sceneBox} from './kit';
import {BusyCtx, ClearCtx} from './anim/studio3d';
import {KITS, plain} from './kits';
import {scenes} from './scenes';
import {Subtitles} from './Subtitles';
import {WithCast} from './style/cast';
import {Cover, sceneMove} from './style/change';
import {BesideCard, Footage, NameTitles} from './Over';
import {Pens} from './style/material';
import {crossing, level, loops, speech, under} from './sound';
import {applyTitles} from './titleset';
import {storyEnd, type StoryProject} from './types';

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
export const Stage: React.FC<{theme: Theme; subtitles?: SubtitleStyle | null; urdu?: string | null; starts?: number[]; turn?: number; footage?: StoryProject['footage']; clear?: boolean; /** Another style drawn in this video, whose fonts are loaded too. */ also?: Theme | null; children: React.ReactNode}> = ({theme: chosen, subtitles, urdu, starts, turn, footage, clear, also, children}) => {
  const theme = useMemo(() => seen(chosen), [chosen]);
  const [ready, setReady] = useState(false);
  const [handle] = useState(() => delayRender('Loading the fonts'));
  const {width, height} = useVideoConfig();
  const files = JSON.stringify([theme.fonts, theme.fontFiles, subtitles?.font, urdu, also?.fonts]);
  useEffect(() => {
    let on = true;
    const own = subtitles?.font.source === 'file' && subtitles.font.file ? [{family: subtitles.font.family, file: subtitles.font.file}] : [];
    void ensureFonts([...Object.values(theme.fonts), ...Object.values(also?.fonts ?? {}), ...(subtitles ? [subtitles.font.family] : [])], [...(theme.fontFiles ?? []), ...(also?.fontFiles ?? []), ...own, ...(urdu ? [{family: URDU_FILE, file: urdu}] : [])]).then(() => on && setReady(true));
    return () => void (on = false);
  }, [files]);
  // Only after the scenes are on the page, never between the fonts and the drawing.
  useEffect(() => {
    if (ready) continueRender(handle);
  }, [ready]);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: clear ? undefined : theme.colors.background, overflow: 'hidden'}}>
        <style>{MEASURE}</style>
        <Pens />
        {clear ? null : footage ? <Footage {...footage} /> : <Background starts={starts} turn={turn} />}
        {ready && <BoxProvider value={sceneBox(width, height, subtitles)}>{children}</BoxProvider>}
        {!footage && !clear && <Finish />}
      </AbsoluteFill>
    </ThemeProvider>
  );
};

const later = (x: any, by: number): any => (Array.isArray(x) ? x.map((y) => later(y, by)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === 'at' && typeof v === 'number' ? Math.max(0, v - by) : later(v, by)])) : x);

/** They have their own camera, and fill the frame. */
const PICTURES = new Set(['image', 'gallery', 'wipe', 'page']);

/** Calms a busy background while a graphic is on it. */
const Veil: React.FC<{type: string; dur: number}> = ({type, dur}) => {
  const frame = useCurrentFrame(), t = useTheme();
  if (KITS[(t.parts ?? cleanParts).kit]?.scenes[type] || !BUSY.has((t.parts ?? cleanParts).backdrop) || type === 'title' || PICTURES.has(type)) return null;
  return <AbsoluteFill style={{background: `color-mix(in srgb, ${t.colors.background} 66%, transparent)`, opacity: Math.max(0, Math.min(1, frame / 8, (dur - frame) / 5))}} />;
};

export const Scene: React.FC<{type: string; props: Record<string, any>; dur: number; turn?: number; first?: boolean; last?: boolean; veil?: boolean}> = ({type, props, dur, turn = 0, first = true, last = true, veil = true}) => {
  const frame = useCurrentFrame();
  const t = useTheme();
  // A title with a look chosen in the Titles tab is drawn in that look, not by the style's graphics.
  const {change, backdrop, cast, kit} = t.parts ?? cleanParts, own = (type === 'title' && props.look ? undefined : KITS[kit]?.scenes[type]) as React.FC<{p: any; dur: number}> | undefined;
  // "colours" are this scene's own, asked for in a note.
  const theme = useMemo(() => {
    const base = backdrop === 'flat' ? turned(t, turn) : t;
    return props.colours ? {...base, colors: {...base.colors, ...props.colours}} : base;
  }, [t, turn, backdrop, props.colours]);
  const {fps} = useVideoConfig();
  // The style's own drawing of it. Else the general one, in the material of the style.
  const other = own || type in scenes || !plain[type] ? null : plain[type](props);
  const Drawn = own ?? (type === 'title' && props.look ? undefined : KITS[kit]?.scenes[other?.type ?? type]) ?? scenes[other?.type ?? type];
  // The whole graphic can wait. Its parts count from the start of the scene, so they come that much sooner after it.
  const wait = Math.min(Math.max(0, Math.round((Number(props.at) || 0) * fps)), Math.max(0, dur - fps));
  const p = useMemo(() => { const given = other?.props ?? props; return wait ? later(given, wait / fps) : given; }, [props, wait, fps, own]);
  if (!Drawn) return null;
  // A slow push keeps a held picture alive.
  const push = PICTURES.has(type) ? 1 : interpolate(frame, [0, dur], [1, 1.022]);
  const inside = <AbsoluteFill style={{transform: `scale(${push})`}}>{wait ? <Sequence from={wait} layout="none"><Drawn p={p} dur={dur - wait} /></Sequence> : <Drawn p={p} dur={dur} />}</AbsoluteFill>;
  return (
    <ThemeProvider theme={theme}>
      {veil && <Veil type={type} dur={dur} />}
      <AbsoluteFill style={sceneMove(change, frame, dur, first)}>
        {theme.colors.background !== t.colors.background && <AbsoluteFill style={{background: theme.colors.background}} />}
        {!own && (cast === 'person' || cast === 'robot' || cast === 'stick') ? <WithCast type={type}>{inside}</WithCast> : inside}
      </AbsoluteFill>
      <Cover change={change} frame={frame} dur={dur} first={first} last={last} theme={t} turn={turn} />
    </ThemeProvider>
  );
};

/** A whole scene over the footage: the look's background comes along and fades. */
const Covering: React.FC<{dur: number; turn: number; children: React.ReactNode}> = ({dur, turn, children}) => {
  const frame = useCurrentFrame(), t = useTheme();
  return <AbsoluteFill style={{opacity: Math.min(1, (frame + 1) / 7, (dur - frame) / 7), background: t.colors.background}}><Background starts={[0]} turn={turn} />{children}<Finish /></AbsoluteFill>;
};

/** The music, lower while somebody speaks, and the sound effects, each with its loudest moment at its time. */
const Sounds: React.FC<{project: StoryProject}> = ({project}) => {
  const {bed, effects, words} = project, {fps} = useVideoConfig(), long = storyEnd(project);
  const said = useMemo(() => speech(words ?? []), [words]);
  return (
    <>
      {bed && loops(bed, long).map((l) => (
        <Sequence key={l.at} from={Math.round(l.at * fps)} durationInFrames={Math.max(1, Math.round(l.long * fps))} layout="none">
          <Audio src={asset(bed.file)} startFrom={Math.round((bed.from || 0) * fps)} volume={(f) => Math.min(1, level(bed, said, l.at + f / fps, long) * crossing(l, f / fps))} />
        </Sequence>
      ))}
      {effects?.map((e) => {
        const from = Math.round((e.at - e.peak) * fps);
        return <Sequence key={e.id} from={Math.max(0, from)} durationInFrames={Math.max(1, Math.ceil(e.seconds * fps) + Math.min(0, from))} layout="none"><Audio src={asset(e.file)} startFrom={Math.max(0, -from)} volume={(f) => Math.min(1, under(e, said, Math.max(0, from) / fps + f / fps))} /></Sequence>;
      })}
    </>
  );
};

export const Story: React.FC<StoryProject> = (p) => {
  const theme = useMemo(() => resolveTheme(p.theme, p.palette), [p.theme, p.palette]);
  const {fps} = useVideoConfig();
  const on = (track?: string) => !p.only || !track || p.only.includes(track);
  // Where the graphics leave room for the subtitles stays the same when only one track is shown.
  const subtitles = useMemo(() => {
    const s = p.subtitles === 'default' ? theme.subtitles ?? defaultSubtitles(theme) : p.subtitles === undefined ? theme.subtitles ?? null : p.subtitles;
    // Middle captions belong over a face. Over full graphics they would sit on the subject, so they go to the bottom.
    const placed = s && !p.footage && s.position?.place === 'middle' ? {...s, position: {place: 'bottom' as const}} : s;
    return placed && p.punctuation === false ? {...placed, punctuation: false} : placed;
  }, [p.subtitles, p.punctuation, p.footage, theme]);
  const list = useMemo(() => applyTitles(p.scenes, p.titles), [p.scenes, p.titles]);
  const starts = list.map((s) => Math.round(s.start * fps));
  // The opening, about the first 30 seconds, may be drawn in a style of its own (the Intro track).
  const opening = useMemo(() => (p.opening ? resolveTheme(p.opening.theme, null) : null), [p.opening]);
  return (
    <Stage theme={theme} also={opening} subtitles={subtitles} urdu={p.urdu} starts={starts} turn={p.turn} footage={p.footage} clear={p.clear}><BusyCtx.Provider value={p.busy ?? 'calm'}><ClearCtx.Provider value={!!p.clear}><CastProvider designs={p.cast} mouths={p.mouths}>
      {list.map((s, i) => {
        const from = Math.round(s.start * fps);
        const dur = Math.max(1, Math.round(s.end * fps) - from);
        // On its own, what is under the graphics keeps its calm spots, so the graphics can be laid over it again.
        if (p.only?.includes('base') && !p.footage) return <Sequence key={s.id ?? i} from={from} durationInFrames={dur}><Veil type={s.type} dur={dur} /></Sequence>;
        if (!on(s.track)) return null;
        const turn = (p.turn ?? 0) + i;
        // Over footage every graphic comes and goes by itself, so nothing slides in from a scene that is not there.
        const alone = !!p.footage || !!p.clear;
        const drawn = <Scene type={s.type} props={s.props} dur={dur} turn={turn} first={alone || i === 0} last={alone || i === list.length - 1} veil={!p.clear || !!p.footage} />;
        const scene = <SceneStart from={from}>{opening && p.opening && s.start < p.opening.until ? <ThemeProvider theme={opening}>{drawn}</ThemeProvider> : drawn}</SceneStart>;
        return (
          <Sequence key={s.id ?? i} from={from} durationInFrames={dur} name={s.id ?? s.type}>
            {!p.footage ? scene : s.show === 'beside' ? <BesideCard face={p.footage.face} place={s.place} dur={dur}>{scene}</BesideCard> : <Covering dur={dur} turn={turn}>{scene}</Covering>}
          </Sequence>
        );
      })}
      {(p.layers ?? []).map((s, i) => {
        if (!on(s.track) || (p.only?.includes('base') && !p.footage)) return null;
        const from = Math.round(s.start * fps), dur = Math.max(1, Math.round(s.end * fps) - from), turn = (p.turn ?? 0) + list.length + i;
        const drawn = <SceneStart from={from}><Scene type={s.type} props={s.props} dur={dur} turn={turn} first last veil={!p.clear || !!p.footage} /></SceneStart>;
        // A layer on its own track. With the others it covers what is under it for its time, so nothing is drawn over anything.
        return (
          <Sequence key={`layer-${s.id ?? i}`} from={from} durationInFrames={dur} name={`layer ${s.id ?? s.type}`}>
            {p.footage && s.show === 'beside' ? <BesideCard face={p.footage.face} place={s.place} dur={dur}>{drawn}</BesideCard> : p.clear || s.alpha ? drawn : <Covering dur={dur} turn={turn}>{drawn}</Covering>}
          </Sequence>
        );
      })}
      {p.names?.length && on('names') ? <NameTitles list={p.names} subtitles={subtitles} /> : null}
      {subtitles && p.words && on('captions') && <Subtitles words={p.words} look={subtitles} backing={theme.colors.background} />}
      {p.voice && <Audio src={asset(p.voice)} />}
      <Sounds project={p} />
    </CastProvider></ClearCtx.Provider></BusyCtx.Provider></Stage>
  );
};
