// The titles of styles.ts. A title comes in, holds and leaves smoothly, and never has a full stop.
import React from 'react';
import {random, useCurrentFrame, useVideoConfig} from 'remotion';
import {easeInOut, enter, pop} from '../../lib/anim';
import {spelled} from '../../fonts';
import {useTheme} from '../../lib/context';
import {inkOn, isDark} from '../../look';
import type {StyleParts} from '../../styles';
import {useBox, useShape} from '../box';
import {Fit, In, Small, Words, draw, face} from '../kit';
import {isUrdu} from '../words';
import {Outline, PaperClip, faint, hand, inks, jagged, mixed, sheet, useParts} from './material';

export type TitleProps = {text: string; accent?: string; kicker?: string; number?: number};
type T = React.FC<{p: TitleProps; small: string}>;
const many = (n: number) => Array.from({length: n}, (_, i) => i);
const lines = (p: TitleProps) => p.text.split('\n');

/** The words of a title, in whatever way the style brings words in. */
const Text: React.FC<{p: TitleProps; at?: number; gap?: number; color?: string; accentColor?: string; style?: React.CSSProperties; mark?: boolean}> = ({p, at = 5, gap = 3, color, accentColor, style, mark}) => {
  const t = useTheme();
  return <div data-fit="" style={{position: 'relative', maxWidth: '100%', boxSizing: 'border-box', ...face(t, p.text, 'title'), ...style}}>{lines(p).map((l, i) => <div key={i}><Words text={l} at={at + i * 5} gap={gap} accent={p.accent} color={color} accentColor={accentColor} mark={mark} /></div>)}</div>;
};
const Over: React.FC<{small: string; color?: string; at?: number; style?: React.CSSProperties}> = ({small, color, at = 2, style}) => {
  const t = useTheme();
  return small ? <Small at={at} color={color ?? t.colors.primary} style={style}>{small}</Small> : null;
};

const own: T = ({p, small}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const style = t.titleStyle, strip = style === 'tape' || style === 'bar', wipe = draw(frame, 0, 14);
  return (
    <Fit max={tall ? 132 : 168} what={p}>
      <Over small={small} />
      <div data-fit="" style={{position: 'relative', maxWidth: '100%', boxSizing: 'border-box', ...(strip ? {padding: '0.22em 0.42em 0.26em', transform: style === 'tape' ? 'rotate(-1.5deg)' : undefined} : {}), ...(style === 'frame' ? {padding: '0.4em 0.6em'} : {})}}>
        {strip && <div style={{position: 'absolute', inset: 0, background: t.colors.tape, borderRadius: style === 'bar' ? '0.12em' : 2, transform: `scaleX(${wipe})`, transformOrigin: 'left'}} />}
        {style === 'frame' && [-1, 1].map((side) => <div key={side} style={{position: 'absolute', top: 0, bottom: 0, left: side < 0 ? 0 : undefined, right: side > 0 ? 0 : undefined, width: '0.3em', border: `0.045em solid ${t.colors.primary}`, [side < 0 ? 'borderRight' : 'borderLeft']: 0, transform: `scaleY(${wipe})`}} />)}
        <Text p={strip ? {...p, accent: undefined} : p} at={4} color={strip ? t.colors.tapeText : undefined} />
      </div>
      {style === 'underline' && <div style={{width: '2.2em', height: '0.07em', background: t.colors.primary, transform: `scaleX(${draw(frame, 10, 16)})`}} />}
    </Fit>
  );
};

/** A strip torn from a page over one bright circle, the marked word under a highlighter. */
const torn: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const size = Math.min(box.w, box.h) * (tall ? 1 : 0.92), k = Math.min(1, (Math.floor(frame / 2) + 1) / 5);
  return (
    <>
      <div style={{position: 'absolute', left: box.x + box.w * (tall ? 0.5 : 0.7) - size / 2, top: box.y + box.h * 0.5 - size / 2, width: size, height: size, borderRadius: '50%', background: c.info, transform: `scale(${k})`}}>
        <div style={{position: 'absolute', inset: 0, borderRadius: '50%', backgroundImage: `radial-gradient(${faint(c.text, 70)} 33%, transparent 37%)`, backgroundSize: '17px 17px', opacity: 0.55, WebkitMaskImage: 'linear-gradient(150deg, transparent 52%, #000)', maskImage: 'linear-gradient(150deg, transparent 52%, #000)'}} />
      </div>
      <Fit max={tall ? 124 : 150} what={p}>
        <In at={4} from="left" seed="strip" style={{maxWidth: '100%'}}>
          <div style={{position: 'relative', padding: '0.5em 0.7em 0.55em', transform: 'rotate(-2deg)', textAlign: tall ? 'center' : 'start'}}>
            <div style={{position: 'absolute', inset: 0, filter: `drop-shadow(0.05em 0.1em 0 ${faint('#000000', 32)})`}}><div style={{position: 'absolute', inset: 0, background: sheet(t), clipPath: jagged('title', 1.2, 16, 'tb')}} /></div>
            <div style={{position: 'relative', display: 'grid', gap: '0.12em'}}>
              <Over small={small} at={10} style={{textTransform: 'uppercase', letterSpacing: '0.14em', fontSize: '0.24em'}} />
              <Text p={p} at={10} mark />
            </div>
          </div>
        </In>
      </Fit>
    </>
  );
};

