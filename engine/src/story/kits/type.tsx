// Kinetic type. Nothing but letters: no cards, no bars, no icons. Size, position and colour of the words carry the meaning.
import React from 'react';
import {Img} from 'remotion';
import {countUp, easeOut, enter, fmt} from '../../lib/anim';
import {asset} from '../../lib/context';
import {inkOn} from '../../look';
import {Fit, face, useTimes, type Box} from '../kit';
import {ImageScene} from '../Pictures';
import type {Slot} from '../slots';
import {mixed, useInks} from '../style/material';
import {noStop, num, places, withUnit} from '../values';
import {Big, Layer, Txt, clamp, ease, many, mix, part, rowsOf, useReadable as useFrame, type At, type Kit, type S} from './base';

/** In fast, then it keeps drifting: a word never stands completely still. */
const slam = (f: number, at: number, how: number, dur = 60): React.CSSProperties => {
  if (f < at) return {opacity: 0};
  const p = enter(f, at, 8), slow = 1 + Math.min(1, (f - at) / dur) * 0.035, left = 1 - p;
  const way = [`scale(${(1 + left * 0.9) * slow})`, `translateX(${-left * 60}%) scale(${slow})`, `translateY(${left * 55}%) scale(${slow})`, `translateX(${left * 60}%) scale(${slow})`][how % 4];
  return {opacity: Math.min(1, (f - at + 1) / 3), transform: way};
};

/** Lines that each fill the width, the way a poster is set. */
const poster = (rows: string[], b: Box): Box[] => {
  const wish = rows.map((r) => Math.min(b.h * 0.6, b.w / Math.max(2.2, r.length * 0.7))), all = wish.reduce((a, x) => a + x, 0), k = Math.min(1.25, b.h / all);
  let y = b.y + (b.h - all * k) / 2;
  return wish.map((h) => { const r = {x: b.x, y, w: b.w, h: h * k}; y += h * k; return r; });
};
const hotIn = (row: string, accent?: string) => !!accent && accent.toLowerCase().split(/\s+/).some((a) => a && row.toLowerCase().includes(a));

const Poster: React.FC<{text: string; accent?: string; at?: number; box: Box; gap?: number; lines?: number}> = ({text, accent, at = 0, box, gap = 5, lines}) => {
  const {f, c, tall} = useFrame();
  const rows = rowsOf(text, lines ?? Math.max(1, Math.min(tall ? 6 : 4, Math.round(text.length / (tall ? 8 : 11))))), at_ = poster(rows, box);
  return <>{rows.map((r, i) => <Layer key={i} style={slam(f, at + i * gap, i + 1)}><Big text={r} box={at_[i]} upper color={hotIn(r, accent) ? c.primary : c.text} /></Layer>)}</>;
};

const Title: S<{text: string; accent?: string; kicker?: string}> = ({p}) => {
  const {box, u, c, f} = useFrame(), top = p.kicker ? 80 * u : 0;
  return <>{p.kicker && <Layer style={{opacity: enter(f, 16, 10)}}><Txt text={p.kicker} box={{...box, h: top * 0.8}} max={46 * u} color={c.muted} weight={700} still /></Layer>}<Poster text={noStop(p.text)} accent={p.accent} box={{...box, y: box.y + top, h: box.h - top}} /></>;
};

/** A few words at a time fill the frame, then the whole sentence stands as a poster. */
const Statement: S<{text: string; accent?: string | string[]}> = ({p, dur}) => {
  const {f, box, c} = useFrame(), accent = [p.accent ?? ''].flat().join(' '), words = noStop(p.text).split(/\s+/);
  const beats = words.reduce<string[]>((a, w) => { const last = a[a.length - 1]; if (last && !hotIn(last, accent) && !hotIn(w, accent) && (last + w).length < 10) a[a.length - 1] = `${last} ${w}`; else a.push(w); return a; }, []);
  const each = Math.min(17, (dur * 0.6) / beats.length), end = Math.round(each * beats.length);
  if (each < 8 || beats.length < 2) return <Poster text={noStop(p.text)} accent={accent} box={box} />;
  const i = Math.floor(f / each);
  if (f >= end) return <Poster text={noStop(p.text)} accent={accent} at={end} gap={2} box={box} />;
  return <Layer style={slam(f, Math.ceil(i * each), i, each)}><Big text={beats[i]} box={box} upper color={hotIn(beats[i], accent) ? c.primary : c.text} /></Layer>;
};

