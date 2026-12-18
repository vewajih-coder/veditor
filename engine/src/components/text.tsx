import React from 'react';

import {easeInOut, enter, pop, typed} from '../lib/anim';
import {colorOf} from '../lib/context';
import {Card, Kicker, OverlayBase, Placed, useOverlay} from './base';

// ---------- TypewriterCard: a quote, post or log line typed out in mono ----------
export type TypewriterCardProps = OverlayBase & {header?: string; text: string; cps?: number; footer?: string; width?: number};
export const TypewriterCard: React.FC<TypewriterCardProps> = ({dur, position = 'left', header, text, cps = 30, footer, width = 900}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  const shown = typed(text, frame, fps, cps, 8);
  const caret = Math.floor(frame / 15) % 2 === 0 && shown.length < text.length + 1;
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width}} accentTop>
        {header && <Kicker size={20} style={{marginBottom: 16}}>{header}</Kicker>}
        <div style={{fontFamily: theme.fonts.mono, fontSize: 34, lineHeight: 1.45, whiteSpace: 'pre-wrap'}}>
          {shown}
          <span style={{opacity: caret ? 1 : 0, color: theme.colors.primary}}>▍</span>
        </div>
        {footer && <Kicker size={18} style={{marginTop: 18}}>{footer}</Kicker>}
      </Card>
    </Placed>
  );
};

// ---------- QuoteHighlight: a quote where a marker sweeps across the key phrase ----------
export type QuoteHighlightProps = OverlayBase & {before?: string; highlight: string; after?: string; source?: string; width?: number};
export const QuoteHighlight: React.FC<QuoteHighlightProps> = ({dur, position = 'left', before = '', highlight, after = '', source, width = 1000}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const sweep = enter(frame, 14, 14, easeInOut);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width}}>
        <div style={{fontSize: 46, lineHeight: 1.35, fontWeight: 500}}>
          “{before}
          <span style={{position: 'relative', whiteSpace: 'nowrap'}}>
            <span
              style={{
                position: 'absolute',
                left: -6,
                right: -6,
                top: '12%',
                bottom: '6%',
                background: theme.colors.primary,
                opacity: 0.9,
                transformOrigin: 'left',
                transform: `scaleX(${sweep})`,
                borderRadius: 4,
                zIndex: 0,
              }}
            />
            <span style={{position: 'relative', zIndex: 1, color: sweep > 0.5 ? theme.colors.background : theme.colors.text}}>{highlight}</span>
          </span>
          {after}”
        </div>
        {source && <Kicker size={18} style={{marginTop: 20}}>{source}</Kicker>}
      </Card>
    </Placed>
  );
};

// ---------- Callout: short label with a leader line pointing at something ----------
export type CalloutProps = OverlayBase & {text: string; x: number; y: number; toX: number; toY: number; color?: string};
export const Callout: React.FC<CalloutProps> = ({dur, text, x, y, toX, toY, color}) => {
  const {frame, theme, outP} = useOverlay(dur);
  const line = enter(frame, 0, 10);
  const lbl = enter(frame, 8, 8);
  const c = colorOf(theme, color ?? 'info');
  const ex = x + (toX - x) * line, ey = y + (toY - y) * line;
  return (
    <div style={{position: 'absolute', inset: 0, opacity: outP}}>
      <svg width={1920} height={1080} style={{position: 'absolute', inset: 0}}>
        <line x1={x} y1={y} x2={ex} y2={ey} stroke={c} strokeWidth={4} />
        <circle cx={toX} cy={toY} r={10 * pop(frame, 8, 10)} fill={c} />
      </svg>
      <div style={{position: 'absolute', left: x, top: y, transform: `translate(-50%, -120%) translateY(${(1 - lbl) * 10}px)`, opacity: lbl}}>
        <Card style={{padding: '12px 20px', border: `2px solid ${c}`}}>
          <span style={{fontSize: 30, fontWeight: 700}}>{text}</span>
        </Card>
      </div>
    </div>
  );
};