/** An index card held by a paper clip, with a photo corner behind it. */
const card: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const {tall} = useShape();
  return (
    <Fit max={tall ? 104 : 128} what={p}>
      <In at={2} from="up" seed="card" style={{maxWidth: '100%', position: 'relative'}}>
        <div className="ve-loose" style={{position: 'absolute', inset: '0.2em -0.35em -0.3em 0.5em', background: mixed(c.alt, 45, sheet(t)), transform: 'rotate(3.5deg)', boxShadow: `0 0.1em 0.25em ${faint('#000000', 34)}`}} />
        <div style={{position: 'relative', padding: '0.75em 0.8em 0.7em', transform: 'rotate(-1.3deg)', background: `linear-gradient(transparent 0.62em, ${c.primary} 0.62em calc(0.62em + 4px), transparent calc(0.62em + 4px)), repeating-linear-gradient(${sheet(t)} 0 0.56em, ${mixed(c.info, 28, sheet(t))} 0.56em calc(0.56em + 2px))`, boxShadow: `0 0.14em 0.4em ${faint('#000000', 42)}`}}>
          <PaperClip color={mixed(c.text, 58, '#FFFFFF')} style={{top: '-0.62em', left: '0.9em', transform: 'rotate(5deg)'}} />
          {small && <div style={{position: 'absolute', right: '0.7em', top: '0.2em'}}><Over small={small} at={12} style={{fontSize: '0.22em'}} /></div>}
          <Text p={p} at={10} />
        </div>
      </In>
    </Fit>
  );
};

const speech: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const {tall} = useShape();
  return (
    <Fit max={tall ? 112 : 132} what={p}>
      <In at={6} from="grow" seed="say" style={{maxWidth: '100%'}}>
        <div style={{position: 'relative', background: sheet(t), border: `0.07em solid ${c.text}`, borderRadius: '0.75em', padding: '0.55em 0.75em 0.6em', boxShadow: `0 0.1em 0 ${c.text}`}}>
          <svg className="ve-loose" viewBox="0 0 60 60" style={{position: 'absolute', width: '0.8em', height: '0.8em', ...(tall ? {bottom: '-0.72em', left: '50%', marginLeft: '-0.2em'} : {right: '-0.68em', bottom: '0.5em', transform: 'rotate(-90deg)'})}}><path d="M4 0 34 54 52 0" fill={sheet(t)} stroke={c.text} strokeWidth={5.3} strokeLinejoin="round" /></svg>
          <Over small={small} at={8} />
          <Text p={p} at={10} />
        </div>
      </In>
    </Fit>
  );
};

const planet: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const s = Math.min(box.h * (tall ? 0.42 : 0.74), box.w * (tall ? 0.7 : 0.34)), k = pop(frame, 0, 18);
  const top: React.CSSProperties = tall ? {left: box.x + (box.w - s) / 2, top: box.y + box.h * 0.04} : {left: box.x, top: box.y + (box.h - s) / 2};
  const moon = (far: number, size: number, speed: number, color: string, i: number, front: boolean) => {
    const a = frame * speed + i * 2.1, x = Math.cos(a) * far, y = Math.sin(a) * far * 0.34;
    return Math.sin(a) > 0 === front ? <circle key={i} cx={x} cy={y} r={size * (1 + Math.sin(a) * 0.14)} fill={color} /> : null;
  };
  const moons = (front: boolean) => [moon(150, 13, 0.034, c.info, 0, front), moon(178, 9, 0.024, c.alt, 1, front), moon(150, 8, 0.034, c.text, 2, front)];
  return (
    <>
      <svg viewBox="-200 -200 400 400" style={{position: 'absolute', ...top, width: s, height: s, overflow: 'visible', transform: `scale(${k})`, filter: `drop-shadow(0 0 46px ${faint(c.primary, 65)})`}}>
        <g transform="rotate(-14)"><path d="M-178 0A178 60 0 0 1 178 0" fill="none" stroke={faint(c.text, 40)} strokeWidth={5} />{moons(false)}
          <circle r={112} fill={c.primary} /><clipPath id="ve-t"><circle r={112} /></clipPath>
          <g clipPath="url(#ve-t)">{many(4).map((i) => <ellipse key={i} cx={((frame * 0.7 + i * 92) % 360) - 180} cy={-56 + i * 38} rx={44} ry={12} fill={faint('#FFFFFF', 24)} />)}<circle cx={44} cy={40} r={130} fill="none" stroke={faint('#000000', 22)} strokeWidth={56} /></g>
          <path d="M-178 0A178 60 0 0 0 178 0" fill="none" stroke={faint(c.text, 75)} strokeWidth={6} />{moons(true)}</g>
      </svg>
      <Fit max={tall ? 112 : 136} what={p} align={tall ? 'center' : 'left'} box={tall ? {...box, y: box.y + box.h * 0.5, h: box.h * 0.5} : {...box, x: box.x + s * 1.22, w: box.w - s * 1.22}}>
        <div style={{display: 'grid', gap: '0.2em', justifyItems: tall ? 'center' : 'start'}}><Over small={small} at={10} /><Text p={p} at={10} accentColor={c.alt} /></div>
      </Fit>
    </>
  );
};

/** Handwriting, underlined twice, with a ring round the word that matters. */
const written: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const {material} = useParts();
  const done = 14 + p.text.length * 1.3;
  return (
    <Fit max={tall ? 142 : 176} what={p}>
      <Over small={small} />
      <Text p={p} at={6} />
      <svg viewBox="0 0 600 50" preserveAspectRatio="none" style={{width: '3.6em', height: '0.32em', overflow: 'visible', ...hand(material)}} fill="none" stroke={c.primary} strokeWidth={11} strokeLinecap="round">
        <path d="M6 16C160 4 420 6 594 14" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw(frame, done, 12)} opacity={frame > done ? 1 : 0} /><path d="M60 42C220 30 400 32 540 38" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw(frame, done + 9, 10)} opacity={frame > done + 9 ? 1 : 0} />
      </svg>
    </Fit>
  );
};

