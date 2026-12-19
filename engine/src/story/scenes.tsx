// Every graphic of shared/scenes.json. Each one lays itself out for 16:9 and for 9:16 instead of being cropped.
import React, {useMemo} from 'react';
import {Img, OffthreadVideo, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {countUp, decimalsOf, easeOut, enter, fmt} from '../lib/anim';
import {asset, useTheme} from '../lib/context';
import {bounds} from './bounds';
import {Fit, Head, In, Small, Words, draw, face, hairline, paint, useBox, useShape, useTimes} from './kit';
import {Bar, Bullet, Card, Link, Unit, cardFill, cardInk, coat, drawn, faint, hand, mixed, ring, useParts} from './style/material';
import {StyledTitle} from './style/titles';

export type SceneProps<P> = {p: P; dur: number};
type S<P> = React.FC<SceneProps<P>>;
type At = {at?: number};

const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const places = (v: unknown) => Math.min(3, decimalsOf(String(v ?? '').replace(/[,\s]/g, '')));
/** A number next to its unit: "40%", "$40", "40 kg". */
const withUnit = (text: string, unit = '') => (!unit ? text : /^[$£€₹]/.test(unit) ? unit + text : /^(%|°|x$)/i.test(unit) ? text + unit : `${text} ${unit}`);

// ---------- titles (T3). They come in, hold and leave smoothly, never with a full stop
const noStop = (s: string) => s.trim().replace(/(?<!\.)[.۔]$/, '');
const Title: S<{text: string; accent?: string; kicker?: string; number?: number}> = ({p}) => <StyledTitle p={{...p, text: noStop(p.text)}} />;

// ---------- lists (T2). 16:9 keeps the right 40% free for the speaker. 9:16 is centred
const List: S<{title?: string; items: ({text: string; note?: string} & At)[]}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {W, tall} = useShape();
  const box = useBox();
  const times = useTimes(p.items, dur, 12);
  const now = times.filter((x) => frame >= x).length - 1;
  const {material, motion, cast} = useParts();
  const plain = t.listStyle ?? (material === 'flat' ? 'numbers' : 'cards');
  const mark = plain === 'checks' ? 'checks' : 'numbers';
  const own = tall ? box : {...box, w: W * 0.6 - box.x};
  const spoken = motion === 'write' || motion === 'chalk' || motion === 'type' || motion === 'flip';
  return (
    <Fit max={tall ? 62 : 68} what={[p, plain]} align="left" box={own} gap={plain === 'cards' && material !== 'flat' ? '0.6em' : '0.75em'}>
      {p.title && <div style={{marginBottom: '0.15em', textAlign: tall ? 'center' : undefined}}><Head text={noStop(p.title)} size={material === 'pixel' ? '1.05em' : '1.3em'} /></div>}
      {p.items.map((it, i) => {
        const on = i === now, p1 = enter(frame, times[i], 12);
        const words = (ink: string) => (
          <div data-fit="" style={{minWidth: 0, flex: 1, opacity: plain === 'cards' || on || p1 < 1 ? 1 : 0.72}}>
            <div style={{...face(t, it.text, 'body', 700), color: ink}}>{spoken ? <Words text={it.text} at={times[i] + 4} color={ink} /> : it.text}</div>
            {it.note && <div style={{...face(t, it.note, 'body', 500), fontSize: '0.58em', color: ink === t.colors.text ? t.colors.muted : ink, marginTop: '0.2em'}}>{it.note}</div>}
          </div>
        );
        const row: React.CSSProperties = {display: 'flex', alignItems: 'center', gap: '0.65em'};
        if (plain === 'cards') {
          // The card of the line being said is only filled where the style fills cards.
          const lit = on && material !== 'flat', ink = cardInk(t, material, lit, i);
          return <Card key={i} row at={times[i]} from="left" i={i} on={lit} pad={material === 'orb' ? '0.5em 0.7em' : '0.42em 0.65em'} style={row}>{material !== 'orb' && material !== 'flat' && <Bullet n={i} on={on && ink === t.colors.text} p={p1} style={mark} />}{words(ink)}</Card>;
        }
        return (
          <In key={i} at={times[i]} from="left" style={row}>
            {plain === 'line' ? <div style={{flex: 'none', width: '0.14em', alignSelf: 'stretch', minHeight: '1.3em', background: on ? t.colors.primary : hairline(t), transform: `scaleY(${p1})`, transformOrigin: 'top'}} /> : <Bullet n={i} on={on} p={p1} style={mark} />}
            {words(t.colors.text)}
          </In>
        );
      })}
      {cast === 'string' && !tall && <RedString />}
    </Fit>
  );
};
/** Thread from pin to pin down the free side of a list. */
const RedString: React.FC = () => {
  const t = useTheme();
  const go = draw(useCurrentFrame(), 8, 40);
  const pins = [[1140, 60], [1330, 250], [1130, 430], [1390, 640]];
  return <svg width={1} height={1} style={{position: 'absolute', overflow: 'visible', left: 0, top: 40}}><path d={`M${pins.map((q) => q.join(' ')).join('L')}`} fill="none" stroke={t.colors.primary} strokeWidth={4} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - go} />{pins.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={12} fill={[t.colors.primary, t.colors.alt, t.colors.info][i % 3]} stroke={faint('#000000', 35)} strokeWidth={2} opacity={go > i / 4 ? 1 : 0} />)}</svg>;
};