// ---------- SectionLabel: mono caps label in the top-left corner ("THREE.JS") ----------
export type SectionLabelProps = OverlayBase & {text: string};
export const SectionLabel: React.FC<SectionLabelProps> = ({dur, position = 'tl', text}) => {
  const {frame, theme, outP} = useOverlay(dur);
  const n = Math.floor(Math.max(0, frame) / 1.5);
  return (
    <Placed position={position} inP={1} outP={outP} style={{top: 40, left: 60}}>
      <Kicker size={22} color={theme.colors.text} style={{opacity: 0.85}}>
        {text.slice(0, n)}
      </Kicker>
    </Placed>
  );
};

// ---------- Checklist: items appear dim then brighten as a check pops ----------
export type ChecklistProps = OverlayBase & {header?: string; items: {text: string; at?: number}[]; width?: number};
export const Checklist: React.FC<ChecklistProps> = ({dur, position = 'panelBottom', header, items, width = 1000}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width, padding: '22px 30px'}}>
        {header && <Kicker size={18} style={{marginBottom: 14}}>{header}</Kicker>}
        {items.map((it, i) => {
          const start = it.at !== undefined ? Math.round(it.at * fps) : 6 + i * 20;
          const appear = enter(frame, start, 6);
          const check = pop(frame, start + 6, 10);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 16, marginBottom: 10, opacity: 0.25 + appear * 0.75}}>
              <div style={{width: 34, height: 34, borderRadius: 17, border: `3px solid ${theme.colors.primary}`, display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
                <span style={{color: theme.colors.primary, fontSize: 22, fontWeight: 900, transform: `scale(${check})`}}>✓</span>
              </div>
              <span style={{fontSize: 30, fontWeight: 600, color: appear > 0.5 ? theme.colors.primary : theme.colors.muted}}>{it.text}</span>
            </div>
          );
        })}
      </Card>
    </Placed>
  );
};

// ---------- PillTags: tags that appear one at a time, synced to speech ----------
export type PillTagsProps = OverlayBase & {header?: string; kicker?: string; tags: {text: string; at?: number}[]; note?: string; noteAt?: number; width?: number};
export const PillTags: React.FC<PillTagsProps> = ({dur, position = 'panelBottom', header, kicker, tags, note, noteAt, width = 1000}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  const noteP = note ? enter(frame, noteAt !== undefined ? Math.round(noteAt * fps) : 12 + tags.length * 14, 8) : 0;
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width, padding: '22px 30px'}}>
        {header && <Kicker size={18} style={{marginBottom: 10}}>{header}</Kicker>}
        {kicker && <Kicker size={22} color={theme.colors.text} style={{marginBottom: 16}}>{kicker}</Kicker>}
        <div style={{display: 'flex', gap: 14}}>
          {tags.map((t, i) => {
            const p = enter(frame, t.at !== undefined ? Math.round(t.at * fps) : 8 + i * 14, 7);
            return (
              <div key={i} style={{opacity: p, transform: `translateY(${(1 - p) * 10}px)`, padding: '8px 22px', borderRadius: 999, background: 'rgba(242,165,65,0.14)', border: `1px solid ${theme.colors.primary}55`, color: theme.colors.primary, fontSize: 26, fontWeight: 600}}>
                {t.text}
              </div>
            );
          })}
        </div>
        {note && <div style={{marginTop: 14, fontSize: 26, color: theme.colors.negative, opacity: noteP}}>{note}</div>}
      </Card>
    </Placed>
  );
};

