// Photos, clips and web pages (T4b). Full frame and never still: a slow camera on the spot that matters, a mark drawn on it,
// more pictures as they are named, a wipe from before to after, a page that scrolls to the words it is about.
import React, {useId} from 'react';
import {AbsoluteFill, Img, OffthreadVideo, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {easeInOut, enter} from '../lib/anim';
import {asset, useTheme} from '../lib/context';
import {useBox, useShape, type Box} from './box';
import {Fit, In, Words, draw, face, useTimes} from './kit';
import {camera, type Slot} from './slots';
import {hand, useParts} from './style/material';

type S<P> = React.FC<{p: P; dur: number}>;
export const isClip = /\.(mp4|webm|mov|m4v|mkv)(\?|$)/i;
const cover: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover'};
export const Media: React.FC<{src: string; style: React.CSSProperties}> = ({src, style}) => (isClip.test(src) ? <OffthreadVideo src={asset(src)} muted style={style} /> : <Img src={asset(src)} style={style} />);
const place = (b: Box): React.CSSProperties => ({position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, overflow: 'hidden'});

/** A circle, box, arrow, underline or spotlight on what matters, drawn by hand where the style draws by hand. */
const Mark: React.FC<{kind: string; at: [number, number]; w: number; h: number; from: number; size: number; /** Words are under it, so an arrow comes from above. */ above: boolean}> = ({kind, at, w, h, from, size, above}) => {
  const t = useTheme(), frame = useCurrentFrame(), id = useId().replace(/\W/g, '');
  const {material} = useParts();
  const p = draw(frame, from, 18), x = at[0] * w, y = at[1] * h, r = size / 2, pen = size * 0.045;
  const line = {fill: 'none', stroke: t.colors.primary, strokeWidth: pen, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - p, opacity: p > 0 ? 1 : 0};
  if (kind === 'spot') return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', inset: 0, width: w, height: h}}>
      <mask id={id}><rect width={w} height={h} fill="#fff" /><circle cx={x} cy={y} r={r * (2.2 - 1.1 * p)} fill="#000" style={{filter: `blur(${r * 0.06}px)`}} /></mask>
      <rect width={w} height={h} fill="#000" opacity={0.62 * p} mask={`url(#${id})`} />
    </svg>
  );
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{position: 'absolute', inset: 0, width: w, height: h, overflow: 'visible', filter: `drop-shadow(0 ${pen * 0.3}px ${pen * 0.5}px rgba(0,0,0,0.45))`}}>
      <g style={hand(material)}>
        {kind === 'circle' && <path {...line} d={`M${x + r * 0.5} ${y - r * 0.92}C${x - r * 0.6} ${y - r * 1.3} ${x - r * 1.25} ${y - r * 0.4} ${x - r * 1.04} ${y + r * 0.3}S${x + r * 0.2} ${y + r * 1.22} ${x + r * 0.84} ${y + r * 0.62} ${x + r * 0.9} ${y - r * 0.8} ${x - r * 0.1} ${y - r * 1.06}`} />}
        {kind === 'box' && <path {...line} d={`M${x - r} ${y - r * 0.7}h${2 * r}v${1.4 * r}h${-2 * r}Z`} />}
        {kind === 'underline' && <path {...line} d={`M${x - r} ${y + r * 0.35}q${r} ${-r * 0.16} ${2 * r} 0`} />}
        {kind === 'arrow' && (() => {
          // From the side with more room, so the arrow is never outside the picture.
          const sx = x > w / 2 ? -1 : 1, sy = y > h * (above ? 0.3 : 0.5) ? -1 : 1, tx = x + sx * r * 0.5, ty = y + sy * r * 0.5;
          return <><path {...line} d={`M${tx + sx * r * 1.6} ${ty + sy * r * 1.5}Q${tx + sx * r * 0.3} ${ty + sy * r * 1.4} ${tx} ${ty}`} /><path {...line} strokeDashoffset={1 - draw(frame, from + 14, 8)} opacity={frame > from + 14 ? 1 : 0} d={`M${tx - sx * r * 0.12} ${ty + sy * r * 0.62}L${tx} ${ty}L${tx + sx * r * 0.62} ${ty + sy * r * 0.16}`} /></>;
        })()}
      </g>
    </svg>
  );
};