// ---------- numbers (T1)
const Source: React.FC<{text?: string; at?: number; size?: string}> = ({text, at = 20, size = 'max(30px, 0.16em)'}) => (text ? <Small at={at} size={size}>{text}</Small> : null);

/** A number on the card of the style. The card is drawn for text of a normal size, so its edges stay in proportion. */
const Frame: React.FC<{boxed: boolean; children: React.ReactNode}> = ({boxed, children}) => boxed ? <div style={{fontSize: '0.24em'}}><Card at={0} from="grow" i={0} pad="0.5em 1em"><div style={{fontSize: `${1 / 0.24}em`}}>{children}</div></Card></div> : <>{children}</>;

const NumberScene: S<{value: number | string; prefix?: string; suffix?: string; label?: string; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const whole = (v: number) => `${p.prefix ?? ''}${fmt(v, places(p.value))}${p.suffix ?? ''}`;
  const full = whole(num(p.value));
  const {material: m} = useParts();
  const c = t.colors;
  const circled = m === 'cutout' || m === 'clipped' || m === 'marker' || m === 'chalk';
  const boxed = m === 'tile' || m === 'brutal' || m === 'pixel' || m === 'glass' || m === 'iso' || m === 'ascii' || m === 'deco';
  const lit: React.CSSProperties = m === 'tube' ? {color: mixed('#FFFFFF', 78, c.primary), textShadow: `0 0 0.06em ${c.primary}, 0 0 0.2em ${c.primary}`} : m === 'glow' ? {filter: `drop-shadow(0 0 0.16em ${faint(c.primary, 60)})`}
    : m === 'ink' ? {WebkitTextStroke: `0.07em ${c.text}`, paintOrder: 'stroke fill', transform: 'rotate(-4deg)'} : m === 'toon' ? {WebkitTextStroke: `0.06em ${c.text}`, paintOrder: 'stroke fill'}
    : m === 'tape' ? {textShadow: `0.025em 0 0 ${faint(c.alt, 80)}, -0.025em 0 0 ${faint(c.info, 80)}`} : m === 'draft' ? {color: 'transparent', WebkitTextStroke: `0.016em ${c.primary}`} : m === 'clay' ? {textShadow: `0 0.02em 0 ${faint('#FFFFFF', 70)}, 0 0.05em 0.06em ${faint(c.text, 30)}`} : {};
  const round = Math.min(34, dur * 0.4);
  return (
    <Fit max={tall ? 250 : 340} what={p} gap="0.12em">
      <div data-fit="" data-loose="" style={{position: 'relative', fontSize: boxed ? '0.8em' : undefined}}>
        {circled && <svg className="ve-loose" viewBox="0 0 200 80" preserveAspectRatio="none" style={{position: 'absolute', left: '-0.2em', top: '-0.1em', width: 'calc(100% + 0.4em)', height: 'calc(100% + 0.2em)', overflow: 'visible', ...hand(m)}} fill="none" stroke={m === 'cutout' ? c.info : c.alt} strokeWidth={3.4} strokeLinecap="round"><path d="M150 6C90-4 8 8 5 42s70 38 118 33 76-22 70-42S140 4 88 12" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw(frame, round, 16)} opacity={frame > round ? 1 : 0} /></svg>}
        <Frame boxed={boxed}>
          <div style={{display: 'grid', ...face(t, full, 'display'), lineHeight: 0.95, color: m === 'brutal' ? cardInk(t, m, false, 0) : c.primary, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', ...lit}}>
            <span style={{gridArea: '1 / 1', visibility: 'hidden'}}>{full}</span>
            <span style={{gridArea: '1 / 1', opacity: enter(frame, 0, 8)}}>{whole(countUp(frame, 0, num(p.value), 3, Math.min(30, dur * 0.5), easeOut))}</span>
          </div>
        </Frame>
      </div>
      {!circled && !boxed && <div style={{width: '1.3em', height: '0.035em', background: t.colors.info, transform: `scaleX(${draw(frame, 6, 26)})`}} />}
      {p.label && <div data-fit="" style={{...face(t, p.label, 'body', 700), fontSize: tall ? 'max(54px, 0.24em)' : 'max(58px, 0.19em)', color: t.colors.text, maxWidth: '20em', marginTop: '0.4em'}}><Words text={p.label} at={10} gap={1.5} /></div>}
      <Source text={p.source} />
    </Fit>
  );
};

const Change: S<{before: number; after: number; unit?: string; label?: string; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const [a, b] = [num(p.before), num(p.after)];
  const turn = Math.min(34, dur * 0.35);
  const was = withUnit(fmt(a, places(p.before)), p.unit), will = withUnit(fmt(b, places(p.after)), p.unit);
  const strike = draw(frame, turn - 8, 10);
  const go = draw(frame, turn, 12);
  return (
    <Fit max={tall ? 190 : 220} what={p} gap="0.3em">
      {p.label && <div data-fit="" style={{...face(t, p.label, 'body', 700), fontSize: tall ? 'max(52px, 0.28em)' : 'max(52px, 0.24em)', color: t.colors.text, maxWidth: '22em'}}><Words text={p.label} gap={1.5} /></div>}
      <div data-fit="" style={{display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: 'center', gap: '0.3em', ...face(t, was, 'display'), lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums'}}>
        <In at={2} style={{position: 'relative', padding: '0 0.08em', fontSize: '0.72em', color: strike > 0.5 ? t.colors.muted : t.colors.text}}>
          {was}
          <div style={{position: 'absolute', left: 0, right: 0, top: '50%', height: '0.06em', background: t.colors.negative, transform: `scaleX(${strike})`, transformOrigin: 'left'}} />
        </In>
        <svg viewBox="0 0 60 40" width="0.6em" height="0.4em" fill="none" stroke={t.colors.muted} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" style={{transform: tall ? 'rotate(90deg)' : undefined, flex: 'none'}}>
          <path d="M4 20H54M38 5l17 15-17 15" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - go} opacity={go > 0 ? 1 : 0} />
        </svg>
        <div style={{display: 'grid', color: t.colors.primary}}>
          <span style={{gridArea: '1 / 1', visibility: 'hidden'}}>{will}</span>
          <span style={{gridArea: '1 / 1', opacity: enter(frame, turn + 4, 8)}}>{withUnit(fmt(countUp(frame, a, b, turn + 4, 22, easeOut), places(p.after)), p.unit)}</span>
        </div>
      </div>
      <Source text={p.source} at={turn + 14} />
    </Fit>
  );
};

const Bars: S<{title?: string; unit?: string; bars: ({label: string; value: number} & At)[]; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const times = useTimes(p.bars, dur);
  const top = Math.max(...p.bars.map((b) => Math.abs(num(b.value))), 1e-9);
  const d = Math.max(...p.bars.map((b) => places(b.value)));
  const best = p.bars.findIndex((b) => Math.abs(num(b.value)) === top);
  const colours = [t.colors.info, t.colors.alt];
  return (
    <Fit max={tall ? 54 : 64} what={p} align="left" gap={tall ? '0.9em' : '0.7em'}>
      {p.title && <div style={{textAlign: tall ? 'center' : 'start', marginBottom: '0.2em'}}><Head text={p.title} size="1.25em" /></div>}
      {p.bars.map((b, i) => {
        const go = draw(frame, times[i], 24);
        const share = Math.abs(num(b.value)) / top;
        return (
          <div key={i} style={{display: 'grid', gridTemplateColumns: tall ? '1fr' : `${box.w * 0.26}px 1fr`, alignItems: 'center', gap: tall ? '0.3em' : '0.8em', opacity: enter(frame, times[i], 10)}}>
            <div data-fit="" style={{...face(t, b.label, 'body', 600), color: t.colors.text}}>{b.label}</div>
            <div style={{display: 'flex', alignItems: 'center', gap: '0.5em'}}>
              <div style={{flex: 1, minWidth: 0}}>
                <Bar color={i === best ? t.colors.primary : colours[i % 2]} go={go} share={share} seed={i} />
              </div>
              <div style={{...face(t, '1', 'display'), color: i === best ? t.colors.primary : t.colors.text, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', display: 'grid', textAlign: 'right'}}>
                {p.bars.map((x, n) => <span key={n} style={{gridArea: '1 / 1', visibility: 'hidden'}}>{withUnit(fmt(num(x.value), d), p.unit)}</span>)}
                <span style={{gridArea: '1 / 1'}}>{withUnit(fmt(num(b.value) * go, d), p.unit)}</span>
              </div>
            </div>
          </div>
        );
      })}
      {p.source && <div style={{textAlign: tall ? 'center' : 'start'}}><Source text={p.source} size="max(30px, 0.5em)" /></div>}
    </Fit>
  );
};

const Trend: S<{title?: string; unit?: string; points: {label?: string; value: number}[]; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const W = box.w, H = Math.min(box.h * 0.62, tall ? 620 : 560);
  const v = p.points.map((x) => num(x.value));
  const lo = Math.min(...v), hi = Math.max(...v);
  const xy = v.map((y, i) => [30 + (i / Math.max(1, v.length - 1)) * (W - 60), 80 + (1 - (y - lo) / (hi - lo || 1)) * (H - 120)]);
  const path = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const long = Math.min(50, dur * 0.55);
  const go = draw(frame, 8, long);
  const d = Math.max(...p.points.map((x) => places(x.value)));
  const end = xy[xy.length - 1];
  const seen = enter(frame, 8 + long, 10);
  const last = withUnit(fmt(v[v.length - 1], d), p.unit), first = withUnit(fmt(v[0], d), p.unit);
  // The label goes to the side of the line that is free.
  const below = (i: number, j: number) => v[j] > v[i] && xy[i][1] > H * 0.75 ? -28 : v[j] > v[i] ? 58 : -28;
  const marks = 44;
  return (
    <Fit max={tall ? 50 : 56} what={p} align="left" gap="0.5em">
      {p.title && <div style={{textAlign: tall ? 'center' : 'start'}}><Head text={p.title} size="1.2em" /></div>}
      <svg width={W} height={H} style={{overflow: 'visible', display: 'block', flex: 'none'}}>
        {[0, 0.5, 1].map((g) => <line key={g} x1={0} x2={W * draw(frame, 0, 16)} y1={80 + g * (H - 120)} y2={80 + g * (H - 120)} stroke={hairline(t)} strokeWidth={2} />)}
        <path d={`${path}L${end[0]} ${H - 40}L30 ${H - 40}Z`} fill={t.colors.primary} opacity={0.14 * enter(frame, 8 + long * 0.6, 20)} />
        <path d={path} fill="none" stroke={t.colors.primary} strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - go} opacity={go > 0 ? 1 : 0} />
        <circle cx={xy[0][0]} cy={xy[0][1]} r={11} fill={t.colors.info} opacity={enter(frame, 8, 6)} />
        <circle cx={end[0]} cy={end[1]} r={15 * seen} fill={t.colors.primary} />
        <text x={Math.max(0, xy[0][0] - 20)} y={xy[0][1] + below(0, 1)} fill={t.colors.text} fontSize={marks} style={face(t, first, 'display')} opacity={enter(frame, 8, 10)}>{first}</text>
        <text x={W} y={end[1] - 30} textAnchor="end" fill={t.colors.primary} fontSize={marks * 1.35} style={face(t, last, 'display')} opacity={seen}>{last}</text>
      </svg>
      <div style={{display: 'flex', justifyContent: 'space-between', ...face(t, '', 'body', 500), fontSize: '0.6em', color: t.colors.muted}}>
        <span>{p.points[0]?.label}</span><span>{p.points.length > 2 && !tall ? p.points[Math.floor(p.points.length / 2)]?.label : ''}</span><span>{p.points[p.points.length - 1]?.label}</span>
      </div>
      {p.source && <div style={{textAlign: tall ? 'center' : 'start'}}><Source text={p.source} size="max(30px, 0.45em)" /></div>}
    </Fit>
  );
};

const Share: S<{value: number; label?: string; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const part = Math.min(100, Math.max(0, num(p.value)));
  const go = draw(frame, 4, Math.min(34, dur * 0.5));
  const size = Math.min(box.w * (tall ? 0.94 : 0.4), box.h * (tall ? 0.55 : 0.86));
  const {material: m} = useParts();
  const how = ring(m), thick = (size / 2) * how.thick, r = size / 2 - thick / 2, round = 2 * Math.PI * r;
  const quiet = mixed(t.colors.text, 14, t.colors.background), edge = m === 'ink' || m === 'toon' || m === 'brutal' || m === 'clipped';
  const glowing = m === 'tube' || m === 'glow' || m === 'orb';
  return (
    <Fit max={tall ? 62 : 70} what={p}>
      <div style={{display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: 'center', gap: '1.1em'}}>
        <div style={{position: 'relative', width: size, height: size, flex: 'none'}}>
          <svg width={size} height={size} style={{overflow: 'visible', ...hand(m), ...(glowing ? {filter: `drop-shadow(0 0 ${size * 0.03}px ${faint(t.colors.primary, 80)})`} : {})}}>
            <g transform={`rotate(-90 ${size / 2} ${size / 2})`} fill="none">
              {how.kind === 'parts' ? Array.from({length: how.parts}, (_, i) => <circle key={i} cx={size / 2} cy={size / 2} r={r} stroke={(i + 0.5) / how.parts <= (part / 100) * go ? t.colors.primary : quiet} strokeWidth={thick} strokeDasharray={`${(round / how.parts) * 0.76} ${round}`} strokeDashoffset={(-i * round) / how.parts} />)
                : <><circle cx={size / 2} cy={size / 2} r={r} stroke={quiet} strokeWidth={thick} /><circle cx={size / 2} cy={size / 2} r={r} stroke={t.colors.primary} strokeWidth={thick} strokeDasharray={`${(part / 100) * go * round} ${round}`} opacity={go > 0 ? 1 : 0} /></>}
              {edge && <><circle cx={size / 2} cy={size / 2} r={size / 2} stroke={t.colors.text} strokeWidth={10} />{how.kind === 'ring' && <circle cx={size / 2} cy={size / 2} r={size / 2 - thick} stroke={t.colors.text} strokeWidth={10} />}</>}
            </g>
          </svg>
          {how.kind !== 'pie' && <div style={{position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', ...face(t, '1', 'display'), fontSize: size * (how.thick > 0.3 ? 0.17 : 0.22), color: t.colors.text, fontVariantNumeric: 'tabular-nums'}}>{fmt(part * go, places(p.value))}%</div>}
        </div>
        <div style={{textAlign: tall ? 'center' : 'start', maxWidth: tall ? '100%' : box.w * 0.5}}>
          {how.kind === 'pie' && <div style={{...face(t, '1', 'display'), fontSize: '2.5em', lineHeight: 1, color: t.colors.primary, fontVariantNumeric: 'tabular-nums', marginBottom: '0.14em'}}>{fmt(part * go, places(p.value))}%</div>}
          {p.label && <div data-fit="" style={{...face(t, p.label, 'body', 700), color: t.colors.text}}><Words text={p.label} at={8} gap={2} /></div>}
          {p.source && <div style={{marginTop: '0.7em'}}><Source text={p.source} size="max(30px, 0.4em)" /></div>}
        </div>
      </div>
    </Fit>
  );
};

const Count: S<{total: number; filled: number; label?: string; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const total = Math.min(100, Math.max(1, Math.round(num(p.total)))), filled = Math.min(total, Math.round(num(p.filled)));
  const room = {w: tall ? box.w : box.w * 0.5, h: box.h * (tall ? 0.5 : 0.9)};
  // The number of columns that gives the largest shapes.
  const size = (c: number) => Math.min(room.w / c, room.h / Math.ceil(total / c), 170);
  const columns = Array.from({length: total}, (_, i) => i + 1).reduce((best, c) => (size(c) > size(best) ? c : best), 1);
  const cell = size(columns);
  const each = Math.min(4, (dur * 0.5) / Math.max(1, filled));
  return (
    <Fit max={tall ? 62 : 68} what={p}>
      <div style={{display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: 'center', gap: '1em'}}>
        <div style={{display: 'grid', gridTemplateColumns: `repeat(${columns}, ${cell}px)`, flex: 'none'}}>
          {Array.from({length: total}, (_, i) => (
            <div key={i} style={{width: cell, height: cell, padding: cell * 0.12, opacity: enter(frame, (i / total) * 8, 8)}}>
              <Unit i={i} p={i < filled ? enter(frame, 8 + i * each, 8) : 0} />
            </div>
          ))}
        </div>
        <div style={{textAlign: tall ? 'center' : 'start', minWidth: 0}}>
          <div style={{...face(t, '1', 'display'), fontSize: '1.9em', color: t.colors.text, whiteSpace: 'nowrap'}}><span style={{color: t.colors.primary}}>{Math.min(filled, Math.max(0, Math.floor((frame - 8) / each) + 1))}</span><span style={{fontSize: '0.5em', color: t.colors.muted}}> out of {total}</span></div>
          {p.label && <div data-fit="" style={{...face(t, p.label, 'body', 600), color: t.colors.text, marginTop: '0.3em'}}><Words text={p.label} at={10} gap={2} /></div>}
          {p.source && <div style={{marginTop: '0.6em'}}><Source text={p.source} size="max(30px, 0.4em)" /></div>}
        </div>
      </div>
    </Fit>
  );
};

// ---------- how things follow each other (T1)
const Flow: S<{title?: string; steps: ({text: string; note?: string} & At)[]; loop?: boolean}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const times = useTimes(p.steps, dur, 10);
  const now = times.filter((x) => frame >= x).length - 1;
  const n = p.steps.length;
  const {material, motion} = useParts();
  const spoken = motion === 'write' || motion === 'chalk' || motion === 'type' || motion === 'flip';
  return (
    <Fit max={tall ? 54 : 60} what={p} gap="0.9em">
      <Head text={p.title} size="1.15em" />
      <div style={{display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: tall ? 'center' : 'stretch', justifyContent: 'center', gap: '0.45em', width: '100%'}}>
        {p.steps.map((s, i) => {
          const on = i === now, ink = cardInk(t, material, on, i);
          return (
            <React.Fragment key={i}>
              {i > 0 && <div style={{display: 'grid', placeItems: 'center', marginTop: material === 'orb' && !tall ? '1em' : undefined}}><Link p={draw(frame, times[i] - 7, 10)} down={tall} small={n > 4} /></div>}
              <Card at={times[i]} from="grow" on={on} i={i} pad={tall ? '0.55em 0.7em' : '0.9em 0.5em'} style={{flex: tall ? 'none' : '1 1 0', width: tall ? '100%' : undefined, minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'center', gap: '0.25em', minHeight: tall ? undefined : '4.6em'}}>
                <div data-fit="" style={{...face(t, s.text, 'body', 700), color: ink}}>{spoken ? <Words text={s.text} at={times[i] + 5} color={ink} /> : s.text}</div>
                {s.note && <div data-fit="" style={{...face(t, s.note, 'body', 500), fontSize: '0.55em', color: ink === t.colors.text ? t.colors.muted : ink}}>{s.note}</div>}
              </Card>
            </React.Fragment>
          );
        })}
      </div>
      {p.loop && (
        <svg viewBox="0 0 400 60" style={{width: tall ? '60%' : '72%', overflow: 'visible', ...hand(material)}} fill="none" stroke={t.colors.info} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
          <path d="M392 4C392 60 8 60 8 10M-2 22 8 6l12 14" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - draw(frame, times[n - 1] + 10, 22)} opacity={frame > times[n - 1] + 10 ? 1 : 0} />
        </svg>
      )}
    </Fit>
  );
};

const Timeline: S<{title?: string; events: ({date: string; text: string} & At)[]}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const times = useTimes(p.events, dur, 10);
  const now = times.filter((x) => frame >= x).length - 1;
  const n = p.events.length;
  // The line reaches each event as it appears.
  const reach = now < 0 ? (draw(frame, 0, times[0] || 1) * 0.5) / n : Math.min(1, (now + 0.5 + (now + 1 < n ? draw(frame, times[now + 1] - 12, 12) : 0)) / n);
  const {material: m} = useParts();
  const square = m === 'pixel' || m === 'brutal' || m === 'draft' || m === 'ascii' || m === 'tile' || m === 'iso' || m === 'deco';
  const dot = (i: number) => {
    const color = i === now ? t.colors.primary : m === 'flat' || m === 'type' ? t.colors.text : [t.colors.info, t.colors.alt][i % 2];
    const lit = m === 'tube' || m === 'glow' || m === 'orb' ? `0 0 0.7em ${color}` : m === 'clipped' ? `0.05em 0.1em 0.12em ${faint('#000000', 45)}` : `0 0 0 0.16em ${t.colors.background}`;
    return <div style={{flex: 'none', width: '0.62em', height: '0.62em', boxSizing: 'border-box', borderRadius: square ? 0 : '50%', background: color, border: m === 'toon' || m === 'ink' || m === 'brutal' ? `0.09em solid ${t.colors.text}` : undefined, boxShadow: lit, transform: `scale(${enter(frame, times[i], 10)})${m === 'deco' ? ' rotate(45deg)' : ''}`, position: 'relative'}} />;
  };
  return (
    <Fit max={tall ? 56 : 62} what={p} align={tall ? 'left' : 'center'} gap="1em">
      {p.title && <div style={{textAlign: 'center'}}><Head text={p.title} size="1.25em" /></div>}
      <div style={{position: 'relative', display: 'flex', flexDirection: tall ? 'column' : 'row', width: '100%', gap: tall ? '0.9em' : 0}}>
        <div style={tall ? {position: 'absolute', left: '0.27em', top: '0.6em', bottom: '0.6em', width: '0.08em', background: hairline(t)} : {position: 'absolute', top: '1.72em', left: 0, right: 0, height: '0.08em', background: hairline(t)}}>
          <div style={{width: '100%', height: '100%', background: t.colors.primary, transformOrigin: 'left top', transform: tall ? `scaleY(${reach})` : `scaleX(${reach})`}} />
        </div>
        {p.events.map((e, i) => tall ? (
          <div key={i} style={{display: 'flex', alignItems: 'flex-start', gap: '0.8em'}}>
            <div style={{paddingTop: '0.35em'}}>{dot(i)}</div>
            <In at={times[i]} from="left" style={{minWidth: 0, flex: 1}}><div style={{...face(t, e.date, 'display'), fontSize: '1.05em', color: i === now ? t.colors.primary : t.colors.text}}>{e.date}</div><div data-fit="" style={{...face(t, e.text, 'body', 500), fontSize: '0.8em', color: t.colors.text}}>{e.text}</div></In>
          </div>
        ) : (
          <div key={i} style={{flex: '1 1 0', minWidth: 0, padding: '0 0.35em', display: 'grid', justifyItems: 'center', alignContent: 'start', gap: '0.45em'}}>
            <In at={times[i]} style={{...face(t, e.date, 'display'), lineHeight: 1, height: '1em', color: i === now ? t.colors.primary : t.colors.text, whiteSpace: 'nowrap'}}>{e.date}</In>
            {dot(i)}
            <In at={times[i] + 3} style={{width: '100%'}}><div data-fit="" style={{...face(t, e.text, 'body', 500), fontSize: '0.72em', color: t.colors.text}}>{e.text}</div></In>
          </div>
        ))}
      </div>
    </Fit>
  );
};

type Side = {title: string; points?: string[]};
const Versus: S<{title?: string; left: Side; right: Side}> = ({p, dur}) => {
  const t = useTheme();
  const {tall} = useShape();
  const {material} = useParts();
  const side = (s: Side, at: number, colour: string, i: number) => {
    const filled = !!cardFill(t, material, false, i), ink = cardInk(t, material, false, i);
    return (
      <Card at={at} i={i} from={i ? 'up' : 'left'} accent={colour} pad="0.7em 0.8em" style={{flex: tall ? 'none' : '1 1 0', width: tall ? '100%' : undefined, minWidth: 0, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', alignContent: 'start', gap: '0.5em', textAlign: tall ? 'center' : 'start'}}>
        <div data-fit="" style={{...face(t, s.title, 'title'), fontSize: '1.15em', color: filled ? ink : colour}}>{s.title}</div>
        {(s.points ?? []).map((x, k) => <In key={k} at={at + 8 + k * 7} from="fade"><div data-fit="" style={{...face(t, x, 'body', 500), fontSize: '0.74em', color: ink}}>{x}</div></In>)}
      </Card>
    );
  };
  return (
    <Fit max={tall ? 58 : 74} what={p} gap="0.8em">
      <Head text={p.title} size="1.15em" />
      <div style={{display: 'flex', flexDirection: tall ? 'column' : 'row', alignItems: 'stretch', gap: '0.6em', width: '100%'}}>
        {side(p.left, 4, t.colors.info, 1)}
        {side(p.right, Math.min(Math.round(dur * 0.4), 40), t.colors.primary, 0)}
      </div>
    </Fit>
  );
};

// ---------- words (T1)
const Quote: S<{text: string; who: string; source?: string}> = ({p, dur}) => {
  const t = useTheme();
  const {tall} = useShape();
  const text = p.text.trim().replace(/^["“'”]+|["”'“]+$/g, '');
  const gap = Math.min(3, (dur * 0.5) / text.split(' ').length);
  const {material: m} = useParts();
  const bare = m === 'flat' || m === 'type' || m === 'brutal' || m === 'geo';
  const filled = !bare && !!cardFill(t, m, false, 0), ink = filled ? cardInk(t, m, false, 0) : t.colors.text, mark = filled ? ink : t.colors.primary;
  const inside = (
    <>
      <In at={0} from="grow" style={{...face(t, '1', 'display'), fontSize: '2.4em', height: '0.42em', lineHeight: 0.9, color: mark}}>“</In>
      <div data-fit="" style={{...face(t, text, 'body', 600), color: ink}}><Words text={text} at={5} gap={gap} /></div>
      <div style={filled ? {['--quiet' as string]: ink} : undefined}><Small at={16} size="0.46em" color={mark}>{p.who}</Small><Source text={p.source} size="max(30px, 0.32em)" /></div>
    </>
  );
  return (
    <Fit max={tall ? 74 : 88} what={p} align={tall ? 'center' : 'left'} gap="0.55em">
      {bare ? inside : <Card at={0} i={0} seed="quote" pad="0.9em 0.9em 0.7em" style={{display: 'grid', gap: '0.5em', gridTemplateColumns: 'minmax(0, 1fr)'}}>{inside}</Card>}
    </Fit>
  );
};

const Statement: S<{text: string; accent?: string | string[]}> = ({p, dur}) => {
  const t = useTheme();
  const {tall} = useShape();
  const text = noStop(p.text);
  return (
    <Fit max={tall ? 112 : 132} what={p}>
      <div data-fit="" style={{...face(t, text, 'title'), maxWidth: '100%'}}><Words text={text} accent={p.accent} at={2} gap={Math.min(5, (dur * 0.5) / text.split(' ').length)} /></div>
    </Fit>
  );
};

// ---------- drawings (T1): Claude's own illustration, as data
export type Part = At & {
  shape: 'rect' | 'circle' | 'line' | 'arrow' | 'path' | 'text';
  x?: number; y?: number; w?: number; h?: number; r?: number; x2?: number; y2?: number; d?: string;
  text?: string; size?: number; anchor?: 'start' | 'middle' | 'end';
  fill?: string; stroke?: string; width?: number; opacity?: number;
  enter?: 'fade' | 'draw' | 'grow' | 'rise';
  move?: {x?: number; y?: number; rotate?: number; seconds?: number; repeat?: 'once' | 'again' | 'swing'};
  copies?: {n: number; dx?: number; dy?: number; delay?: number};
};
const Piece: React.FC<{q: Part; at: number; go?: number}> = ({q, at, go = at}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = enter(frame, at, 14);
  const n = (v: unknown, d = 0) => (Number.isFinite(Number(v)) ? Number(v) : d);
  const m = q.move;
  // "again" starts over, fading at both ends so the jump is never seen. "swing" goes there and back. At least a second.
  const each = Math.max(1, n(m?.seconds, 2)) * fps;
  const f = Math.max(0, frame - go);
  const u = !m ? 0 : m.repeat === 'again' ? (f % each) / each : m.repeat === 'swing' ? (1 - Math.cos((f / each) * Math.PI)) / 2 : enter(f, 0, each, (x) => x * x * (3 - 2 * x));
  const ends = m?.repeat === 'again' ? Math.min(1, u * 6, (1 - u) * 6) : 1;
  const middle = (a: unknown, size: unknown, b: unknown) => (q.shape === 'rect' ? n(a) + n(size) / 2 : q.shape === 'path' ? 500 : b !== undefined ? (n(a) + n(b)) / 2 : n(a));
  const cx = middle(q.x, q.w, q.x2), cy = middle(q.y, q.h, q.y2);
  const line = q.shape === 'line' || q.shape === 'arrow';
  const how = q.shape === 'text' && q.enter === 'draw' ? 'fade' : q.enter ?? (line ? 'draw' : 'fade');
  const grow = 0.7 + p * 0.3;
  const transform = [
    m && `translate(${n(m.x) * u} ${n(m.y) * u})`,
    m?.rotate && `rotate(${n(m.rotate) * u} ${cx} ${cy})`,
    how === 'rise' && `translate(0 ${(1 - p) * 60})`,
    how === 'grow' && `translate(${cx * (1 - grow)} ${cy * (1 - grow)}) scale(${grow})`,
  ].filter(Boolean).join(' ');
  const inked = how === 'draw';
  const width = Math.min(40, Math.max(2, n(q.width, 8)));
  const {material} = useParts();
  const filled = line ? 'none' : paint(t, q.fill, q.stroke || inked ? 'none' : 'primary');
  const look = drawn(t, material, filled, paint(t, q.stroke ?? (line ? q.fill : undefined), line || inked ? 'text' : 'none'), width);
  const pen = {stroke: look.stroke, strokeWidth: look.strokeWidth, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  const base = {
    ...pen,
    fill: filled, fillOpacity: look.fillOpacity, strokeDasharray: look.strokeDasharray,
    ...(inked ? {pathLength: 1, strokeDasharray: '1 1', strokeDashoffset: 1 - draw(frame, at, 22), fillOpacity: Number(look.fillOpacity ?? 1) * enter(frame, at + 14, 12)} : {}),
  };
  const tip = () => {
    const a = Math.atan2(n(q.y2) - n(q.y), n(q.x2) - n(q.x)), s = 26 + width;
    const side = (d: number) => `${n(q.x2) - Math.cos(a + d) * s} ${n(q.y2) - Math.sin(a + d) * s}`;
    return <path d={`M${side(0.55)}L${n(q.x2)} ${n(q.y2)}L${side(-0.55)}`} {...pen} fill="none" opacity={enter(frame, at + (inked ? 16 : 0), 6)} />;
  };
  const text = String(q.text ?? '');
  return (
    <g transform={transform || undefined} opacity={n(q.opacity, 1) * (inked ? (frame > at ? 1 : 0) : p) * ends}>
      {q.shape === 'rect' && <rect x={n(q.x)} y={n(q.y)} width={Math.max(0, n(q.w))} height={Math.max(0, n(q.h))} rx={n(q.r)} {...base} />}
      {q.shape === 'circle' && <circle cx={n(q.x)} cy={n(q.y)} r={Math.max(0, n(q.r, 40))} {...base} />}
      {line && <path d={`M${n(q.x)} ${n(q.y)}L${n(q.x2)} ${n(q.y2)}`} {...base} />}
      {q.shape === 'arrow' && tip()}
      {q.shape === 'path' && q.d && <path d={q.d} {...base} />}
      {q.shape === 'text' && <text x={n(q.x)} y={n(q.y)} textAnchor={q.anchor ?? 'middle'} dominantBaseline="middle" fontSize={Math.min(90, Math.max(28, n(q.size, 40)))} fill={paint(t, q.fill, 'text')} style={face(t, text, 'body', 700)}>{text}</text>}
    </g>
  );
};
const Drawing: S<{title?: string; parts: Part[]}> = ({p, dur}) => {
  const {fps} = useVideoConfig();
  const {tall} = useShape();
  const box = useBox();
  const times = useTimes(p.parts, dur, 4);
  const head = p.title ? box.h * (tall ? 0.16 : 0.13) : 0;
  const [x, y, w, h] = useMemo(() => bounds(p.parts), [p.parts]);
  const zoom = Math.min(box.w / w, (box.h - head) / h);
  const [wide, high] = [w * zoom, h * zoom];
  // Parts with the same movement, such as a head and its body, set off together once the last of them is there.
  const go = p.parts.map((q, i) => (q.move ? Math.max(...p.parts.map((o, k) => (o.move && JSON.stringify(o.move) === JSON.stringify(q.move) && (o.at === undefined) === (q.at === undefined) && (o.at ?? 0) === (q.at ?? 0) ? times[k] : 0))) : times[i]));
  const t = useTheme();
  const {material} = useParts();
  const top = (box.h - head - high) / 2;
  return (
    <>
      {p.title && <Fit max={tall ? 68 : 66} what={p.title} box={{...box, h: head * 0.82, y: box.y + top}}><Head text={p.title} size="1em" /></Fit>}
      <svg viewBox={`${x} ${y} ${w} ${h}`} style={{position: 'absolute', left: box.x + (box.w - wide) / 2, top: box.y + head + top, width: wide, height: high, overflow: 'visible', ...coat(t, material)}}>
        {p.parts.map((q, i) => Array.from({length: Math.min(40, Math.max(1, Math.round(q.copies?.n ?? 1)))}, (_, c) => (
          <g key={`${i}-${c}`} transform={c ? `translate(${c * (q.copies?.dx ?? 0)} ${c * (q.copies?.dy ?? 0)})` : undefined}><Piece q={q} at={times[i] + Math.round(c * (q.copies?.delay ?? 0.1) * fps)} go={go[i] + Math.round(c * (q.copies?.delay ?? 0.1) * fps)} /></g>
        )))}
      </svg>
    </>
  );
};

// ---------- images and clips (T4)
const isClip = /\.(mp4|webm|mov|m4v|mkv)(\?|$)/i;
const ImageScene: S<{src?: string; kind?: string; search?: string; caption?: string}> = ({p, dur}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const high = box.h * (p.caption ? 0.74 : 1);
  const caption = p.caption && (
    <Fit max={tall ? 62 : 58} what={p.caption} box={{...box, y: box.y + box.h * 0.78, h: box.h * 0.22}}>
      <div data-fit="" style={{...face(t, p.caption, 'body', 700), color: t.colors.text, background: `color-mix(in srgb, ${t.colors.background} 86%, transparent)`, padding: '0.35em 0.7em', borderRadius: '0.3em', maxWidth: '100%'}}><Words text={p.caption} at={10} /></div>
    </Fit>
  );
  if (!p.src) return (
    <>
      <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w, height: high, border: `4px dashed ${t.colors.muted}`, borderRadius: 24}}>
        <Fit max={tall ? 46 : 48} what={p.search} box={{x: 30, y: 30, w: box.w - 68, h: high - 68}} gap="0.4em">
          <svg viewBox="0 0 20 20" width="2.4em" height="2.4em" fill="none" stroke={t.colors.primary} strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 4h15v12h-15zM3 14l4.5-4.5 3 3 2-2L17 14M13 7.5h.01" /></svg>
          <div data-fit="" style={{...face(t, p.search ?? '', 'body', 600), color: t.colors.text}}>{p.kind === 'video' ? 'Clip: ' : 'Picture: '}{p.search}</div>
        </Fit>
      </div>
      {caption}
    </>
  );
  const {material} = useParts();
  const media: React.CSSProperties = {position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${interpolate(frame, [0, dur], [1.02, 1.1])})`};
  const picture = isClip.test(p.src) ? <OffthreadVideo src={asset(p.src)} muted style={media} /> : <Img src={asset(p.src)} style={media} />;
  // Styles with cards of their own put the picture on one, like a photo on the desk. The plain ones fill the frame.
  const framed = material !== 'flat' && material !== 'type';
  return (
    <>
      {framed ? <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w, fontSize: tall ? 54 : 60}}><Card at={0} i={0} seed="photo" pad="0.28em" style={{width: box.w}}><div style={{position: 'relative', height: high - 50, overflow: 'hidden'}}>{picture}</div></Card></div>
        : <div style={{position: 'absolute', inset: 0, overflow: 'hidden', opacity: enter(frame, 0, 10)}}>{picture}</div>}
      {caption}
    </>
  );
};

export const scenes: Record<string, S<any>> = {
  title: Title, list: List, number: NumberScene, change: Change, bars: Bars, trend: Trend, share: Share, count: Count, flow: Flow, timeline: Timeline,
  versus: Versus, quote: Quote, statement: Statement, drawing: Drawing, image: ImageScene,
};