const glow: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const k = enter(frame, 0, 50), s = Math.min(box.w, box.h) * 1.15;
  return (
    <>
      <div style={{position: 'absolute', left: box.x + box.w / 2 - s / 2, top: box.y + box.h * (1.18 - k * 0.3), width: s, height: s, borderRadius: '50%', background: `linear-gradient(${mixed(c.primary, 60, c.background)}, ${c.background} 46%)`, borderTop: `5px solid ${mixed(c.primary, 55, '#FFFFFF')}`, boxShadow: `0 -24px 130px ${faint(c.primary, 75)}`, opacity: k}} />
      <Fit max={tall ? 128 : 164} what={p}>
        {small && <In at={4} style={{border: `0.012em solid ${faint(c.text, 35)}`, borderRadius: 99, padding: '0.09em 0.3em 0.11em', background: faint(c.text, 9)}}><Over small={small} at={4} color={c.text} style={{fontSize: '0.22em'}} /></In>}
        <Text p={p} at={8} gap={5} style={{filter: `drop-shadow(0 0 0.24em ${faint(c.primary, 55)})`}} />
      </Fit>
    </>
  );
};

const windowPane: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const dark = isDark(c.background);
  return (
    <Fit max={tall ? 112 : 136} what={p}>
      <In at={0} from="grow" seed="pane" style={{maxWidth: '100%', minWidth: tall ? '100%' : '62%'}}>
        <div style={{background: dark ? faint(c.text, 13) : 'rgba(255,255,255,0.55)', border: `3px solid ${dark ? faint(c.text, 40) : '#FFFFFF'}`, borderRadius: '0.38em', backdropFilter: 'blur(30px) saturate(1.4)', boxShadow: `0 0.2em 0.7em ${faint(c.text, 24)}`, overflow: 'hidden'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '0.09em', padding: '0.16em 0.24em', borderBottom: `2px solid ${faint(c.text, 12)}`}}>{[c.primary, c.alt, c.info].map((x) => <i key={x} style={{width: '0.13em', height: '0.13em', borderRadius: '50%', background: x}} />)}<span style={{flex: 1}} /><Over small={small} at={8} color={c.muted} style={{fontSize: '0.2em'}} /></div>
          <div style={{padding: '0.42em 0.5em 0.4em'}}><Text p={p} at={10} gap={4} /></div>
          <div style={{margin: '0 0.5em 0.4em', height: '0.07em', borderRadius: 9, background: faint(c.text, 14)}}><div style={{height: '100%', borderRadius: 9, background: c.primary, width: `${draw(frame, 14, 46) * 100}%`}} /></div>
        </div>
      </In>
    </Fit>
  );
};

/** One line per thought, each as wide as the frame lets it, over a huge number. */
const poster: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const words = p.text.split(/\s+/), n = lines(p).length > 1 ? 0 : Math.min(words.length, tall ? 4 : words.length > 3 ? 3 : 2);
  // Words are shared out over the lines so every line is about equally long.
  const rows = !n ? lines(p) : words.reduce<string[]>((a, w, i) => { const want = words.join(' ').length / n; if (i && (a[a.length - 1] + w).length <= want + 1) a[a.length - 1] += ` ${w}`; else if (a.length < n || !i) a.push(w); else a[a.length - 1] += ` ${w}`; return a; }, []);
  const top = small ? 70 : 0, high = (box.h - top) / rows.length; // the small line has its own place inside the box
  return (
    <>
      {p.number !== undefined && <div style={{position: 'absolute', right: box.x * 0.4, bottom: box.y * 0.2, ...face(t, '1', 'display'), fontSize: box.h * 0.9, lineHeight: 0.8, color: faint(c.text, 10), transform: `translateX(${(1 - enter(frame, 0, 40)) * 140}px)`}}>{p.number}</div>}
      {rows.map((r, i) => {
        const hot = p.accent && p.accent.split(/\s+/).some((a) => r.toLowerCase().includes(a.toLowerCase()));
        return (
          <Fit key={i} max={Math.min(high * 0.98, tall ? 260 : 420)} what={r} align={tall ? 'center' : 'left'} box={{...box, y: box.y + top + i * high, h: high}}>
            <div style={{position: 'relative', alignSelf: tall ? 'center' : 'flex-start', maxWidth: '100%'}}>
              {hot && <div style={{position: 'absolute', inset: '0.04em -0.08em', background: c.primary, transform: `scaleX(${enter(frame, 12 + i * 8, 7)}) skewX(-7deg)`, transformOrigin: '0 50%'}} />}
              <div data-fit="" style={{position: 'relative', ...face(t, r, 'title'), lineHeight: isUrdu(r) ? 1.8 : 1, textTransform: 'uppercase', whiteSpace: 'nowrap'}}><Words text={r} at={2 + i * 8} gap={4} color={hot ? inkOn(c.primary, t) : undefined} /></div>
            </div>
          </Fit>
        );
      })}
      {small && <div style={{position: 'absolute', left: box.x, top: box.y, fontSize: 40}}><Small at={2} size="1em">{small}</Small></div>}
    </>
  );
};

const sign: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const {tall} = useShape();
  return (
    <Fit max={tall ? 124 : 156} what={p}>
      <Over small={small} color={c.info} style={{textShadow: `0 0 0.5em ${c.info}`}} />
      <div style={{position: 'relative', padding: '0.5em 0.7em 0.55em', maxWidth: '100%', boxSizing: 'border-box'}}>
        <Outline at={0} color={mixed(c.info, 70, '#FFFFFF')} width={0.055} round="0.4em" long={26} style={{filter: `drop-shadow(0 0 0.08em ${c.info}) drop-shadow(0 0 0.28em ${c.info})`}} />
        <Outline at={10} color={mixed(c.primary, 70, '#FFFFFF')} width={0.025} round="0.3em" long={26} inset="0.13em" style={{width: 'calc(100% - 0.26em)', height: 'calc(100% - 0.26em)', filter: `drop-shadow(0 0 0.1em ${c.primary})`}} />
        <Text p={p} at={14} gap={6} style={{textShadow: `0 0 0.06em ${c.primary}, 0 0 0.18em ${c.primary}, 0 0 0.5em ${faint(c.primary, 70)}`}} color={mixed('#FFFFFF', 82, c.primary)} accentColor={mixed('#FFFFFF', 60, c.alt)} />
      </div>
    </Fit>
  );
};