// ---------- CodePanel: file tab plus code typed line by line, with dim comments ----------
export type CodePanelProps = OverlayBase & {file?: string; lines: string[]; framesPerLine?: number; width?: number};
export const CodePanel: React.FC<CodePanelProps> = ({dur, position = 'panelBottom', file = 'scene.js', lines, framesPerLine = 10, width = 1000}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width, padding: '20px 28px'}}>
        <Kicker size={18} style={{marginBottom: 12}}>{file}</Kicker>
        <div style={{fontFamily: theme.fonts.mono, fontSize: 24, lineHeight: 1.55}}>
          {lines.map((l, i) => {
            const start = 6 + i * framesPerLine;
            const shown = typed(l, frame, fps, 90, start);
            const [code, comment] = shown.split('//');
            return (
              <div key={i} style={{minHeight: '1.55em', whiteSpace: 'pre'}}>
                <span style={{color: theme.colors.text}}>{code}</span>
                {comment !== undefined && <span style={{color: theme.colors.muted}}>//{comment}</span>}
              </div>
            );
          })}
        </div>
      </Card>
    </Placed>
  );
};

// ---------- PromptBar: a chat input box with typed prompt (AI tool demos) ----------
export type PromptBarProps = OverlayBase & {text: string; prefix?: string; cps?: number; width?: number; done?: boolean};
export const PromptBar: React.FC<PromptBarProps> = ({dur, position = 'panelBottom', text, prefix, cps = 24, width = 1000, done}) => {
  const {frame, fps, theme, inP, outP} = useOverlay(dur);
  const shown = typed(text, frame, fps, cps, 6);
  const finished = shown.length >= text.length;
  const ok = done && finished ? pop(frame, 6 + Math.ceil((text.length / cps) * fps) + 6, 10) : 0;
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width, padding: '18px 26px', display: 'flex', alignItems: 'center', gap: 14, position: 'relative'}}>
        {prefix && <span style={{fontFamily: theme.fonts.mono, fontSize: 26, color: theme.colors.primary}}>{prefix}</span>}
        <span style={{fontFamily: theme.fonts.mono, fontSize: 26}}>
          {shown}
          {!finished && <span style={{color: theme.colors.primary}}>▍</span>}
        </span>
        {done && (
          <div style={{position: 'absolute', right: -18, top: -18, width: 40, height: 40, borderRadius: 20, background: theme.colors.primary, color: theme.colors.background, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, transform: `scale(${ok})`}}>✓</div>
        )}
      </Card>
    </Placed>
  );
};

// ---------- LowerThird: name or "link in description" card that slides up ----------
export type LowerThirdProps = OverlayBase & {kicker?: string; title: string; accent?: string; arrow?: boolean};
export const LowerThird: React.FC<LowerThirdProps> = ({dur, position = 'bl', kicker, title, accent, arrow}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  const bob = arrow ? Math.sin(frame / 6) * 4 : 0;
  return (
    <Placed position={position} inP={inP} outP={outP} rise={40} style={{left: 40, bottom: 60}}>
      <Card style={{padding: '18px 26px', display: 'flex', alignItems: 'center', gap: 40}}>
        <div>
          {kicker && <Kicker size={16} style={{marginBottom: 4}}>{kicker}</Kicker>}
          <div style={{fontSize: 30, fontWeight: 700}}>
            {accent && <span style={{color: theme.colors.primary}}>{accent} </span>}
            {title}
          </div>
        </div>
        {arrow && <div style={{fontSize: 34, color: theme.colors.primary, transform: `translateY(${bob}px)`}}>↓</div>}
      </Card>
    </Placed>
  );
};

// ---------- Credit: small footage source tag; HonestyTag: "Demonstration" style label ----------
export type CreditProps = OverlayBase & {text: string; tag?: string};
export const Credit: React.FC<CreditProps> = ({dur, position = 'br', text, tag}) => {
  const {theme, inP, outP} = useOverlay(dur);
  return (
    <Placed position={position} inP={inP} outP={outP} rise={0} style={{display: 'flex', gap: 10, alignItems: 'center'}}>
      {tag && <Kicker size={16} color={theme.colors.background} style={{background: theme.colors.primary, padding: '4px 10px', borderRadius: 4}}>{tag}</Kicker>}
      <Kicker size={16} color={theme.colors.text} style={{background: 'rgba(0,0,0,0.55)', padding: '4px 10px', borderRadius: 4}}>
        {text}
      </Kicker>
    </Placed>
  );
};

