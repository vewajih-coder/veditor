import React from 'react';
import {Img, OffthreadVideo, interpolate} from 'remotion';
import {easeInOut, enter, pop, typed} from '../lib/anim';
import {asset, useTheme} from '../lib/context';
import {Card, Kicker, OverlayBase, Placed, useOverlay} from './base';

/** A still or a muted video clip, used inside cards. Empty src draws a themed placeholder. */
export const Media: React.FC<{src?: string; style?: React.CSSProperties; label?: string}> = ({src, style, label}) => {
  const theme = useTheme();
  const base: React.CSSProperties = {width: '100%', height: '100%', objectFit: 'cover', display: 'block', ...style};
  if (!src)
    return (
      <div style={{...base, background: `linear-gradient(135deg, ${theme.colors.info}55, ${theme.colors.primary}44)`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
        <Kicker size={18} color={theme.colors.text}>{label ?? 'media'}</Kicker>
      </div>
    );
  return /\.(mp4|webm|mov|m4v)$/i.test(src) ? <OffthreadVideo src={asset(src)} muted style={base} /> : <Img src={asset(src)} style={base} />;
};

// ---------- Timeline: horizontal dated events; a dot travels and pops at each stop ----------
export type TimelineProps = OverlayBase & {events: {label: string; date?: string}[]; current?: number};
export const Timeline: React.FC<TimelineProps> = ({dur, position = 'bottom', events, current}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const W = 1500;
  const draw = enter(frame, 4, 20);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <div style={{position: 'relative', width: W, height: 160}}>
        <div style={{position: 'absolute', top: 60, left: 0, height: 4, width: W * draw, background: theme.colors.muted}} />
        {events.map((e, i) => {
          const x = (i / Math.max(1, events.length - 1)) * W;
          const at = 4 + (i / Math.max(1, events.length - 1)) * 20;
          const s = pop(frame, at, 10);
          const isCur = current === undefined ? i === events.length - 1 : current === i;
          return (
            <div key={i} style={{position: 'absolute', left: x, top: 0, transform: 'translateX(-50%)', textAlign: 'center', width: 260}}>
              <Kicker size={18} style={{height: 34, opacity: s}}>{e.date}</Kicker>
              <div style={{margin: '8px auto', width: 26, height: 26, borderRadius: 13, transform: `scale(${s * (isCur ? 1.3 : 1)})`, background: isCur ? theme.colors.primary : theme.colors.text}} />
              <div style={{fontSize: 28, fontWeight: 600, color: isCur ? theme.colors.primary : theme.colors.text, opacity: s, fontFamily: theme.fonts.body}}>{e.label}</div>
            </div>
          );
        })}
      </div>
    </Placed>
  );
};

/**
 * SpineList (talking-head reference, measured): a thin gold line runs down the middle
 * of the left area. Each item: the line extends to its node (6 f), the node pops, the
 * "01" number and label fade in on one side and a media card on the other (6 f, dim->full).
 * Items alternate sides and are timed to the words (`at`, seconds).
 */
export type SpineListProps = OverlayBase & {items: {label: string; media?: string; at?: number}[]; x?: number; top?: number; gap?: number};
export const SpineList: React.FC<SpineListProps> = ({dur, items, x = 640, top = 120, gap = 290}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  const starts = items.map((it, i) => (it.at !== undefined ? Math.round(it.at * fps) : 6 + i * 45));
  const lastNode = top + (items.length - 1) * gap + 40;
  // Line grows to the node of the latest item that has started.
  let lineEnd = top;
  starts.forEach((s, i) => {
    const p = enter(frame, s, 6);
    if (p > 0) lineEnd = top + (i ? (i - 1) * gap + 40 : 0) + p * (i ? gap : 40);
  });
  return (
    <div style={{position: 'absolute', inset: 0, opacity: inP * outP}}>
      <div style={{position: 'absolute', left: x - 1, top, height: Math.min(lineEnd, lastNode + 60) - top, width: 2, background: theme.colors.primary, boxShadow: `0 0 10px ${theme.colors.primary}`}} />
      {items.map((it, i) => {
        const s = starts[i];
        const p = enter(frame, s + 4, 6);
        const node = pop(frame, s + 4, 8);
        const y = top + i * gap + 40;
        const left = i % 2 === 0;
        return (
          <React.Fragment key={i}>
            <div style={{position: 'absolute', left: x - 7, top: y - 7, width: 14, height: 14, borderRadius: 7, border: `2px solid ${theme.colors.primary}`, background: theme.colors.background, transform: `scale(${node})`}} />
            <div style={{position: 'absolute', top: y - 30, [left ? 'left' : 'right']: left ? x + 30 : 1920 - x + 30, textAlign: left ? 'left' : 'right', opacity: p, fontFamily: theme.fonts.body}}>
              <Kicker size={18}>{String(i + 1).padStart(2, '0')}</Kicker>
              <div style={{fontSize: 34, fontWeight: 700, color: i === items.length - 1 && p > 0.5 ? theme.colors.primary : theme.colors.text}}>{it.label}</div>
            </div>
            <div style={{position: 'absolute', top: y - 110, width: 400, height: 225, [left ? 'right' : 'left']: left ? 1920 - x + 40 : x + 40, opacity: 0.25 + 0.75 * p, transform: `translateY(${(1 - p) * 12}px)`, borderRadius: 12, overflow: 'hidden', border: '1px solid rgba(255,255,255,0.15)', boxShadow: '0 20px 50px rgba(0,0,0,0.5)'}}>
              <Media src={it.media} label={it.label} />
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};

/**
 * FlowDiagram: Top node -> middle box (with chips) -> bottom node. The connector draws
 * down with a glowing head; chips and a typed line appear in sync; `skipMiddleAt` dims the
 * middle box and routes the line straight through ("doesn't need any of that").
 */
export type FlowDiagramProps = OverlayBase & {
  from: string;
  to: string;
  boxLabel?: string;
  chips?: {text: string; at?: number}[];
  command?: string;
  commandAt?: number;
  lineAt?: number;
  skipMiddleAt?: number;
  x?: number;
};
export const FlowDiagram: React.FC<FlowDiagramProps> = ({dur, from, to, boxLabel, chips = [], command, commandAt, lineAt, skipMiddleAt, x = 600}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  const f = (s: number | undefined, d: number) => (s !== undefined ? Math.round(s * fps) : d);
  const boxIn = enter(frame, 10, 8);
  const lineStart = f(lineAt, 40);
  const line = enter(frame, lineStart, 14, easeInOut);
  const toOn = enter(frame, lineStart + 12, 6);
  const skip = skipMiddleAt !== undefined ? enter(frame, f(skipMiddleAt, 0), 10) : 0;
  const y0 = 100, y1 = 840;
  const headY = y0 + (y1 - y0) * line;
  const node = (label: string, y: number, on: number, play?: boolean) => (
    <div style={{position: 'absolute', left: x, top: y, transform: 'translate(-50%, -50%)', padding: '14px 34px', borderRadius: 12, background: theme.colors.panel, border: `1px solid rgba(255,255,255,${0.1 + 0.2 * on})`, boxShadow: on ? `0 0 30px ${theme.colors.primary}33` : undefined, display: 'flex', alignItems: 'center', gap: 14, fontSize: 32, fontWeight: 700, color: theme.colors.text, opacity: 0.35 + 0.65 * on, fontFamily: theme.fonts.body}}>
      <span style={{color: theme.colors.primary, fontSize: play ? 22 : 18}}>{play ? '▷' : '●'}</span>
      {label}
    </div>
  );
  return (
    <div style={{position: 'absolute', inset: 0, opacity: inP * outP}}>
      <div style={{position: 'absolute', left: x - 1, top: y0, height: headY - y0, width: 2, background: `linear-gradient(${theme.colors.primary}00, ${theme.colors.primary})`}} />
      {line > 0 && line < 1 && <div style={{position: 'absolute', left: x - 6, top: headY - 6, width: 12, height: 12, borderRadius: 6, background: '#fff', boxShadow: `0 0 20px 6px ${theme.colors.primary}`}} />}
      {boxLabel && (
        <div style={{position: 'absolute', left: x - 440, top: 300, width: 880, opacity: boxIn * (1 - 0.75 * skip), transform: `translateX(${skip * -60}px)`}}>
          <Card style={{padding: '20px 26px', minHeight: 200}}>
            <Kicker size={16} style={{marginBottom: 16}}>{boxLabel}</Kicker>
            <div style={{display: 'flex', gap: 20}}>
              {chips.map((c, i) => {
                const p = enter(frame, f(c.at, 16 + i * 10), 6);
                return (
                  <div key={i} style={{flex: 1, padding: '16px 0', textAlign: 'center', borderRadius: 10, background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.12)', fontSize: 28, fontWeight: 700, opacity: p}}>{c.text}</div>
                );
              })}
            </div>
            {command && (
              <div style={{marginTop: 18, fontFamily: theme.fonts.mono, fontSize: 24, color: theme.colors.primary, padding: '8px 14px', background: 'rgba(0,0,0,0.3)', borderRadius: 8, display: 'inline-block'}}>
                {'› '}
                {typed(command, frame, fps, 18, f(commandAt, 30))}
              </div>
            )}
          </Card>
        </div>
      )}
      {node(from, y0, 1)}
      {node(to, y1, toOn, true)}
    </div>
  );
};

// ---------- Waveform: "VOICEOVER" bar with bars and a moving playhead ----------
export type WaveformProps = OverlayBase & {label?: string; bars?: number; width?: number};
export const Waveform: React.FC<WaveformProps> = ({dur, position = 'panelBottom', label = 'Voiceover', bars = 70, width = 1000}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const play = interpolate(frame, [6, dur], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width, padding: '18px 26px', display: 'flex', alignItems: 'center', gap: 22}}>
        <Kicker size={18}>{label}</Kicker>
        <div style={{position: 'relative', flex: 1, height: 50, display: 'flex', alignItems: 'center', gap: 3}}>
          {Array.from({length: bars}).map((_, i) => {
            const h = 8 + Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.37)) * 40;
            const lit = i / bars < play;
            return <div key={i} style={{flex: 1, height: h, borderRadius: 2, background: lit ? theme.colors.primary : 'rgba(255,255,255,0.25)'}} />;
          })}
          <div style={{position: 'absolute', left: `${play * 100}%`, top: -6, bottom: -6, width: 3, background: '#fff', boxShadow: `0 0 10px ${theme.colors.primary}`}} />
        </div>
      </Card>
    </Placed>
  );
};

// ---------- KeywordCaption: a spoken term typed at lower centre ("*claude code") ----------
export type KeywordCaptionProps = OverlayBase & {text: string};
export const KeywordCaption: React.FC<KeywordCaptionProps> = ({dur, text}) => {
  const {frame, fps, theme, outP} = useOverlay(dur);
  return (
    <div style={{position: 'absolute', left: 0, right: 0, bottom: 110, textAlign: 'center', opacity: outP}}>
      <span style={{fontFamily: theme.fonts.mono, fontSize: 52, color: '#fff', textShadow: '0 4px 20px rgba(0,0,0,0.8)'}}>{typed(text, frame, fps, 26)}</span>
    </div>
  );
};

// ---------- LinkBar: orange "↓ Click the link below" bar plus a QR card on the right ----------
export type LinkBarProps = OverlayBase & {text?: string; qr?: string};
export const LinkBar: React.FC<LinkBarProps> = ({dur, text = 'Click the link below', qr}) => {
  const {frame, fps, theme, outP} = useOverlay(dur);
  const bar = enter(frame, 0, 8);
  const q = pop(frame, 3, 10);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: outP}}>
      <div style={{position: 'absolute', left: 120, bottom: 160, display: 'flex', gap: 14, clipPath: `inset(0 ${(1 - bar) * 100}% 0 0)`}}>
        <div style={{width: 84, height: 84, borderRadius: 12, background: '#fff', color: theme.colors.negative, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 48, fontWeight: 900}}>↓</div>
        <div style={{height: 84, width: 520, borderRadius: 12, background: theme.colors.negative, color: '#fff', display: 'flex', alignItems: 'center', paddingLeft: 34, fontSize: 38, fontWeight: 600, fontFamily: theme.fonts.body}}>{typed(text, frame, fps, 30, 6)}</div>
      </div>
      <div style={{position: 'absolute', right: 120, bottom: 110, width: 340, height: 340, background: '#fff', borderRadius: 14, padding: 18, transform: `scale(${q})`}}>
        {qr ? <Img src={asset(qr)} style={{width: '100%', height: '100%'}} /> : <div style={{width: '100%', height: '100%', background: 'repeating-conic-gradient(#111 0 25%, #fff 0 50%) 0 0/34px 34px'}} />}
      </div>
    </div>
  );
};