/** The line being said is the big one. The others step back and stay. */
const List: S<{title?: string; items: ({text: string; note?: string} & At)[]}> = ({p, dur}) => {
  const {f, W, box: all, tall, c, u} = useFrame(), own = tall ? all : {...all, w: W * 0.6 - all.x}, top = p.title ? own.h * 0.15 : 0;
  const box = {...own, y: own.y + top, h: own.h - top}, times = useTimes(p.items, dur, p.title ? 12 : 4), n = p.items.length;
  const size = p.items.map((_, i) => { const come = ease(f, times[i], 9), go = i < n - 1 ? ease(f, times[i + 1], 9) : 0; return come * mix(1.9, 1.15, go); });
  const sum = Math.max(1.9, size.reduce((a, x) => a + x, 0)), base = box.h * 0.52, unit = Math.min(box.h / (1.15 * n + 0.75), base / 1.9);
  let y = box.y + (box.h - sum * unit) / 2;
  return (
    <>
      {p.title && <Layer style={slam(f, 0, 1)}><Txt text={noStop(p.title)} box={{...own, h: top * 0.8}} max={54 * u} align={tall ? 'center' : 'left'} color={c.muted} weight={700} still /></Layer>}
      {p.items.map((it, i) => {
        const h = size[i] * unit, at = y; y += h;
        return size[i] > 0 && <div key={i} style={{position: 'absolute', left: box.x, top: at, width: box.w, height: base, transformOrigin: tall ? '50% 0' : '0 0', transform: `scale(${h / base})`, opacity: mix(0.62, 1, clamp((size[i] - 1.15) / 0.75))}}><Big text={it.text} box={{x: 0, y: 0, w: box.w, h: base}} align={tall ? 'center' : 'left'} upper color={i === times.filter((x) => f >= x).length - 1 ? c.primary : c.text} /></div>;
      })}
    </>
  );
};

/** Every digit rolls to its place like a counter. */
const Rolling: React.FC<{text: string; box: Box; at: number; color: string}> = ({text, box, at, color}) => {
  const {f} = useFrame();
  return (
    <Big text={text} box={box} kind="display" color={color} style={{fontVariantNumeric: 'tabular-nums'}}>
      {[...text].map((ch, i) => {
        if (!/\d/.test(ch)) return <span key={i} style={{opacity: enter(f, at + 4, 8)}}>{ch === ' ' ? '\u00A0' : ch}</span>;
        const p = enter(f, at + i * 2, 24), down = p * (10 + Number(ch));
        return <span key={i} style={{position: 'relative', display: 'inline-block', overflow: 'hidden', verticalAlign: 'top', height: '0.94em'}}><span style={{visibility: 'hidden'}}>{ch}</span>{many(21).filter((k) => Math.abs(k - down) < 1).map((k) => <span key={k} style={{position: 'absolute', left: 0, right: 0, top: 0, textAlign: 'center', transform: `translateY(${((k - down) * 100).toFixed(1)}%)`}}>{k % 10}</span>)}</span>;
      })}
    </Big>
  );
};
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string; source?: string}> = ({p}) => {
  const {f, box, c, u} = useFrame(), text = `${p.prefix ?? ''}${fmt(num(p.value), places(p.value))}${p.suffix ?? ''}`, k = p.label ? 0.68 : 0.94;
  return <><Rolling text={text} box={part(box, 0, 0, 1, k)} at={0} color={c.primary} />{p.label && <Layer style={slam(f, 12, 2)}><Txt text={p.label} box={part(box, 0.04, k + 0.03, 0.92, p.source ? 0.2 : 0.27)} max={120 * u} kind="title" still style={{textTransform: 'uppercase'}} /></Layer>}{p.source && <Source text={p.source} />}</>;
};
const Source: React.FC<{text: string}> = ({text}) => { const {f, box, c, u} = useFrame(); return <Layer style={{opacity: enter(f, 22, 10)}}><Txt text={text} box={{...box, y: box.y + box.h - 40 * u, h: 40 * u}} max={32 * u} color={c.muted} still /></Layer>; };

