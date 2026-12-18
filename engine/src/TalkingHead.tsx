import React from 'react';
import {AbsoluteFill, Audio, OffthreadVideo, Sequence, Series, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {Media} from './components/diagrams';
import {BEHIND, OverlayLayer} from './components/registry';
import {ensureFonts} from './fonts';
import {easeInOut} from './lib/anim';
import {ThemeProvider, asset, useTheme} from './lib/context';
import type {CameraKey, Layout, Segment, TalkingHeadProject} from './schema';
import {resolveTheme} from './theme';

type Rect = {x: number; y: number; w: number; h: number; r: number; border: number};
// Speaker positions measured from the reference (scaled to 1920x1080).
const RECTS: Record<Layout, Rect> = {
  full: {x: 0, y: 0, w: 1920, h: 1080, r: 0, border: 0},
  pipRight: {x: 1290, y: 170, w: 520, h: 700, r: 14, border: 1},
  pipTop: {x: 612, y: 40, w: 696, h: 392, r: 14, border: 1},
  circle: {x: 1540, y: 700, w: 330, h: 330, r: 165, border: 0},
  hidden: {x: 1705, y: 865, w: 0, h: 0, r: 0, border: 0},
};

const lerp = (a: Rect, b: Rect, t: number): Rect => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t,
  w: a.w + (b.w - a.w) * t,
  h: a.h + (b.h - a.h) * t,
  r: a.r + (b.r - a.r) * t,
  border: a.border + (b.border - a.border) * t,
});

/** Where the speaker box is at `frame`: morph from the previous layout over 8 frames. */
const cameraAt = (keys: CameraKey[], frame: number, fps: number) => {
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  let i = sorted.findIndex((k, j) => frame >= k.at * fps && (j === sorted.length - 1 || frame < sorted[j + 1].at * fps));
  if (i < 0) i = 0;
  const cur = sorted[i] ?? {at: 0, layout: 'full' as Layout};
  const prev = sorted[i - 1];
  const morph = cur.morphFrames ?? 8;
  const t = prev ? interpolate(frame, [cur.at * fps, cur.at * fps + morph], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: easeInOut}) : 1;
  const rect = prev ? lerp(RECTS[prev.layout], RECTS[cur.layout], t) : RECTS[cur.layout];
  return {rect, zoom: cur.zoom ?? 1, layout: cur.layout};
};

/** The studio backdrop behind panels: navy room, soft top light, faint dot grid. */
const Studio: React.FC = () => {
  const theme = useTheme();
  return (
    <AbsoluteFill style={{background: `radial-gradient(ellipse at 50% 0%, #1c2c4a 0%, ${theme.colors.background} 60%, #04070d 100%)`}}>
      <AbsoluteFill style={{backgroundImage: 'radial-gradient(rgba(255,255,255,0.06) 1px, transparent 1px)', backgroundSize: '28px 28px'}} />
      <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 6, background: `linear-gradient(90deg, transparent, ${theme.colors.primary}88, transparent)`}} />
    </AbsoluteFill>
  );
};

/** Placeholder speaker used until real footage is supplied. */
const PlaceholderSpeaker: React.FC = () => {
  const frame = useCurrentFrame();
  const theme = useTheme();
  const nod = Math.sin(frame / 9) * 4;
  return (
    <AbsoluteFill style={{background: 'linear-gradient(180deg, #1d3050, #0c1628)', alignItems: 'center', justifyContent: 'flex-end'}}>
      <div style={{position: 'absolute', top: 0, left: 0, right: 0, height: 8, background: theme.colors.primary, opacity: 0.6}} />
      <div style={{width: 300, height: 300, borderRadius: 150, background: '#2b3b57', marginBottom: -20, transform: `translateY(${nod}px)`}} />
      <div style={{width: 760, height: 380, borderRadius: '380px 380px 0 0', background: '#22314b'}} />
    </AbsoluteFill>
  );
};