// ---------- MockInput: a fake app card (icon, title, prompt field, button) ----------
export type MockInputProps = OverlayBase & {title: string; prompt: string; button?: string; strike?: boolean; strikeAt?: number};
export const MockInput: React.FC<MockInputProps> = ({dur, position = 'left', title, prompt, button = 'Generate', strike, strikeAt}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  const s = strike ? enter(frame, strikeAt !== undefined ? Math.round(strikeAt * fps) : 30, 8) : 0;
  return (
    <Placed position={position} inP={inP} outP={outP} style={{left: 140}}>
      <Card style={{width: 820, position: 'relative'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 20}}>
          <div style={{width: 58, height: 58, borderRadius: 14, border: `2px solid ${theme.colors.primary}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: theme.colors.primary, fontSize: 28}}>▣</div>
          <div style={{fontSize: 44, fontWeight: 700}}>{title}</div>
        </div>
        <div style={{display: 'flex', alignItems: 'center', gap: 16, padding: '12px 16px', borderRadius: 12, background: 'rgba(0,0,0,0.3)'}}>
          <span style={{fontFamily: theme.fonts.mono, fontSize: 24, flex: 1, color: theme.colors.muted}}>{typed(prompt, frame, fps, 22, 8)}</span>
          <span style={{padding: '8px 20px', borderRadius: 8, background: 'rgba(255,255,255,0.12)', fontSize: 22, fontWeight: 600}}>{button}</span>
        </div>
        {strike && <div style={{position: 'absolute', left: 20, right: 20, top: '50%', height: 6, background: theme.colors.negative, transformOrigin: 'left', transform: `scaleX(${s}) rotate(-4deg)`}} />}
      </Card>
    </Placed>
  );
};

/**
 * Highlight: a rounded box that draws itself around a region of a screen recording
 * (stroke traces the perimeter over ~12 frames), with the rest of the frame dimmed.
 * Coordinates are in 1920x1080 frame pixels.
 */
export type HighlightProps = OverlayBase & {x: number; y: number; w: number; h: number; dim?: boolean; label?: string};
export const Highlight: React.FC<HighlightProps> = ({dur, x, y, w, h, dim = true, label}) => {
  const {frame, theme, outP} = useOverlay(dur);
  const draw = enter(frame, 0, 12, easeInOut);
  const shade = enter(frame, 0, 8);
  const per = 2 * (w + h);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: outP}}>
      {dim && (
        <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
          <defs>
            <mask id="hl">
              <rect width={1920} height={1080} fill="#fff" />
              <rect x={x} y={y} width={w} height={h} rx={12} fill="#000" />
            </mask>
          </defs>
          <rect width={1920} height={1080} fill="#000" opacity={0.45 * shade} mask="url(#hl)" />
        </svg>
      )}
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
        <rect x={x} y={y} width={w} height={h} rx={12} fill="none" stroke={theme.colors.primary} strokeWidth={5} strokeDasharray={per} strokeDashoffset={per * (1 - draw)} style={{filter: `drop-shadow(0 0 8px ${theme.colors.primary})`}} />
      </svg>
      {label && (
        <div style={{position: 'absolute', left: x, top: y + h + 14, opacity: enter(frame, 10, 8), padding: '6px 14px', borderRadius: 8, background: theme.colors.primary, color: theme.colors.background, fontSize: 26, fontWeight: 700, fontFamily: theme.fonts.body}}>{label}</div>
      )}
    </div>
  );
};