/** The old number has the frame for itself, then the new one pushes it away. Their sizes tell which is more. */
const Change: S<{before: number; after: number; unit?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, c, u, W} = useFrame(), a = num(p.before), b = num(p.after), top = Math.max(Math.abs(a), Math.abs(b), 1e-9), turn = Math.round(Math.min(34, dur * 0.36)), go = ease(f, turn, 10);
  const size = (v: number) => mix(0.34, 1, Math.sqrt(Math.abs(v) / top)), text = (v: number, raw: number) => withUnit(fmt(v, places(raw)), p.unit), area = part(box, 0, p.label ? 0.2 : 0, 1, p.label ? 0.74 : 0.94);
  return (
    <>
      {p.label && <Layer style={slam(f, 2, 2)}><Txt text={p.label} box={part(box, 0, 0, 1, 0.18)} max={84 * u} kind="title" still style={{textTransform: 'uppercase'}} /></Layer>}
      <Layer style={{transform: `translateX(${-go * W}px)`}}><Layer style={slam(f, 4, 0)}><Layer style={{transform: `scale(${size(a)})`, transformOrigin: `50% ${((area.y + area.h / 2) / (box.y * 2 + box.h)) * 100}%`}}><Big text={text(a, p.before)} box={area} kind="display" color={c.text} /></Layer></Layer></Layer>
      <Layer style={{transform: `translateX(${(1 - go) * W}px)`}}><Layer style={{transform: `scale(${size(b) * (1 + Math.max(0, f - turn) * 0.0004)})`, transformOrigin: `50% ${((area.y + area.h / 2) / (box.y * 2 + box.h)) * 100}%`}}><Big text={text(b, p.after)} box={area} kind="display" color={c.primary} /></Layer></Layer>
      {p.source && <Source text={p.source} />}
    </>
  );
};

