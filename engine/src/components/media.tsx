import React from 'react';
import {interpolate} from 'remotion';
import {enter, pop} from '../lib/anim';
import {Kicker, OverlayBase, useOverlay} from './base';
import {Media} from './diagrams';

/**
 * CardWall (talking-head intro, measured): media cards pop in one at a time around the
 * speaker, about every 5 frames, in two side columns, each slightly tilted and gently
 * floating. They all fade out together over 4 frames at the end.
 */
export type CardWallProps = OverlayBase & {items: string[]; every?: number};
export const CardWall: React.FC<CardWallProps> = ({dur, items, every = 5}) => {
  const {frame, outP} = useOverlay(dur);
  const slots = [
    [40, 40], [1520, 60], [40, 330], [1530, 350], [40, 620], [1520, 640],
    [380, 40], [1180, 40], [360, 840], [1200, 860], [40, 880], [1540, 900],
  ];
  return (
    <div style={{position: 'absolute', inset: 0, opacity: outP}}>
      {items.slice(0, slots.length).map((src, i) => {
        const s = pop(frame, 2 + i * every, 10);
        const [x, y] = slots[i];
        const tilt = ((i * 37) % 9) - 4;
        const bob = Math.sin((frame + i * 13) / 22) * 6;
        return (
          <div key={i} style={{position: 'absolute', left: x, top: y + bob, width: 360, height: 203, borderRadius: 12, overflow: 'hidden', transform: `scale(${s}) rotate(${tilt}deg)`, boxShadow: '0 20px 50px rgba(0,0,0,0.55)', border: '2px solid rgba(255,255,255,0.12)'}}>
            <Media src={src} label={`clip ${i + 1}`} />
          </div>
        );
      })}
    </div>
  );
};

/** Mosaic: a wide grid of thumbnails that fills in as a diagonal ripple ("86 styles"). */
export type MosaicProps = OverlayBase & {items: string[]; columns?: number; top?: number; highlight?: number; highlightAt?: number};
export const Mosaic: React.FC<MosaicProps> = ({dur, items, columns = 12, top = 560, highlight, highlightAt = 1.5}) => {
  const {frame, fps, theme, outP} = useOverlay(dur);
  const W = 1680, gap = 10;
  const cw = (W - gap * (columns - 1)) / columns;
  const h = enter(frame, Math.round(highlightAt * fps), 8);
  return (
    <div style={{position: 'absolute', left: 120, top, width: W, display: 'grid', gridTemplateColumns: `repeat(${columns}, ${cw}px)`, gap, opacity: outP, transform: 'perspective(1600px) rotateX(8deg)'}}>
      {items.map((src, i) => {
        const r = Math.floor(i / columns), c = i % columns;
        const p = enter(frame, (r + c) * 1.2, 8);
        const isH = highlight === i;
        return (
          <div key={i} style={{height: cw * 0.5625, borderRadius: 6, overflow: 'hidden', opacity: 0.2 + 0.8 * p * (highlight !== undefined && !isH ? 1 - 0.5 * h : 1), transform: `scale(${isH ? 1 + 0.6 * h : 1})`, zIndex: isH ? 2 : 1, boxShadow: isH ? `0 0 0 3px ${theme.colors.primary}` : undefined}}>
            <Media src={src} label="" />
          </div>
        );
      })}
    </div>
  );
};

/**
 * MediaPanel: the left-hand media box used with the right-side speaker PiP. Optional
 * caption strip ("scene.js · all code") and a REC frame counter in the corner.
 */
export type MediaPanelProps = OverlayBase & {src?: string; caption?: string; rec?: boolean; label?: string; height?: number};
export const MediaPanel: React.FC<MediaPanelProps> = ({dur, src, caption, rec, label, height = 540}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const zoom = interpolate(frame, [0, dur], [1, 1.04]);
  return (
    <div style={{position: 'absolute', left: 170, top: 120, width: 1000, height, borderRadius: 16, overflow: 'hidden', opacity: inP * outP, transform: `translateY(${(1 - inP) * 20}px)`, border: '1px solid rgba(255,255,255,0.14)', boxShadow: '0 30px 80px rgba(0,0,0,0.5)'}}>
      <div style={{position: 'absolute', inset: 0, transform: `scale(${zoom})`}}>
        <Media src={src} label={label ?? 'b-roll'} />
      </div>
      {rec && (
        <div style={{position: 'absolute', left: 18, top: 16, display: 'flex', gap: 10, alignItems: 'center', padding: '4px 10px', borderRadius: 6, background: 'rgba(0,0,0,0.5)'}}>
          <div style={{width: 12, height: 12, borderRadius: 6, background: theme.colors.negative, opacity: Math.floor(frame / 15) % 2 ? 0.4 : 1}} />
          <Kicker size={16} color="#fff">REC {String(frame).padStart(4, '0')}</Kicker>
        </div>
      )}
      {caption && (
        <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: '10px 18px', background: 'linear-gradient(transparent, rgba(0,0,0,0.75))'}}>
          <Kicker size={16} color={theme.colors.text}>{caption}</Kicker>
        </div>
      )}
    </div>
  );
};