// ---------- AgendaList: the "Today:" roadmap, items tick in ----------
export type AgendaListProps = OverlayBase & {title?: string; items: string[]; active?: number};
export const AgendaList: React.FC<AgendaListProps> = ({dur, position = 'left', title = 'Today', items, active}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width: 820}}>
        <Kicker style={{marginBottom: 18, color: theme.colors.primary}}>{title}</Kicker>
        {items.map((it, i) => {
          const p = enter(frame, 6 + i * theme.motion.staggerFrames, 8);
          const isActive = active === i;
          return (
            <div key={i} style={{display: 'flex', gap: 20, alignItems: 'baseline', marginBottom: 14, opacity: p * (active === undefined || isActive ? 1 : 0.4), transform: `translateX(${(1 - p) * 20}px)`}}>
              <span style={{fontFamily: theme.fonts.mono, fontSize: 24, color: theme.colors.primary}}>{String(i + 1).padStart(2, '0')}</span>
              <span style={{fontSize: 38, fontWeight: 600}}>{it}</span>
            </div>
          );
        })}
      </Card>
    </Placed>
  );
};

// ---------- CTA: QR card plus a round badge whose text types in ----------
export type CTAProps = OverlayBase & {qr?: string; caption?: string; badge: string; dim?: boolean};
export const CTA: React.FC<CTAProps> = ({dur, qr, caption, badge, dim = true}) => {
  const {frame, fps, theme, outP} = useOverlay(dur);
  const shade = enter(frame, 0, 3);
  const card = pop(frame, 2, 10);
  const circle = pop(frame, 5, 10);
  const shown = typed(badge, frame, fps, 30, 9);
  return (
    <div style={{position: 'absolute', inset: 0, opacity: outP}}>
      {dim && <div style={{position: 'absolute', inset: 0, background: 'rgba(30,32,40,0.55)', opacity: shade}} />}
      <div style={{position: 'absolute', left: 180, top: 120, transform: `scale(${card})`, transformOrigin: 'center'}}>
        <div style={{background: '#fff', borderRadius: 18, padding: 22, width: 400, boxShadow: '0 30px 80px rgba(0,0,0,0.45)'}}>
          {qr ? <img src={qr} style={{width: '100%'}} /> : <div style={{width: '100%', aspectRatio: '1', background: 'repeating-conic-gradient(#111 0 25%, #fff 0 50%) 0 0/40px 40px'}} />}
        </div>
        {caption && <div style={{marginTop: 14, fontSize: 28, fontWeight: 700, color: theme.colors.text, textAlign: 'center', fontFamily: theme.fonts.body}}>{caption}</div>}
      </div>
      <div style={{position: 'absolute', left: 660, top: 140, width: 300, height: 300, borderRadius: 150, background: theme.colors.negative, transform: `scale(${circle})`, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 40, color: '#fff', fontSize: 38, fontWeight: 600, lineHeight: 1.2, fontFamily: theme.fonts.body}}>
        {shown}
      </div>
    </div>
  );
};

// ---------- WatchList: "what to watch" bullets with dashes drawing in ----------
export type WatchListProps = OverlayBase & {title?: string; items: string[]};
export const WatchList: React.FC<WatchListProps> = ({dur, position = 'left', title = 'What to watch', items}) => {
  const {frame, theme, inP, outP} = useOverlay(dur);
  return (
    <Placed position={position} inP={inP} outP={outP}>
      <Card style={{width: 900}} accentTop>
        <Kicker style={{marginBottom: 18, color: theme.colors.primary}}>{title}</Kicker>
        {items.map((it, i) => {
          const p = enter(frame, 8 + i * 10, 10);
          return (
            <div key={i} style={{display: 'flex', alignItems: 'center', gap: 18, marginBottom: 16}}>
              <div style={{height: 4, width: 36 * p, background: theme.colors.primary}} />
              <span style={{fontSize: 36, opacity: p}}>{it}</span>
            </div>
          );
        })}
      </Card>
    </Placed>
  );
};