/** No bars. The larger the amount, the larger its words. */
const Sizes: S<{title?: string; unit?: string; bars: ({label?: string; value: number} & At)[]; source?: string}> = ({p, dur}) => {
  const {f, box, c, tall, t, u} = useFrame(), times = useTimes(p.bars, dur, 8), top = Math.max(...p.bars.map((b) => Math.abs(num(b.value))), 1e-9), now = times.filter((x) => f >= x).length - 1;
  const head = p.title ? 0.14 : 0;
  return (
    <>
      {p.title && <Layer style={{opacity: enter(f, 0, 8)}}><Txt text={noStop(p.title)} box={part(box, 0, 0, 1, head * 0.8)} max={50 * u} color={c.muted} weight={700} still /></Layer>}
      <Fit max={box.h * 0.6} what={p} box={part(box, 0, head, 1, 1 - head - (p.source ? 0.06 : 0))} gap="0.06em">
        {p.bars.map((b, i) => {
          const value = withUnit(fmt(countUp(f, 0, num(b.value), times[i], 14, easeOut), places(b.value)), p.unit);
          return <div key={i} data-fit="" data-loose="" style={{fontSize: `${Math.max(0.2, Math.abs(num(b.value)) / top).toFixed(3)}em`, whiteSpace: 'nowrap', width: 'max-content', maxWidth: 'none', ...face(t, b.label ?? '1', 'title'), lineHeight: 1, textTransform: 'uppercase', color: i === now ? c.primary : c.text}}><div style={{display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: tall ? 'center' : 'baseline', gap: tall ? 0 : '0.28em', ...slam(f, times[i], i + 1)}}><span>{b.label}</span><span style={{fontSize: tall ? '0.72em' : undefined, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', fontFamily: `'${t.fonts.display}'`, display: 'inline-grid', justifyItems: tall ? 'center' : 'start'}}>{/* The room of the finished number, so the line is measured at its longest. */}<span style={{gridArea: '1 / 1', visibility: 'hidden'}}>{withUnit(fmt(num(b.value), places(b.value)), p.unit)}</span><span style={{gridArea: '1 / 1'}}>{value}</span></span></div></div>;
        })}
      </Fit>
      {p.source && <Source text={p.source} />}
    </>
  );
};
const Trend: S<{title?: string; unit?: string; points: {label?: string; value: number}[]; source?: string}> = ({p, dur}) => {
  const n = p.points.length, keep = n <= 5 ? p.points : many(5).map((i) => p.points[Math.round((i * (n - 1)) / 4)]);
  return <Sizes p={{...p, bars: keep.map((x) => ({label: x.label ?? '', value: x.value}))}} dur={dur} />;
};

const Share: S<{value: number; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, c, u} = useFrame(), v = clamp(num(p.value), 0, 100), go = ease(f, 6, Math.min(34, dur * 0.5)), text = `${fmt(v, places(p.value))}%`, b = part(box, 0, 0, 1, p.label ? 0.7 : 0.94);
  // The letters fill up like a glass: to the part they speak of.
  const level = b.y + b.h * (0.98 - 0.96 * (v / 100) * go);
  return <><Layer style={slam(f, 0, 0)}><Big text={text} box={b} kind="display" color={mixed(c.text, 24, c.background)} /></Layer><Layer style={{clipPath: `inset(${level}px 0 0 0)`}}><Layer style={slam(f, 0, 0)}><Big text={text} box={b} kind="display" color={c.primary} /></Layer></Layer>{p.label && <Layer style={slam(f, 14, 2)}><Txt text={p.label} box={part(box, 0.04, 0.73, 0.92, 0.2)} max={110 * u} kind="title" still style={{textTransform: 'uppercase'}} /></Layer>}{p.source && <Source text={p.source} />}</>;
};

/** The count itself, said number by number. */
const Count: S<{total: number; filled: number; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, c, t, u} = useFrame(), total = clamp(Math.round(num(p.total)), 1, 100), filled = clamp(Math.round(num(p.filled)), 0, total), b = part(box, 0, 0, 1, p.label ? 0.74 : 0.95);
  const size = (k: number) => Math.min(b.w / k / (total > 9 ? 1.35 : 0.8), b.h / Math.ceil(total / k)), cols = many(total).map((i) => i + 1).reduce((a, k) => (size(k) > size(a) ? k : a), 1), h = size(cols) * 0.92, each = Math.min(4, (dur * 0.5) / Math.max(1, filled));
  return (
    <>
      <div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, placeItems: 'center', alignContent: 'center', ...face(t, '1', 'display'), fontSize: h, lineHeight: 1}}>
        {many(total).map((i) => { const on = i < filled ? enter(f, 6 + i * each, 6) : 0; return <span key={i} style={{color: on > 0.5 ? c.primary : mixed(c.text, 26, c.background), transform: `scale(${1 + Math.sin(on * Math.PI) * 0.25})`}}>{i + 1}</span>; })}
      </div>
      {p.label && <Layer style={slam(f, 10, 2)}><Txt text={p.label} box={part(box, 0.04, 0.78, 0.92, 0.17)} max={96 * u} kind="title" still style={{textTransform: 'uppercase'}} /></Layer>}
      {p.source && <Source text={p.source} />}
    </>
  );
};