const burst: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall, W} = useShape();
  const box = useBox();
  const k = pop(frame, 0, 12), n = 22;
  const star = (a: number, b: number) => many(n * 2).map((i) => { const r = (i % 2 ? b : a) * (0.93 + random(`bu${i}`) * 0.14), w = (i / n) * Math.PI; return `${i ? 'L' : 'M'}${(50 + Math.cos(w) * r).toFixed(1)} ${(50 + Math.sin(w) * r).toFixed(1)}`; }).join('') + 'Z';
  const w = tall ? W * 0.92 : box.w * 0.96, h = tall ? box.h * 0.74 : box.h * 1.04;
  return (
    <>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{position: 'absolute', left: (W - w) / 2, top: box.y + (box.h - h) / 2, width: w, height: h, overflow: 'visible', transform: `scale(${k}) rotate(${(1 - k) * -18}deg)`}}>
        <path d={star(52, 40)} fill={c.text} transform="translate(1.1 1.8)" /><path d={star(52, 40)} fill={c.primary} stroke={c.text} strokeWidth={5} vectorEffect="non-scaling-stroke" /><path d={star(43, 34)} fill={sheet(t)} />
      </svg>
      <Fit max={tall ? 118 : 160} what={p} box={{x: box.x + box.w * (tall ? 0.04 : 0.17), w: box.w * (tall ? 0.92 : 0.66), y: box.y + box.h * 0.22, h: box.h * 0.56}}>
        <Over small={small} at={10} />
        <Text p={p} at={8} gap={4} style={{transform: 'rotate(-3deg)', letterSpacing: '0.02em'}} />
      </Fit>
    </>
  );
};

const dialog: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const e = '0.09em';
  return (
    <Fit max={tall ? 70 : 96} what={p}>
      <In at={0} from="up" style={{maxWidth: '100%', padding: '0.4em'}}>
        <div style={{position: 'relative', background: mixed(c.background, 78, '#000000'), padding: '0.8em 0.9em 1em', textAlign: 'start', boxShadow: `0 -${e} 0 ${c.text}, 0 ${e} 0 ${c.text}, -${e} 0 0 ${c.text}, ${e} 0 0 ${c.text}, 0 -0.2em 0 ${c.background}, 0 0.2em 0 ${c.background}, -0.2em 0 0 ${c.background}, 0.2em 0 0 ${c.background}`}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '0.5em', marginBottom: '0.7em'}}>
            <Over small={small || 'LEVEL 1'} at={4} style={{fontSize: '0.4em', whiteSpace: 'nowrap'}} />
            <div style={{flex: 1, height: '0.28em', background: faint(c.text, 18)}}><div style={{height: '100%', width: `${(Math.ceil(draw(frame, 6, 36) * 12) / 12) * 100}%`, background: c.alt}} /></div>
          </div>
          <Text p={p} at={8} gap={4} style={{lineHeight: 1.45, letterSpacing: 0}} />
          <div style={{position: 'absolute', right: '0.5em', bottom: '0.35em', fontSize: '0.5em', color: c.primary, opacity: Math.floor(frame / 12) % 2 ? 1 : 0}}>▼</div>
        </div>
      </In>
    </Fit>
  );
};

const plate: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const k = draw(frame, 8, 28);
  const tag: React.CSSProperties = {fontFamily: `'${t.fonts.mono}', monospace`, fontSize: '0.17em', color: c.muted, padding: '0.5em 0.8em', letterSpacing: '0.06em', whiteSpace: 'nowrap'};
  return (
    <Fit max={tall ? 112 : 138} what={p}>
      <div style={{position: 'relative', maxWidth: '100%', boxSizing: 'border-box', marginTop: '0.4em'}}>
        <svg viewBox="0 0 100 10" preserveAspectRatio="none" style={{position: 'absolute', left: 0, top: '-0.42em', width: '100%', height: '0.24em', overflow: 'visible'}} stroke={c.info} fill="none"><g strokeWidth={3} opacity={k}><path vectorEffect="non-scaling-stroke" d={`M${50 - 50 * k} 5H${50 + 50 * k}M${50 - 50 * k} 0V10M${50 + 50 * k} 0V10`} /></g></svg>
        <Outline at={0} color={c.text} width={0.02} round="0" long={34} />
        <div style={{padding: '0.42em 0.55em 0.4em'}}><Text p={p} at={12} gap={4} /></div>
        <div style={{display: 'flex', borderTop: `3px solid ${faint(c.text, 60)}`, clipPath: `inset(0 ${(1 - k) * 100}% 0 0)`}}>
          <span style={{...tag, flex: 1, textAlign: 'start', color: c.primary}}>{small || 'SHEET 01'}</span><span style={{...tag, borderLeft: `3px solid ${faint(c.text, 60)}`}}>SCALE 1:1</span>
        </div>
      </div>
    </Fit>
  );
};