/** One picture filling a frame, with its camera. The mark sits in the picture, so it moves along. */
const Plate: React.FC<{slot: Slot; w: number; h: number; dur: number; move?: string; mark?: boolean; from?: number}> = ({slot, w, h, dur, move, mark = true, from = 0}) => {
  const frame = useCurrentFrame(), {fps} = useVideoConfig();
  const [iw, ih] = slot.size ?? [w, h];
  const k = Math.max(w / iw, h / ih), lw = iw * k, lh = ih * k, focus = slot.focus ?? [0.5, 0.5];
  const how = move ?? slot.move ?? (isClip.test(slot.src!) ? 'in' : ['in', 'out', 'right', 'left'][Math.floor(random(`move${slot.search ?? slot.src}`) * 4)]);
  const long = Math.max(1, dur - from), {s, x, y} = camera(how, Math.min(1, Math.max(0, frame - from) / long), long / fps, [w, h], [lw, lh], focus);
  return (
    <div style={{position: 'absolute', left: 0, top: 0, width: lw, height: lh, transformOrigin: '0 0', transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(5)})`}}>
      <Media src={slot.src!} style={cover} />
      {mark && slot.mark && <Mark kind={slot.mark} above={!!slot.caption} at={focus} w={lw} h={lh} size={Math.min(w, h) * 0.36 / (how === 'closer' ? 1.6 : 1)} from={from + Math.round(fps * (how === 'closer' ? Math.min(3, (long / fps) * 0.6) : 0.7))} />}
    </div>
  );
};

/** A wide picture in a tall frame keeps most of itself: large in the middle, over a soft copy that fills the rest. */
const Filled: React.FC<{slot: Slot; b: Box; dur: number; middle: number}> = ({slot, b, dur, middle}) => {
  const wide = (slot.size?.[0] ?? 1) / (slot.size?.[1] ?? 1);
  if (b.w / b.h > 0.8 || !slot.size || wide < 1.1) return <div style={place(b)}><Plate slot={slot} w={b.w} h={b.h} dur={dur} /></div>;
  const h = b.w / Math.min(wide, 1.05);
  return (
    <div style={place(b)}>
      <div style={{position: 'absolute', inset: -60, filter: 'blur(38px) brightness(0.55) saturate(1.15)'}}><Plate slot={slot} w={b.w + 120} h={b.h + 120} dur={dur} move="out" mark={false} /></div>
      <div style={{...place({x: 0, y: Math.min(b.h - h, Math.max(0, middle - b.y - h / 2)), w: b.w, h}), boxShadow: '0 0 70px rgba(0,0,0,0.5)'}}><Plate slot={slot} w={b.w} h={h} dur={dur} /></div>
    </div>
  );
};

/** Words on a picture, on the colour of the style so they can always be read. */
const Chip: React.FC<{text: string; box: Box; at?: number; align?: 'left' | 'center' | 'right'; top?: boolean}> = ({text, box, at = 10, align = 'center', top}) => {
  const t = useTheme(), {tall} = useShape();
  const h = Math.min(box.h, tall ? 150 : 130);
  return (
    <Fit max={tall ? 54 : 50} what={text} align={align === 'left' ? 'left' : undefined} box={{...box, y: top ? box.y : box.y + box.h - h, h}}>
      <In at={at} from="up" style={{alignSelf: align === 'right' ? 'flex-end' : align === 'left' ? 'flex-start' : undefined, maxWidth: '100%'}}><div data-fit="" style={{...face(t, text, 'body', 700), color: t.colors.text, background: `color-mix(in srgb, ${t.colors.background} 88%, transparent)`, padding: '0.32em 0.65em', borderRadius: '0.28em'}}><Words text={text} at={at} /></div></In>
    </Fit>
  );
};

/** A place he still has to fill. */
const Empty: React.FC<{slot: Slot; b: Box; what?: string}> = ({slot, b, what}) => {
  const t = useTheme(), {tall} = useShape();
  return (
    <div style={{...place(b), boxSizing: 'border-box', border: `4px dashed ${t.colors.muted}`, borderRadius: 24}}>
      {b.w > 160 && b.h > 120 && (
        <Fit max={tall ? 46 : 48} what={slot.search ?? slot.url} box={{x: 24, y: 24, w: b.w - 56, h: b.h - 56}} gap="0.4em">
          <svg viewBox="0 0 20 20" width="2.2em" height="2.2em" fill="none" stroke={t.colors.primary} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4h15v12h-15zM3 14l4.5-4.5 3 3 2-2L17 14M13 7.5h.01" /></svg>
          <div data-fit="" style={{...face(t, slot.search ?? '', 'body', 600), color: t.colors.text}}>{what ?? (slot.kind === 'video' ? 'Clip: ' : 'Picture: ')}{slot.search ?? siteOf(slot.url)}</div>
        </Fit>
      )}
    </div>
  );
};

/** Styles with cards of their own show a picture as a print on them. The plain ones fill the frame. */
const useFramed = () => { const {material} = useParts(); return material !== 'flat' && material !== 'type'; };
const print = (seed: string, on: boolean): React.CSSProperties => (on ? {background: '#FFFFFF', padding: 14, boxSizing: 'border-box', boxShadow: '0 14px 34px rgba(0,0,0,0.34)', transform: `rotate(${((random(seed) - 0.5) * 2.2).toFixed(2)}deg)`} : {});

export const ImageScene: S<Slot> = ({p, dur}) => {
  const frame = useCurrentFrame(), {W, H} = useShape(), box = useBox(), framed = useFramed();
  const words = p.caption && <Chip text={p.caption} box={box} />;
  if (!p.src) return <><Empty slot={p} b={{...box, h: box.h * (p.caption ? 0.74 : 1)}} />{words}</>;
  const room = box.h * (p.caption ? 0.8 : 1);
  // A print takes the shape of a wide picture, so a tall frame needs no filling around it.
  const high = p.size && p.size[0] / p.size[1] >= 1.1 ? Math.min(room, (box.w - 28) / Math.min(p.size[0] / p.size[1], 1.05) + 28) : room;
  const b = framed ? {...box, y: box.y + (room - high) / 2, h: high} : {x: 0, y: 0, w: W, h: H};
  return (
    <>
      {framed ? <In from="up" style={{...place(b), overflow: 'visible'}}><div style={{position: 'absolute', inset: 0, ...print(p.src, true)}}><div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}><Plate slot={p} w={b.w - 28} h={b.h - 28} dur={dur} /></div></div></In>
        : <AbsoluteFill style={{opacity: enter(frame, 0, 10)}}><Filled slot={p} b={b} dur={dur} middle={box.y + (box.h - (p.caption ? 150 : 0)) / 2} /></AbsoluteFill>}
      {words}
    </>
  );
};

/** Two to four pictures. Each one takes its place when it is named, and the others make room. */
export const Gallery: S<{pictures: Slot[]}> = ({p, dur}) => {
  const frame = useCurrentFrame(), {W, H, tall} = useShape(), safe = useBox(), framed = useFramed();
  const list = p.pictures.slice(0, 4), n = list.length;
  const times = useTimes(list, dur, 0).map((x, i) => (i ? Math.max(14, x) : 0));
  const rows = n === 4 ? [[0, 1], [2, 3]] : tall ? list.map((_, i) => [i]) : [list.map((_, i) => i)];
  const open = times.map((at, i) => (i ? enter(frame, at, 20, easeInOut) : 1));
  const all = framed ? safe : {x: 0, y: 0, w: W, h: H}, gap = framed ? 26 : 10;
  const high = rows.map((r) => Math.max(...r.map((i) => open[i]))), sum = high.reduce((a, b) => a + b, 0);
  // Full-frame pictures reach the edges, but the lines between them share out the part no app covers.
  const line = (j: number) => {
    if (j === 0) return all.y;
    if (j === rows.length) return all.y + all.h + gap;
    const c = high.slice(0, j).reduce((a, b) => a + b, 0) / sum, even = all.y + (all.h + gap) * c;
    return even + (safe.y + safe.h * c - even) * high[j];
  };
  return (
    <>
      {rows.map((r, j) => {
        const total = r.reduce((a, i) => a + open[i], 0), y = line(j), h = line(j + 1) - y;
        let x = all.x;
        const row = r.map((i) => {
          const w = total ? (all.w + gap) * open[i] / total : 0, b = {x, y, w: Math.max(0, w - gap), h: Math.max(0, h - gap)};
          x += w;
          if (b.w < 4 || b.h < 4) return null;
          const inner = framed ? {w: Math.max(1, b.w - 28), h: Math.max(1, b.h - 28)} : b, slot = list[i];
          // The words stay in the part of the cell that no app covers.
          const l = Math.max(b.x + 18, safe.x), top = Math.max(b.y + 18, safe.y), chip = {x: l, y: top, w: Math.min(b.x + b.w - 18, safe.x + safe.w) - l, h: Math.min(b.y + b.h - 18, safe.y + safe.h) - top};
          const fx = Math.max(b.x + 10, safe.x), fy = Math.max(b.y + 10, safe.y), free = {x: fx, y: fy, w: Math.max(0, Math.min(b.x + b.w - 10, safe.x + safe.w) - fx), h: Math.max(0, Math.min(b.y + b.h - 10, safe.y + safe.h) - fy)};
          return (
            <React.Fragment key={i}>
              {slot.src ? <div style={{...place(b), ...(framed ? {overflow: 'visible'} : {})}}><div style={{position: 'absolute', inset: 0, ...print(`${slot.src}${i}`, framed)}}><div style={{position: 'relative', width: '100%', height: '100%', overflow: 'hidden'}}><Plate slot={slot} w={inner.w} h={inner.h} dur={dur} from={times[i]} /></div></div></div> : <Empty slot={slot} b={free} />}
              {slot.caption && open[i] > 0.97 && chip.w > 160 && chip.h > 70 && <Chip text={slot.caption} box={chip} at={times[i] + 18} />}
            </React.Fragment>
          );
        });
        return <React.Fragment key={j}>{row}</React.Fragment>;
      })}
    </>
  );
};

/** The same place or thing twice. A line wipes the second over the first and stops in the middle, so both stay to compare. */
export const Wipe: S<{before: Slot & {label?: string}; after: Slot & {label?: string}} & {at?: number}> = ({p, dur}) => {
  const t = useTheme(), frame = useCurrentFrame(), {W, H, tall} = useShape(), box = useBox(), {fps} = useVideoConfig();
  const from = p.after.at !== undefined ? Math.round(p.after.at * fps) : Math.round(dur * 0.32);
  const at = 1 - enter(frame, from, Math.round(fps * 1.3), easeInOut) * 0.5, full = {x: 0, y: 0, w: W, h: H};
  const one = (s: Slot) => (s.src ? <div style={place(full)}><Plate slot={s} w={W} h={H} dur={dur} move="in" /></div> : <Empty slot={s} b={{...box, w: tall ? box.w : box.w / 2 - 30, x: s === p.after && !tall ? box.x + box.w / 2 + 30 : box.x, h: tall ? box.h / 2 - 30 : box.h, y: s === p.after && tall ? box.y + box.h / 2 + 30 : box.y}} />);
  // In a tall frame the middle of what the apps leave free, not of the frame.
  const mid = tall ? (box.y + box.h / 2) / H : 0.5, cut = at >= 1 ? 1 : 1 - (1 - at) * 2 * (1 - mid);
  return (
    <>
      <AbsoluteFill style={{opacity: enter(frame, 0, 10)}}>{one(p.before)}</AbsoluteFill>
      <AbsoluteFill style={{clipPath: tall ? `inset(${cut * 100}% 0 0 0)` : `inset(0 0 0 ${cut * 100}%)`}}><AbsoluteFill style={{background: p.after.src ? undefined : t.colors.background}} />{one(p.after)}</AbsoluteFill>
      {cut < 1 && <div style={{position: 'absolute', background: t.colors.primary, ...(tall ? {left: 0, right: 0, top: cut * H - 5, height: 10} : {top: 0, bottom: 0, left: cut * W - 5, width: 10})}} />}
      {p.before.label && <Chip top align={tall ? 'center' : 'left'} text={p.before.label} box={tall ? {...box, h: box.h / 2 - 40} : {...box, w: box.w / 2 - 40}} />}
      {p.after.label && <Chip top={!tall} align={tall ? 'center' : 'right'} text={p.after.label} at={from + Math.round(fps * 0.9)} box={tall ? box : {...box, x: box.x + box.w / 2 + 40, w: box.w / 2 - 40}} />}
    </>
  );
};

export const siteOf = (url = '') => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };

/** A web page in a window: it scrolls to the words that matter, comes closer, and marks them. */
export const PageScene: S<Slot> = ({p, dur}) => {
  const t = useTheme(), frame = useCurrentFrame(), {fps} = useVideoConfig(), box = useBox(), {tall, W} = useShape();
  const words = p.caption && <Chip text={p.caption} box={box} at={16} />;
  const room = {...box, h: box.h - (p.caption ? (tall ? 170 : 150) : 0)};
  if (!p.src || !p.size) return <><Empty slot={p} b={room} what="Web page: " />{words}</>;
  const bar = tall ? 58 : 54, wide = tall ? Math.min(W * 0.88, box.w * 1.25) : box.w, win = {x: (W - wide) / 2, y: room.y, w: wide, h: room.h};
  const w = win.w, h = win.h - bar, lh = w * (p.size[1] / p.size[0]), sec = dur / fps;
  const f = p.found?.length ? p.found : null;
  const x0 = f ? Math.min(...f.map((r) => r[0])) * w : 0, x1 = f ? Math.max(...f.map((r) => r[0] + r[2])) * w : w, y0 = f ? Math.min(...f.map((r) => r[1])) * lh : 0, y1 = f ? Math.max(...f.map((r) => r[1] + r[3])) * lh : h;
  const go = enter(frame, Math.round(Math.min(0.7, sec * 0.12) * fps), Math.round(Math.min(2, sec * 0.4) * fps), easeInOut);
  const s = f ? 1 + go * (Math.min(tall ? 2.3 : 1.9, Math.max(1, (w * 0.84) / Math.max(1, x1 - x0))) - 1) + (frame / dur) * 0.03 : 1;
  const hold = (v: number, frameSize: number, layer: number) => Math.min(0, Math.max(frameSize - layer, v));
  const down = f ? 0 : -Math.min(Math.max(0, lh - h), h * 0.1 * sec) * (frame / dur);
  const x = hold(go * (w / 2 - ((x0 + x1) / 2) * s), w, w * s), y = hold(f ? go * (h * 0.44 - ((y0 + y1) / 2) * s) : down, h, lh * s);
  const start = Math.round((Math.min(0.7, sec * 0.12) + Math.min(2, sec * 0.4)) * fps) - 4;
  return (
    <>
      <In from="up" style={{...place(win), borderRadius: 18, background: '#FFFFFF', boxShadow: '0 24px 70px rgba(0,0,0,0.45)'}}>
        <div style={{position: 'absolute', inset: `${bar}px 0 0 0`, overflow: 'hidden'}}>
          <div style={{position: 'absolute', left: 0, top: 0, width: w, height: lh, transformOrigin: '0 0', transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${s.toFixed(5)})`}}>
            <Img src={asset(p.src)} style={{position: 'absolute', inset: 0, width: '100%', height: '100%'}} />
            {f?.map((r, i) => <div key={i} style={{position: 'absolute', left: r[0] * w - 4, top: r[1] * lh - 2, width: r[2] * w + 8, height: r[3] * lh + 4, background: '#FFE14A', mixBlendMode: 'multiply', borderRadius: 3, transformOrigin: '0 50%', transform: `scaleX(${draw(frame, start + i * 7, 12)})`}} />)}
          </div>
        </div>
        <div style={{position: 'absolute', left: 0, right: 0, top: 0, height: bar, background: '#E9E7E3', display: 'flex', alignItems: 'center', gap: 10, padding: '0 20px'}}>
          {[0, 1, 2].map((i) => <i key={i} style={{width: 14, height: 14, borderRadius: 9, background: '#C4C0B8'}} />)}
          <span style={{marginInlineStart: 12, padding: '5px 18px', borderRadius: 20, background: '#FFFFFF', color: '#3A3833', fontSize: tall ? 26 : 24, lineHeight: 1.2, fontFamily: `'${t.fonts.body}', sans-serif`, fontWeight: 600}}>{siteOf(p.url)}</span>
        </div>
      </In>
      {words}
    </>
  );
};