/** One long line of words, and the camera runs along it. */
const Track: React.FC<{parts: {big: string; small?: string; at: number}[]; arrow?: boolean}> = ({parts, arrow}) => {
  const {f, W, H, box, c, tall, u} = useFrame(), n = parts.length, at = parts.reduce((x, q, i) => (i ? x + ease(f, q.at - 5, 12) : x), 0), step = tall ? H * 0.86 : W * 0.94;
  return (
    <Layer style={{transform: tall ? `translateY(${-at * step}px)` : `translateX(${-at * step}px)`}}>
      {parts.map((q, i) => {
        if (Math.abs(i - at) > 1.3) return null;
        const rows = rowsOf(q.big, q.big.length > 13 ? (tall ? Math.min(4, Math.ceil(q.big.length / 9)) : 2) : 1), b = part(box, arrow && i < n - 1 && !tall ? 0 : 0, 0.02, arrow && i < n - 1 && !tall ? 0.86 : 1, q.small ? 0.68 : 0.9), at_ = poster(rows, b);
        return <div key={i} style={{position: 'absolute', left: tall ? 0 : i * step, top: tall ? i * step : 0, width: W, height: H}}>{rows.map((r, k) => <Big key={k} text={r} box={at_[k]} upper color={k === rows.length - 1 ? c.primary : c.text} />)}{q.small && <Txt text={q.small} box={part(box, 0, 0.74, 0.96, 0.22)} max={84 * u} weight={700} still />}{arrow && i < n - 1 && <Big text={tall ? '↓' : '→'} box={tall ? part(box, 0.4, 0.96, 0.2, 0.12) : part(box, 0.87, 0.32, 0.15, 0.3)} kind="body" color={c.text} />}</div>;
      })}
    </Layer>
  );
};
const Flow: S<{title?: string; steps: ({text: string; note?: string} & At)[]}> = ({p, dur}) => { const times = useTimes(p.steps, dur, 0); return <Track arrow parts={p.steps.map((s, i) => ({big: s.text, small: s.note, at: times[i]}))} />; };
const Timeline: S<{title?: string; events: ({date: string; text: string} & At)[]}> = ({p, dur}) => { const times = useTimes(p.events, dur, 0); return <Track parts={p.events.map((s, i) => ({big: s.date, small: s.text, at: times[i]}))} />; };

/** Two words push against each other until each has half of the frame. */
const Versus: S<{title?: string; left: {title: string; points: string[]}; right: {title: string; points: string[]}}> = ({p, dur}) => {
  const {f, W, H, tall, box, t, u} = useFrame(), ink = useInks(), turn = Math.round(Math.min(26, dur * 0.25)), go = ease(f, turn, 12), wide = 1 - go * 0.5;
  const side = (s: {title: string; points: string[]}, i: 0 | 1) => {
    const bg = i ? ink.primary : ink.background, on = inkOn(bg, t), w = tall ? W : W * (i ? 0.5 : wide), h = tall ? H * (i ? 0.5 : wide) : H;
    const b: Box = tall ? {x: box.x, y: i ? H * 0.04 : box.y, w: box.w, h: h - (i ? H * 0.04 + (H - box.y - box.h) : box.y + H * 0.03)} : {x: i ? W * 0.05 : box.x, y: box.y, w: w - box.x - W * 0.05, h: box.h};
    const from = i ? turn + 8 : turn + 2;
    return (
      <div key={i} style={{position: 'absolute', overflow: 'hidden', background: bg, left: tall ? 0 : i ? W * (1 - 0.5 * go) : 0, top: tall ? (i ? H * (1 - 0.5 * go) : 0) : 0, width: w, height: h}}>
        <Layer style={i ? undefined : slam(f, 0, 0)}><Big text={s.title} box={part(b, 0, 0.04, 1, s.points.length ? 0.44 : 0.9)} upper color={on} /></Layer>
        {s.points.slice(0, 4).map((x, k, l) => <Layer key={k} style={slam(f, from + k * 7, i ? 3 : 1)}><Txt text={x} box={part(b, 0, 0.52 + (k * 0.44) / l.length, 1, 0.4 / l.length)} max={70 * u} color={on} weight={700} still /></Layer>)}
      </div>
    );
  };
  return <>{side(p.left, 0)}{side(p.right, 1)}</>;
};