const player: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const {tall} = useShape();
  const box = useBox();
  const s = Math.floor(frame / fps), two = (n: number) => String(n).padStart(2, '0');
  const osd: React.CSSProperties = {position: 'absolute', fontFamily: `'${spelled('VT323')}', monospace`, fontSize: tall ? 54 : 58, color: c.text, textShadow: `3px 0 0 ${faint(c.primary, 80)}, -3px 0 0 ${faint(c.info, 80)}`};
  const split = Math.max(0, 1 - frame / 16) * 0.16 + 0.022;
  return (
    <>
      <div style={{...osd, left: box.x, top: box.y}}>PLAY ►</div><div style={{...osd, right: box.x, top: box.y}}>SP</div>
      <div style={{...osd, right: box.x, top: box.y + box.h - 62}}>0:00:{two(s)}:{two(frame % fps)}</div>
      <Fit max={tall ? 168 : 230} what={p} box={{...box, y: box.y + 70, h: box.h - 140}}>
        <Over small={small} />
        <Text p={p} at={4} style={{lineHeight: 0.92, textTransform: 'uppercase', textShadow: `${split}em 0 0 ${faint(c.primary, 85)}, ${-split}em 0 0 ${faint(c.info, 85)}`}} accentColor={c.alt} />
      </Fit>
    </>
  );
};

const stack: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const {tall} = useShape();
  const words = p.text.split(/\s+/), n = Math.min(words.length, tall ? 4 : 3);
  const rows = lines(p).length > 1 ? lines(p) : many(n).map((i) => words.slice(Math.round((i * words.length) / n), Math.round(((i + 1) * words.length) / n)).join(' '));
  const fills = [c.primary, c.alt, c.info];
  return (
    <Fit max={tall ? 116 : 138} what={p} gap="0.14em">
      {small && <In at={2} style={{background: c.text, color: c.background, padding: '0.06em 0.22em'}}><Over small={small} color={c.background} style={{fontSize: '0.24em'}} /></In>}
      {rows.map((r, i) => (
        <In key={i} at={3 + i * 5} from={i % 2 ? 'up' : 'left'} style={{maxWidth: '100%', marginLeft: `${i % 2 ? 0.7 : 0}em`}}>
          <div data-fit="" style={{...face(t, r, 'title'), background: fills[i % 3], color: inkOn(fills[i % 3], t), border: `0.05em solid ${c.text}`, boxShadow: `0.1em 0.1em 0 ${c.text}`, padding: '0.14em 0.3em 0.18em', transform: `rotate(${[-1.6, 1.2, -0.7][i % 3]}deg)`, textTransform: 'uppercase'}}>{r}</div>
        </In>
      ))}
    </Fit>
  );
};

/** Letters like pressed clay, with toys that drop in beside them. */
const toy: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const puff = (x: string): React.CSSProperties => ({background: x, boxShadow: `inset 0.04em 0.05em 0.09em ${faint('#FFFFFF', 62)}, inset -0.05em -0.07em 0.12em ${faint('#000000', 24)}, 0 0.1em 0.12em ${faint(c.text, 28)}`});
  const drop = (i: number) => { const k = pop(frame, 12 + i * 5, 16); return {transform: `translateY(${(k - 1) * 1.6}em) scale(${k > 0 ? 1 : 0}, ${k > 1 ? 2 - k : 1})`}; };
  return (
    <Fit max={tall ? 136 : 172} what={p} gap="0.22em">
      <div style={{display: 'flex', gap: '0.2em', alignItems: 'flex-end', height: '0.8em'}}>
        <i style={{width: '0.62em', height: '0.62em', borderRadius: '50%', ...puff(c.primary), ...drop(0)}} /><i style={{width: '0.56em', height: '0.56em', borderRadius: '0.17em', ...puff(c.info), ...drop(1)}} /><i style={{width: '0.3em', height: '0.3em', borderRadius: '50%', border: `0.17em solid ${c.alt}`, boxShadow: `0 0.1em 0.12em ${faint(c.text, 28)}`, ...drop(2)}} />
      </div>
      <Text p={p} at={6} gap={4} style={{textShadow: `0 0.02em 0 ${faint('#FFFFFF', 70)}, 0 0.06em 0.06em ${faint(c.text, 30)}`}} />
      <Over small={small} at={16} color={c.muted} />
    </Fit>
  );
};

const spot: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const s = Math.min(box.w, box.h) * (tall ? 0.98 : 0.96), n = 26, k = enter(frame, 0, 30);
  return (
    <>
      <svg viewBox="0 0 100 100" style={{position: 'absolute', left: box.x + (box.w - s) * (tall ? 0.5 : 1), top: box.y + (box.h - s) / 2, width: s, height: s, overflow: 'visible'}}>
        {many(n * n).map((i) => { const x = ((i % n) + 0.5) * (100 / n), y = (Math.floor(i / n) + 0.5) * (100 / n), d = Math.hypot(x - 50, y - 50); if (d > 50) return null; const r = (0.5 + 1.75 * (1 - y / 100)) * Math.min(1, Math.max(0, k * 2.4 - d / 36)); return r > 0.05 ? <circle key={i} cx={x} cy={y} r={r} fill={c.info} /> : null; })}
      </svg>
      <Fit max={tall ? 156 : 216} what={p} align={tall ? 'center' : 'left'}>
        <Over small={small} />
        <Text p={p} at={6} gap={4} style={{textTransform: 'uppercase', ...(tall ? {} : {maxWidth: '78%'}), WebkitTextStroke: `0.1em ${c.background}`, paintOrder: 'stroke fill', lineHeight: isUrdu(p.text) ? 2 : 1.08}} />
      </Fit>
    </>
  );
};