/** The raw footage, cut down to the kept segments and laid end to end. */
const SpeakerTrack: React.FC<{segments: Segment[]; zoom: number}> = ({segments, zoom}) => {
  const {fps} = useVideoConfig();
  if (!segments.length || !segments[0].src) return <PlaceholderSpeaker />;
  return (
    <AbsoluteFill style={{transform: `scale(${zoom})`}}>
      <Series>
        {segments.map((s, i) => (
          <Series.Sequence key={i} durationInFrames={Math.max(1, Math.round((s.out - s.in) * fps))}>
            <OffthreadVideo src={asset(s.src!)} trimBefore={Math.round(s.in * fps)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};

const Speaker: React.FC<{p: TalkingHeadProject}> = ({p}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const theme = useTheme();
  const {rect, zoom} = cameraAt(p.camera, frame, fps);
  if (rect.w < 2) return null;
  // Inner footage is always rendered at 1920x1080 and cropped by the box (cover-style).
  const scale = Math.max(rect.w / 1920, rect.h / 1080);
  return (
    <div style={{position: 'absolute', left: rect.x, top: rect.y, width: rect.w, height: rect.h, borderRadius: rect.r, overflow: 'hidden', boxShadow: rect.r ? '0 25px 70px rgba(0,0,0,0.55)' : undefined, border: rect.border > 0.01 ? `1px solid ${theme.colors.primary}${Math.round(0.5 * rect.border * 255).toString(16).padStart(2, '0')}` : undefined}}>
      <div style={{position: 'absolute', left: '50%', top: '50%', width: 1920, height: 1080, transform: `translate(-50%, -50%) scale(${scale})`}}>
        <SpeakerTrack segments={p.segments} zoom={zoom} />
      </div>
      {rect.border > 0.01 && <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: 5, background: theme.colors.primary, opacity: rect.border, boxShadow: `0 0 18px ${theme.colors.primary}`}} />}
    </div>
  );
};

/** Full-frame screen recording / b-roll with an optional slow zoom. */
const Screens: React.FC<{p: TalkingHeadProject}> = ({p}) => {
  const {fps} = useVideoConfig();
  return (
    <>
      {(p.screens ?? []).map((c, i) => {
        const dur = Math.max(1, Math.round((c.end - c.start) * fps));
        return (
          <Sequence key={i} from={Math.round(c.start * fps)} durationInFrames={dur} name={`screen ${i + 1}`}>
            <ZoomFill zoom={c.zoom ?? 1} dur={dur} fx={c.focusX ?? 0.5} fy={c.focusY ?? 0.5}>
              <Media src={c.src} label={c.label ?? 'screen recording'} />
            </ZoomFill>
          </Sequence>
        );
      })}
    </>
  );
};
const ZoomFill: React.FC<{zoom: number; dur: number; fx: number; fy: number; children: React.ReactNode}> = ({zoom, dur, fx, fy, children}) => {
  const frame = useCurrentFrame();
  const s = interpolate(frame, [0, Math.min(dur, 20)], [1, zoom], {extrapolateRight: 'clamp', easing: easeInOut});
  return <AbsoluteFill style={{transform: `scale(${s})`, transformOrigin: `${fx * 100}% ${fy * 100}%`}}>{children}</AbsoluteFill>;
};

/** Talking-head mode: raw face footage in; layouts, panels, titles and transitions on top. */
export const TalkingHead: React.FC<TalkingHeadProject> = (p) => {
  const theme = resolveTheme(p.theme ?? 'studio-gold');
  void ensureFonts(Object.values(theme.fonts), theme.fontFiles);
  return (
    <ThemeProvider theme={theme}>
      <AbsoluteFill style={{background: theme.colors.background, fontFamily: theme.fonts.body}}>
        <Studio />
        <Screens p={p} />
        {/* panels that sit beside the speaker go under it; everything else (titles, captions, cards) goes on top */}
        <OverlayLayer overlays={p.overlays} filter={(o) => BEHIND.has(o.type)} />
        <Speaker p={p} />
        <OverlayLayer overlays={p.overlays} filter={(o) => !BEHIND.has(o.type)} />
        {p.logo && (
          <div style={{position: 'absolute', right: 40, top: 30, color: theme.colors.text, opacity: 0.8, fontSize: 24, fontWeight: 700, fontFamily: theme.fonts.body}}>{p.logo}</div>
        )}
        {p.music && <Audio src={asset(p.music)} volume={p.musicVolume ?? 0.08} loop />}
      </AbsoluteFill>
    </ThemeProvider>
  );
};