/** Outlined words that fill with colour as they are read. */
const Quote: S<{text: string; who: string; source?: string}> = ({p, dur}) => {
  const {f, box, c, t, u, tall} = useFrame(), words = p.text.split(/\s+/), each = Math.min(7, (dur * 0.6) / words.length);
  return (
    <>
      <Fit max={(tall ? 130 : 150) * u} what={p.text} box={part(box, 0, 0, 1, 0.78)}>
        <div data-fit="" style={{...face(t, p.text, 'title'), lineHeight: 1.06, textTransform: 'uppercase'}}>
          {words.map((w, i) => { const on = enter(f, i * each, 5); return <React.Fragment key={i}>{i > 0 && ' '}<span style={{display: 'inline-block', color: on > 0.02 ? mixed(c.text, on * 100, 'transparent') : 'transparent', WebkitTextStroke: `${2.4 * u}px ${c.text}`, transform: `scale(${1 + Math.sin(on * Math.PI) * 0.07})`}}>{w}</span></React.Fragment>; })}
        </div>
      </Fit>
      <Layer style={slam(f, Math.round(words.length * each), 2)}><Txt text={[p.who, p.source].filter(Boolean).join(', ')} box={part(box, 0, 0.83, 1, 0.15)} max={62 * u} color={c.primary} weight={800} still /></Layer>
    </>
  );
};

/** The picture is seen through its word. */
const Image: S<Slot> = ({p, dur}) => {
  const {f, W, H, box, t, c} = useFrame();
  if (!p.src || !p.caption || /\.(mp4|webm|mov|m4v|mkv)(\?|$)/i.test(p.src)) return <ImageScene p={p} dur={dur} />;
  const rows = rowsOf(p.caption, p.caption.length > 12 ? Math.min(3, Math.ceil(p.caption.length / 9)) : 1), at_ = poster(rows, box), k = 1.04 + (f / dur) * 0.1, focus = p.focus ?? [0.5, 0.5];
  return (
    <Layer style={{background: c.background}}>
      <Img src={asset(p.src)} style={{position: 'absolute', width: 1, height: 1, opacity: 0}} />
      <Layer style={slam(f, 0, 0)}>{rows.map((r, i) => <Big key={i} text={r} box={at_[i]} upper style={{color: 'transparent', WebkitBackgroundClip: 'text', backgroundClip: 'text', backgroundImage: `url("${asset(p.src!)}")`, backgroundSize: `${Math.max(W, H) * k}px auto`, backgroundPosition: `${focus[0] * 100}% ${((i + 0.5) / rows.length) * 100}%`, ...face(t, r, 'title'), lineHeight: 0.94}} />)}</Layer>
    </Layer>
  );
};

export const type: Kit = {
  scenes: {title: Title, statement: Statement, list: List, number: Number_, change: Change, bars: Sizes, trend: Trend, share: Share, count: Count, flow: Flow, timeline: Timeline, versus: Versus, quote: Quote, image: Image},
  sample: {still: 40, scenes: [
    {start: 0, end: 2.4, type: 'title', props: {text: 'Words that move', accent: 'move'}},
    {start: 2.4, end: 5.2, type: 'bars', props: {unit: 'dB', bars: [{label: 'Whisper', value: 30}, {label: 'Talk', value: 60, at: 0.7}, {label: 'Shout', value: 90, at: 1.4}]}},
    {start: 5.2, end: 7.6, type: 'number', props: {value: 26, label: 'letters for every story'}},
    {start: 7.6, end: 10.2, type: 'versus', props: {left: {title: 'Loud', points: ['gets a look']}, right: {title: 'Clear', points: ['gets remembered']}}},
    {start: 10.2, end: 14, type: 'statement', props: {text: 'Say less and mean it', accent: 'mean it'}},
  ]},
};