const compose: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const s = Math.min(box.h * (tall ? 0.42 : 0.86), box.w * (tall ? 0.9 : 0.38));
  const turn = (at: number, a: number, x: number, y: number) => `rotate(${(1 - enter(frame, at, 22, easeInOut)) * a} ${x} ${y})`;
  return (
    <>
      <svg viewBox="0 0 100 100" style={{position: 'absolute', left: tall ? box.x + (box.w - s) / 2 : box.x + box.w - s, top: tall ? box.y : box.y + (box.h - s) / 2, width: s, height: s, overflow: 'visible'}}>
        <g transform={turn(0, 180, 50, 50)}><path d="M0 50A50 50 0 0 1 50 0V50Z" fill={c.primary} /></g><g transform={turn(4, -90, 50, 50)}><path d="M50 0H100V50H50Z" fill={c.info} /></g><g transform={turn(8, 90, 50, 50)}><path d="M0 50H50V100A50 50 0 0 1 0 50Z" fill={c.alt} /></g>
        <circle cx={75} cy={75} r={25 * enter(frame, 12, 18)} fill={c.text} /><circle cx={75} cy={25} r={12 * enter(frame, 16, 18)} fill={c.alt} /><g transform={turn(10, 45, 25, 75)}>{many(4).map((i) => <rect key={i} x={8} y={58 + i * 9} width={34} height={3.2} fill={c.background} />)}</g>
      </svg>
      <Fit max={tall ? 124 : 146} what={p} align={tall ? 'center' : 'left'} box={tall ? {...box, y: box.y + box.h * 0.46, h: box.h * 0.54} : {...box, w: box.w - s * 1.14}}>
        <Over small={small} />
        <Text p={p} at={6} gap={4} />
      </Fit>
    </>
  );
};

const marquee: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const k = enter(frame, 0, 34, easeInOut);
  return (
    <Fit max={tall ? 112 : 138} what={p} gap="0.16em">
      <svg viewBox="0 0 200 100" style={{width: '2.1em', height: '1.05em', overflow: 'visible'}} stroke={c.primary} fill="none" strokeWidth={4}>{many(11).map((i) => { const a = Math.PI + ((i / 10 - 0.5) * k + 0.5) * Math.PI; return <path key={i} d={`M${100 + Math.cos(a) * 22} ${98 + Math.sin(a) * 22}L${100 + Math.cos(a) * (i % 2 ? 78 : 96)} ${98 + Math.sin(a) * (i % 2 ? 78 : 96)}`} opacity={k} />; })}<path d="M80 98a20 20 0 0 1 40 0Z" fill={c.primary} /></svg>
      <div style={{position: 'relative', padding: '0.36em 0.6em 0.4em', maxWidth: '100%', boxSizing: 'border-box', borderTop: `0.035em solid ${faint(c.primary, k * 100)}`, borderBottom: `0.035em solid ${faint(c.primary, k * 100)}`}}>
        <div style={{position: 'absolute', left: `${50 - k * 50}%`, right: `${50 - k * 50}%`, top: '0.07em', bottom: '0.07em', borderTop: `0.012em solid ${c.primary}`, borderBottom: `0.012em solid ${c.primary}`}} />
        <Text p={p} at={14} gap={4} style={{letterSpacing: isUrdu(p.text) ? undefined : '0.03em'}} />
      </div>
      <Over small={small} at={20} style={{letterSpacing: '0.24em', textTransform: 'uppercase', fontSize: '0.24em'}} />
    </Fit>
  );
};

/** Every letter on its own flap. */
const flaps: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  if (isUrdu(p.text)) return own({p, small}) as React.ReactElement;
  const hot = new Set((p.accent ?? '').toLowerCase().split(/\s+/).filter(Boolean));
  let k = 0;
  return (
    <Fit max={tall ? 104 : 148} what={p}>
      <Over small={small} />
      <div data-fit="" style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0.16em 0.5em', ...face(t, p.text, 'title'), lineHeight: 1, textTransform: 'uppercase'}}>
        {p.text.split(/\s+/).map((w, i) => (
          <span key={i} style={{display: 'inline-flex', gap: '0.045em'}}>{[...w].map((ch, j) => {
            const at = 2 + k++ * 1.4, turns = 5 + (k % 4), n = Math.floor((frame - at) / 2), open = n >= turns;
            const show = frame < at ? '' : open ? ch : 'ABCDEFGHIKLMNOPRSTUVXYZ0123456789'[Math.floor(random(`f${k}${n}`) * 33)];
            const q = ((frame - at) % 2) / 2;
            return <span key={j} style={{position: 'relative', width: '0.74em', height: '1.16em', display: 'grid', placeItems: 'center', borderRadius: '0.07em', background: `linear-gradient(${mixed(c.text, 17, c.background)} 0 49%, ${mixed(c.text, 9, c.background)} 51%)`, boxShadow: `0 0.05em 0.09em ${faint('#000000', 65)}`, color: open && hot.has(w.toLowerCase()) ? c.primary : c.text}}><span style={{fontSize: '0.86em', transform: open ? undefined : `scaleY(${0.35 + q * 0.65})`}}>{show}</span><i style={{position: 'absolute', left: 0, right: 0, top: '49%', height: '0.022em', background: c.background}} /></span>;
          })}</span>
        ))}
      </div>
    </Fit>
  );
};

const prompt: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const typed = 10 + p.text.length * 0.95;
  return (
    <Fit max={tall ? 96 : 124} what={p} align="left">
      <div style={{fontSize: '0.3em', color: c.muted, fontFamily: `'${t.fonts.mono}', monospace`, display: 'grid', gap: '0.3em'}}><In at={0} from="fade">{`$ open ${(small || 'topic').toLowerCase().replace(/\s+/g, '-')}`}</In><In at={5} from="fade" style={{color: c.info}}>[ok]</In></div>
      <div data-fit="" style={{...face(t, p.text, 'title'), lineHeight: isUrdu(p.text) ? 2 : 1.12}}><span style={{color: c.primary}}>{'> '}</span><Words text={p.text.replace(/\n/g, ' ')} at={10} accent={p.accent} /><i style={{display: 'inline-block', width: '0.5em', height: '0.82em', marginLeft: '0.14em', verticalAlign: '-0.08em', background: c.primary, opacity: frame < typed || Math.floor(frame / 14) % 2 ? 1 : 0}} /></div>
    </Fit>
  );
};

