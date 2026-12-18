// 9:16 short-form composition (Instagram Reels, TikTok, YouTube Shorts).
//
// Input is a pre-cut, pre-cropped 1080x1920 base video (the `reels` pipeline step makes it), or a
// list of clips for an engagement reel. On top: punch-in camera moves every few seconds (the SOP's
// re-engagement beat for shorts), overlays, word captions, and optionally a subject matte so a
// TypeStack marked `behind` sits between the background and the speaker (text-behind-head depth).
import React from 'react';
import {AbsoluteFill, Audio, OffthreadVideo, Sequence, Series, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {OverlayLayer} from './components/registry';
import {SafeZone, WordCaption, type CapWord} from './components/type';
import {ensureFonts} from './fonts';
import {easeInOut} from './lib/anim';
import {ThemeProvider, asset} from './lib/context';
import type {Clip, Overlay} from './schema';
import {resolveTheme, type Theme} from './theme';

/** A camera key: from `at` seconds, scale the frame to `zoom` around (fx, fy). `cut` = jump, no ease. */
export type PunchKey = {at: number; zoom: number; fx?: number; fy?: number; cut?: boolean};

export type ReelProject = {
  mode: 'reel';
  title?: string;
  theme?: string | Partial<Theme>;
  fps?: number;
  width?: number;
  height?: number;
  duration?: number;
  video?: string; // pre-cut 9:16 base video with its audio
  clips?: Clip[]; // engagement reel: clips laid end to end instead of `video`
  subject?: string; // alpha webm of the speaker (same timing as `video`) for text-behind depth
  punch?: PunchKey[];
  captions?: CapWord[]; // word timings on the final timeline
  captionVariant?: 'caps' | 'serif' | 'native' | 'pill';
  overlays: Overlay[];
  music?: string;
  musicVolume?: number;
  guides?: boolean; // draw the safe zone (previews only)
};

const punchAt = (keys: PunchKey[], frame: number, fps: number) => {
  const ks = [...keys].sort((a, b) => a.at - b.at);
  const i = ks.findIndex((k, j) => frame >= k.at * fps && (j === ks.length - 1 || frame < ks[j + 1].at * fps));
  if (i < 0) return {z: 1, fx: 0.5, fy: 0.35};
  const cur = ks[i];
  const prev = ks[i - 1] ?? {at: 0, zoom: 1, fx: 0.5, fy: 0.35};
  const t = cur.cut ? 1 : interpolate(frame, [cur.at * fps, cur.at * fps + 8], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut});
  const fx = (prev.fx ?? 0.5) + ((cur.fx ?? 0.5) - (prev.fx ?? 0.5)) * t;
  const fy = (prev.fy ?? 0.35) + ((cur.fy ?? 0.35) - (prev.fy ?? 0.35)) * t;
  return {z: prev.zoom + (cur.zoom - prev.zoom) * t, fx, fy};
};

const Camera: React.FC<{keys: PunchKey[]; children: React.ReactNode}> = ({keys, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {z, fx, fy} = punchAt(keys, frame, fps);
  return <AbsoluteFill style={{transform: `scale(${z})`, transformOrigin: `${fx * 100}% ${fy * 100}%`}}>{children}</AbsoluteFill>;
};

const Clips: React.FC<{clips: Clip[]}> = ({clips}) => {
  const {fps} = useVideoConfig();
  return (
    <Series>
      {clips.map((c, i) => (
        <Series.Sequence key={i} durationInFrames={Math.max(1, Math.round((c.end - c.start) * fps))}>
          {c.src ? (
            <OffthreadVideo src={asset(c.src)} trimBefore={Math.round((c.trimStart ?? 0) * fps)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          ) : (
            <AbsoluteFill style={{background: '#222', color: '#888', alignItems: 'center', justifyContent: 'center', fontSize: 40}}>{c.label ?? 'clip'}</AbsoluteFill>
          )}
        </Series.Sequence>
      ))}
    </Series>
  );
};

/** Overlays flagged `behind: true` in their props go under the subject matte. */
const isBehind = (o: Overlay) => Boolean((o.props as {behind?: boolean} | undefined)?.behind);

export const Reel: React.FC<ReelProject> = (p) => {
  const theme = resolveTheme(p.theme);
  void ensureFonts(Object.values(theme.fonts), theme.fontFiles);
  const {fps, durationInFrames} = useVideoConfig();
  const keys = p.punch ?? [];
  const base = p.video ? <OffthreadVideo src={asset(p.video)} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : <Clips clips={p.clips ?? []} />;
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.colors.background, fontFamily: theme.fonts.body}}>
        <Camera keys={keys}>{base}</Camera>
        {p.subject && <OverlayLayer overlays={p.overlays} filter={isBehind} />}
        {p.subject && (
          <Camera keys={keys}>
            <OffthreadVideo src={asset(p.subject)} transparent muted style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          </Camera>
        )}
        <OverlayLayer overlays={p.overlays} filter={p.subject ? (o) => !isBehind(o) : undefined} />
        {p.captions && p.captions.length > 0 && (
          <Sequence from={0} durationInFrames={durationInFrames} name="captions" layout="none">
            <WordCaption words={p.captions} variant={p.captionVariant} dur={durationInFrames} />
          </Sequence>
        )}
        {p.music && <Audio src={asset(p.music)} volume={p.musicVolume ?? 0.08} loop />}
        {p.guides && <SafeZone dur={durationInFrames} />}
      </AbsoluteFill>
    </ThemeProvider>
  );
};
export const reelEnd = (p: ReelProject) => {
  if (p.duration) return p.duration;
  const ends = [...p.overlays.map((o) => o.end), ...(p.clips ?? []).map((c) => c.end), ...(p.captions ?? []).map((c) => c.end + 0.4)];
  return Math.max(1, ...ends);
};

