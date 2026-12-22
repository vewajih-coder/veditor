// What goes over his own recording: the recording itself, graphics on a card beside him, and name titles.
import React from 'react';
import {AbsoluteFill, Img, OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig} from 'remotion';
import {enter} from '../lib/anim';
import {asset, useTheme} from '../lib/context';
import type {SubtitleStyle} from '../look';
import {BoxProvider, ShapeProvider, sceneBox, useBox} from './box';
import {face, raised} from './kit';
import type {NameTitle, StoryProject} from './types';

type Side = NonNullable<NonNullable<StoryProject['footage']>['face']>;

export const Footage: React.FC<{src: string; face?: Side}> = ({src, face: at = 'centre'}) => {
  const style: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: `${{left: 22, centre: 50, right: 78}[at]}% 50%`};
  return <AbsoluteFill style={{background: '#000'}}>{/\.(jpe?g|png|webp)(\?|$)/i.test(src) ? <Img src={asset(src)} style={style} /> : <OffthreadVideo src={asset(src)} style={style} />}</AbsoluteFill>;
};

/** Inside the card a scene has a frame of its own, 1080 wide, and uses the layout for narrow frames. */
const WIDE = 1080;

/** A graphic beside him in 16:9, on the side he is not. In 9:16 it stands centred in the lower half, clear of his face. */
export const BesideCard: React.FC<{face?: Side; place?: [number, number, number, number] | null; dur: number; children: React.ReactNode}> = ({face: at = 'centre', place, dur, children}) => {
  const {width: W, height: H} = useVideoConfig();
  const frame = useCurrentFrame();
  const t = useTheme();
  const box = useBox(), tall = H > W;
  const w = tall ? box.w : W * 0.31, h = tall ? box.h * 0.4 : Math.min(box.h, H * 0.74);
  let left = tall ? box.x : at === 'right' ? W * 0.05 : W * 0.95 - w, top = tall ? box.y + box.h - h : box.y + (box.h - h) / 2;
  // The free space found in his video: the card is as big as fits there, at most the usual size, centred in it.
  let cw = w, ch = h;
  if (place) {
    const [px, py, pw, ph] = place, room = {x: px * W, y: py * H, w: pw * W, h: ph * H};
    const fit = Math.min(1, room.w / w, room.h / h);
    cw = w * fit; ch = h * fit;
    left = room.x + (room.w - cw) / 2; top = room.y + (room.h - ch) / 2;
  }
  const scale = cw / WIDE, high = ch / scale;
  const come = enter(frame, 0, 13), go = enter(dur - frame, 0, 9), shown = Math.min(come, go);
  const way = tall ? `translateY(${(1 - come) * 46}px)` : `translateX(${(1 - come) * (at === 'right' ? -60 : 60)}px)`;
  return (
    <div style={{position: 'absolute', left, top, width: cw, height: ch, opacity: shown, transform: way, borderRadius: 26, overflow: 'hidden', background: t.colors.background, boxShadow: '0 24px 70px rgba(0,0,0,0.38), 0 4px 14px rgba(0,0,0,0.22)'}}>
      <div style={{position: 'absolute', left: 0, top: 0, width: WIDE, height: high, transform: `scale(${scale})`, transformOrigin: '0 0'}}>
        <ShapeProvider value={{W: WIDE, H: high, tall: true}}><BoxProvider value={{x: 84, y: 84, w: WIDE - 168, h: high - 168}}>{children}</BoxProvider></ShapeProvider>
      </div>
    </div>
  );
};

/** Who is speaking: low on the left in 16:9, centred in 9:16, always above the subtitles. */
export const NameTitles: React.FC<{list: NameTitle[]; subtitles?: SubtitleStyle | null}> = ({list, subtitles}) => {
  const {fps} = useVideoConfig();
  return list.map((n) => {
    const from = Math.round(n.start * fps), dur = Math.max(12, Math.round(n.end * fps) - from);
    return <Sequence key={n.id} from={from} durationInFrames={dur} name={n.name}><NameCard n={n} dur={dur} subtitles={subtitles} /></Sequence>;
  });
};
const NameCard: React.FC<{n: NameTitle; dur: number; subtitles?: SubtitleStyle | null}> = ({n, dur, subtitles}) => {
  const {width: W, height: H} = useVideoConfig();
  const frame = useCurrentFrame();
  const t = useTheme();
  const tall = H > W, box = sceneBox(W, H, subtitles), u = Math.min(W, H) / 1080;
  const open = Math.min(enter(frame, 0, 14), enter(dur - frame, 0, 10)), text = Math.min(enter(frame, 7, 12), enter(dur - frame, 3, 8));
  // Long names get smaller rather than leaving the safe zone.
  const size = Math.min(54 * u, (tall ? box.w : W * 0.42) / Math.max(8, n.name.length) / 0.6);
  const bar = t.fills?.primary ?? t.colors.primary;
  return (
    <div style={{position: 'absolute', left: box.x, width: box.w, bottom: H - box.y - box.h, display: 'flex', justifyContent: tall ? 'center' : 'flex-start'}}>
      <div style={{display: 'flex', borderRadius: 14 * u, overflow: 'hidden', background: raised(t), boxShadow: '0 14px 40px rgba(0,0,0,0.3)', clipPath: tall ? `inset(0 ${(1 - open) * 50}% round ${14 * u}px)` : `inset(0 ${(1 - open) * 100}% 0 0 round ${14 * u}px)`}}>
        {!tall && <div style={{flex: 'none', width: 12 * u, background: bar}} />}
        <div style={{padding: `${20 * u}px ${34 * u}px`, opacity: text, textAlign: tall ? 'center' : 'start', borderBottom: tall ? `${8 * u}px solid ${bar}` : undefined}}>
          <div dir="auto" style={{...face(t, n.name, 'title'), fontSize: size, color: t.colors.text, whiteSpace: 'nowrap'}}>{n.name}</div>
          {n.role && <div dir="auto" style={{marginTop: 6 * u}}><span style={{...face(t, n.role, 'body', 600), fontSize: Math.min(size * 0.58, (tall ? box.w - 70 * u : W * 0.42) / Math.max(8, n.role.length) / 0.52), color: t.colors.muted}}>{n.role}</span></div>}
        </div>
      </div>
    </div>
  );
};