const skyline: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const deep = mixed(c.info, 74, '#000000');
  const cubes = [c.primary, c.info, c.alt, c.primary, c.info];
  return (
    <Fit max={tall ? 112 : 142} what={p} gap="0.36em">
      <svg viewBox="0 0 330 130" style={{width: '2.9em', height: '1.14em', overflow: 'visible'}}>{cubes.map((x, i) => {
        const high = (34 + [20, 48, 70, 38, 14][i]) * pop(frame, i * 3, 14) + Math.sin(frame / 14 + i) * 3, cx = 45 + i * 60, y = 122 - high;
        return <g key={i}><path d={`M${cx} ${y - 15}l29 15l-29 15l-29 -15Z`} fill={mixed(x, 62, '#FFFFFF')} /><path d={`M${cx - 29} ${y}l29 15v${high - 7}l-29 -15Z`} fill={x} /><path d={`M${cx + 29} ${y}l-29 15v${high - 7}l29 -15Z`} fill={mixed(x, 72, '#000000')} /></g>;
      })}</svg>
      <Text p={p} at={10} gap={4} accentColor={c.info} style={{textShadow: many(6).map((i) => `${(i + 1) * 0.008}em ${(i + 1) * 0.008}em 0 ${faint(deep, 38)}`).join(',')}} />
      <Over small={small} at={14} color={c.muted} />
    </Fit>
  );
};

/** Game letters: gold and heavily outlined, between two thin lines, as after a mission. */
const mission: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const line = (at: number) => <div style={{width: '5em', maxWidth: '100%', height: '0.035em', background: `linear-gradient(90deg, transparent, ${c.primary}, transparent)`, transform: `scaleX(${draw(frame, at, 20)})`}} />;
  return (
    <Fit max={tall ? 138 : 176} what={p} gap="0.16em">
      <Over small={small} color="#FFFFFF" style={{textShadow: '0 0.08em 0.1em #000'}} />{line(2)}
      <Text p={p} at={6} gap={4} color={c.primary} accentColor="#FFFFFF" style={{textTransform: 'uppercase', fontStyle: 'italic', WebkitTextStroke: `0.09em ${mixed(c.background, 60, '#000000')}`, paintOrder: 'stroke fill', filter: `drop-shadow(0.03em 0.06em 0.02em ${faint('#000000', 80)})`}} />
      {line(10)}
    </Fit>
  );
};

/** A glossy window with the name of the topic and four bars that fill. */
const panel: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const ink = inkOn(c.info, t);
  return (
    <Fit max={tall ? 100 : 120} what={p}>
      <In at={2} from="grow" seed="panel" style={{maxWidth: '100%'}}>
        <div style={{borderRadius: '0.28em', border: `0.045em solid ${mixed(c.info, 30, '#FFFFFF')}`, background: `linear-gradient(${faint('#FFFFFF', 34)}, transparent 40%), ${c.info}`, boxShadow: `0 0.14em 0.4em ${faint('#000000', 50)}`, overflow: 'hidden'}}>
          <div style={{display: 'flex', alignItems: 'center', gap: '0.12em', padding: '0.14em 0.3em', background: faint('#000000', 22)}}><svg viewBox="0 0 20 30" style={{width: '0.2em', height: '0.3em'}}><path d="M10 0 19 15 10 30 1 15Z" fill={c.primary} /><path d="M10 0 19 15H10Z" fill={mixed(c.primary, 55, '#FFFFFF')} /></svg><Over small={small} color={ink} at={6} style={{fontSize: '0.22em'}} /><span style={{flex: 1}} /></div>
          <div style={{padding: '0.3em 0.5em 0.2em'}}><Text p={p} at={8} color={ink} accentColor={mixed(c.alt, 78, '#FFFFFF')} /></div>
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.09em 0.24em', padding: '0.06em 0.5em 0.36em'}}>{many(4).map((i) => <div key={i} style={{height: '0.13em', borderRadius: 99, background: faint('#000000', 38), border: `0.014em solid ${faint('#FFFFFF', 60)}`}}><div style={{height: '100%', borderRadius: 99, width: `${[86, 64, 92, 48][i] * draw(frame, 12 + i * 4, 26)}%`, background: `linear-gradient(${faint('#FFFFFF', 60)}, transparent 60%), ${i === 3 ? c.alt : c.primary}`}} /></div>)}</div>
        </div>
      </In>
    </Fit>
  );
};

/** White words with a thick dark edge, readable over anything. */
const sticker: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const {tall} = useShape();
  const dark = isDark(c.text) ? c.text : mixed(c.background, 55, '#000000');
  return (
    <Fit max={tall ? 142 : 182} what={p} gap="0.1em">
      {small && <In at={2}><div style={{background: c.info, color: inkOn(c.info, t), borderRadius: '0.12em', padding: '0.05em 0.2em 0.07em'}}><Over small={small} color={inkOn(c.info, t)} at={2} style={{fontSize: '0.22em'}} /></div></In>}
      <Text p={p} at={6} gap={4} color="#FFFFFF" accentColor={mixed(c.alt, 88, '#FFFFFF')} style={{WebkitTextStroke: `0.16em ${dark}`, paintOrder: 'stroke fill', filter: `drop-shadow(0 0.05em 0 ${dark}) drop-shadow(0 0.09em 0.08em ${faint('#000000', 45)})`, lineHeight: isUrdu(p.text) ? 2 : 1.14}} />
    </Fit>
  );
};

/** A few words, small for the frame, and room around them. */
const quiet: T = ({p, small}) => {
  const t = useTheme();
  const {tall} = useShape();
  return (
    <Fit max={tall ? 84 : 98} what={p} gap="0.7em">
      <Over small={small} style={{fontSize: '0.3em', letterSpacing: '0.16em'}} />
      <Text p={p} at={10} gap={6} style={{fontWeight: isUrdu(p.text) ? 400 : 500, lineHeight: isUrdu(p.text) ? 2 : 1.16, letterSpacing: isUrdu(p.text) ? undefined : '-0.015em'}} accentColor={t.colors.primary} />
    </Fit>
  );
};

/** A cutting from a newspaper, with a highlighter over the word that matters. */
const headline: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const {tall} = useShape();
  return (
    <Fit max={tall ? 116 : 144} what={p}>
      <In at={3} from="up" seed="cutting" style={{maxWidth: '100%'}}>
        <div style={{position: 'relative', padding: '0.42em 0.6em 0.46em', transform: 'rotate(-1.2deg)', textAlign: 'start'}}>
          <div style={{position: 'absolute', inset: 0, filter: `drop-shadow(0.03em 0.09em 0.1em ${faint('#000000', 45)})`}}><div style={{position: 'absolute', inset: 0, background: sheet(t), clipPath: jagged('cutting', 0.8, 18)}} /></div>
          <div style={{position: 'relative', display: 'grid', gap: '0.14em'}}>
            <div style={{display: 'flex', alignItems: 'center', gap: '0.2em', borderBottom: `0.02em solid ${c.text}`, paddingBottom: '0.1em', minHeight: '0.1em'}}><Over small={small} at={8} color={c.text} style={{fontSize: '0.2em'}} /><span style={{flex: 1, height: '0.02em'}} /></div>
            <Text p={p} at={9} mark />
            <div className="ve-loose" style={{display: 'grid', gap: '0.05em', marginTop: '0.04em'}}>{[100, 72].map((w) => <i key={w} style={{height: '0.035em', width: `${w}%`, background: faint(c.text, 22)}} />)}</div>
          </div>
        </div>
      </In>
    </Fit>
  );
};

/** A card from a map app, with the start, the dotted way and the goal. */
const route: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const k = draw(frame, 10, 44);
  return (
    <Fit max={tall ? 100 : 120} what={p}>
      <In at={2} from="up" seed="route" style={{maxWidth: '100%'}}>
        <div style={{display: 'flex', gap: '0.34em', alignItems: 'stretch', textAlign: 'start', background: sheet(t), borderRadius: '0.34em', padding: '0.4em 0.55em 0.42em 0.42em', boxShadow: `0 0.02em 0.06em ${faint('#000000', 26)}, 0 0.16em 0.5em ${faint('#000000', 24)}`}}>
          <svg viewBox="0 0 24 100" preserveAspectRatio="xMidYMid meet" style={{width: '0.3em', flex: 'none', overflow: 'visible'}}><path d={`M12 12V${12 + 72 * k}`} stroke={c.primary} strokeWidth={6} strokeLinecap="round" /><circle cx={12} cy={10} r={9} fill="#FFFFFF" stroke={c.primary} strokeWidth={6} /><g transform={`translate(12 ${12 + 76 * k})`}><circle r={11} fill={c.primary} /><circle r={4} fill="#FFFFFF" /></g></svg>
          <div style={{display: 'grid', gap: '0.12em', alignContent: 'center', minWidth: 0}}><Over small={small} at={6} style={{fontSize: '0.24em'}} /><Text p={p} at={8} gap={4} /></div>
        </div>
      </In>
    </Fit>
  );
};

/** Printed twice, a little off. */
const misprint: T = ({p, small}) => {
  const t = useTheme(), c = inks(t);
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const off = 0.035 + 0.05 * (1 - enter(frame, 4, 14));
  return (
    <Fit max={tall ? 150 : 200} what={p}>
      <Over small={small} color={c.text} />
      <Text p={p} at={4} gap={3} accentColor={mixed(c.alt, 60, '#FFFFFF')} style={{lineHeight: isUrdu(p.text) ? 2 : 1, textShadow: `${off}em ${off * 0.8}em 0 ${c.primary}, ${-off}em ${-off * 0.5}em 0 ${c.alt}`}} />
    </Fit>
  );
};

/** One thin rule, a huge serif line and a page number. */
const editorial: T = ({p, small}) => {
  const t = useTheme(), c = t.colors;
  const frame = useCurrentFrame();
  const {tall} = useShape();
  const box = useBox();
  const side = isUrdu(p.text) ? 'right' : 'left';
  return (
    <>
      <div style={{position: 'absolute', left: box.x, top: box.y, width: box.w * draw(frame, 0, 26), height: 4, background: c.text}} />
      <div style={{position: 'absolute', left: box.x, top: box.y + 22, width: box.w, display: 'flex', justifyContent: 'space-between', fontSize: 34}}><Small at={8} size="1em" color={c.text}>{small || ' '}</Small></div>
      <Fit max={tall ? 168 : 232} what={p} align="left" box={{...box, y: box.y + 90, h: box.h - 100}}>
        <Text p={p} at={8} gap={5} style={{textAlign: side, alignSelf: side === 'right' ? 'flex-end' : undefined, lineHeight: isUrdu(p.text) ? 2 : 0.98, letterSpacing: isUrdu(p.text) ? undefined : '-0.035em'}} />
      </Fit>
      <div style={{position: 'absolute', left: box.x, top: box.y + box.h, width: box.w * 0.16 * draw(frame, 18, 20), height: 12, background: c.primary}} />
    </>
  );
};

const all: Record<StyleParts['title'], T> = {mission, panel, sticker, quiet, headline, route, misprint, editorial, own, torn, card, speech, planet, written, glow, window: windowPane, poster, sign, burst, dialog, plate, player, stack, toy, spot, compose, marquee, flaps, prompt, skyline};
export const StyledTitle: React.FC<{p: TitleProps}> = ({p}) => {
  const Drawn = all[useParts().title] ?? own;
  const small = [p.number !== undefined ? String(p.number).padStart(2, '0') : '', p.kicker ?? ''].filter(Boolean).join('  ');
  return <Drawn p={p} small={small} />;
};
