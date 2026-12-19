// Who stands beside the graphics in some styles: a round cartoon person, a stick person and a small pixel robot. Drawn here, not taken
// from anywhere, and nobody in particular.
import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {easeInOut, enter, pop} from '../../lib/anim';
import {useTheme} from '../../lib/context';
import {BoxProvider, useBox, useShape, type Box} from '../box';
import {faint, mixed, useParts} from './material';

export type Pose = 'talk' | 'point' | 'cheer' | 'think';

const Person: React.FC<{pose: Pose; flip?: boolean}> = ({pose, flip}) => {
  const t = useTheme();
  const frame = useCurrentFrame();
  const c = t.colors, line = c.text, skin = mixed('#FFF3E2', 92, c.primary);
  const sway = Math.sin(frame / 16), blink = frame % 96 < 4 ? 0.1 : 1;
  const mouth = pose === 'talk' ? 4 + Math.abs(Math.sin(frame * 0.62) * Math.sin(frame * 0.21 + 1)) * 15 : pose === 'cheer' ? 15 : 0;
  const up = enter(frame, 5, 14, easeInOut);
  const pen = {stroke: line, strokeWidth: 8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const};
  const arm = (side: 1 | -1) => {
    const x = 150 + side * 62, rest: [number, number] = [x + side * 30, 372];
    const to: [number, number] = pose === 'cheer' ? [x + side * 62, 190 + sway * 12] : pose === 'point' && side === -1 ? [x - 92, 232 + sway * 5] : pose === 'think' && side === 1 ? [184, 232] : pose === 'talk' && side === -1 ? [x - 58, 296 + sway * 16] : rest;
    const h = [rest[0] + (to[0] - rest[0]) * up, rest[1] + (to[1] - rest[1]) * up];
    const path = `M${x} 290Q${x + side * 44} ${(290 + h[1]) / 2 + 26} ${h[0]} ${h[1]}`;
    return <g key={side}><path d={path} fill="none" {...pen} strokeWidth={42} /><path d={path} fill="none" {...pen} stroke={c.primary} strokeWidth={27} /><circle cx={h[0]} cy={h[1]} r={18} fill={skin} {...pen} /></g>;
  };
  return (
    <svg viewBox="0 0 300 470" style={{width: '100%', height: '100%', overflow: 'visible', transform: flip ? 'scaleX(-1)' : undefined}}>
      <ellipse cx={150} cy={462} rx={104} ry={12} fill={faint(line, 18)} />
      <path d="M120 400v52M180 400v52" {...pen} strokeWidth={34} /><path d="M120 400v48M180 400v48" {...pen} stroke={c.info} strokeWidth={19} /><path d="M98 456h34M168 456h34" {...pen} strokeWidth={18} />
      <g transform={`translate(0 ${sway * 2})`}>
        {arm(1)}
        <path d="M86 420c-8-90 6-164 64-164s72 74 64 164Z" fill={c.primary} {...pen} />
        {arm(-1)}
        <g transform={`rotate(${sway * 2.2 + (pose === 'think' ? 6 : 0)} 150 240)`}>
          <ellipse cx={150} cy={144} rx={94} ry={98} fill={skin} {...pen} />
          <path d="M56 138C44 60 98 26 152 28c62 2 104 46 92 112-14-30-34-44-62-50-40 16-92 12-126 48Z" fill={mixed(c.text, 84, c.info)} {...pen} />
          <g transform={`translate(0 ${150 * (1 - blink)}) scale(1 ${blink})`}><ellipse cx={116} cy={150} rx={9} ry={13} fill={line} /><ellipse cx={182} cy={150} rx={9} ry={13} fill={line} /><circle cx={119} cy={145} r={3.4} fill="#FFF" /><circle cx={185} cy={145} r={3.4} fill="#FFF" /></g>
          <path d={pose === 'think' ? 'M102 124l26-6M170 112l28 2' : pose === 'cheer' ? 'M102 118q14-10 28 0M168 118q14-10 28 0' : 'M102 124q14-7 27-1M169 123q14-6 27 1'} fill="none" {...pen} strokeWidth={6} />
          <circle cx={92} cy={178} r={13} fill={faint(c.primary, 32)} /><circle cx={206} cy={178} r={13} fill={faint(c.primary, 32)} />
          {mouth > 2 ? <ellipse cx={149} cy={194} rx={pose === 'cheer' ? 24 : 16} ry={mouth} fill={mixed(c.primary, 60, '#000000')} {...pen} strokeWidth={6} /> : <path d={pose === 'think' ? 'M136 198q14-6 28 0' : 'M130 190q20 18 40 0'} fill="none" {...pen} strokeWidth={6} />}
        </g>
      </g>
    </svg>
  );
};

const ROBOT = ['....11....', '....22....', '.11111111.', '1333333331', '1344334431', '1344334431', '1333333331', '.11111111.', '..222222..', '1122222211', '1.211112.1', '1.222222.1', '..222222..', '..11..11..', '..11..11..', '.111..111.'];
const Robot: React.FC<{pose: Pose}> = ({pose}) => {
  const c = useTheme().colors;
  const frame = useCurrentFrame();
  const hop = pose === 'cheer' ? (Math.floor(frame / 8) % 2) : Math.floor(frame / 15) % 2 ? 0.35 : 0;
  const shut = frame % 80 < 5;
  return (
    <svg viewBox="0 -1 10 18" shapeRendering="crispEdges" style={{width: '100%', height: '100%', overflow: 'visible'}}>
      <g transform={`translate(0 ${-hop})`}>{ROBOT.flatMap((row, y) => [...row].map((v, x) => (v === '.' ? null : <rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={v === '1' ? c.text : v === '2' ? c.info : v === '3' ? mixed(c.background, 80, '#000000') : shut ? mixed(c.background, 80, '#000000') : c.primary} />)))}</g>
    </svg>
  );
};

/** A white stick person with a round head and a striped shirt. */
const Stick: React.FC<{pose: Pose}> = ({pose}) => {
  const c = useTheme().colors;
  const frame = useCurrentFrame();
  const sway = Math.sin(frame / 14), up = enter(frame, 4, 12, easeInOut), line = '#16161A';
  const shut = frame % 88 < 4, open = pose === 'talk' ? 4 + Math.abs(Math.sin(frame * 0.6) * Math.sin(frame * 0.23 + 1)) * 18 : pose === 'cheer' ? 18 : 0;
  const limb = {stroke: line, strokeWidth: 13, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, fill: 'none'};
  const arm = (side: 1 | -1) => {
    const to: [number, number, number, number] = pose === 'cheer' ? [side * 74, -10, side * 92, -96 + sway * 12] : pose === 'point' && side < 0 ? [-60, 4, -124, -34 + sway * 5] : pose === 'think' && side > 0 ? [62, 46, 34, -20] : pose === 'talk' ? [side * 58, 34, side * (84 + sway * 8), -6 + side * sway * 14] : [side * 44, 48, side * 40, 96];
    const rest = [side * 40, 52, side * 42, 100], q = to.map((v, i) => rest[i] + (v - rest[i]) * up);
    return <path key={side} d={`M${150 + side * 30} 282L${150 + q[0]} ${272 + q[1]}L${150 + q[2]} ${272 + q[3]}`} {...limb} />;
  };
  return (
    <svg viewBox="0 0 300 470" style={{width: '100%', height: '100%', overflow: 'visible'}}>
      <ellipse cx={150} cy={461} rx={84} ry={10} fill={faint('#000000', 20)} />
      <path d={`M132 372L${122 - sway * 2} 456h-18M168 372L${178 + sway * 2} 456h18`} {...limb} />
      <g transform={`translate(0 ${sway * 2}) rotate(${sway * 1.6} 150 380)`}>
        <clipPath id="ve-shirt"><path d="M112 264q38-18 76 0l8 112q-46 14-92 0Z" /></clipPath><path d="M112 264q38-18 76 0l8 112q-46 14-92 0Z" fill="#FFFFFF" /><g clipPath="url(#ve-shirt)">{[0, 1, 2].map((i) => <rect key={i} x={90} y={272 + i * 38} width={120} height={19} fill={c.primary} />)}</g><path d="M112 264q38-18 76 0l8 112q-46 14-92 0Z" fill="none" stroke={line} strokeWidth={9} />
        {arm(1)}{arm(-1)}
        <g transform={`rotate(${sway * 2.4 + (pose === 'think' ? 7 : 0)} 150 246)`}>
          <path d="M150 44c62 0 94 44 94 102s-38 104-94 104-94-46-94-104S88 44 150 44Z" fill="#FFFFFF" stroke={line} strokeWidth={10} />
          {[-1, 1].map((i) => <g key={i}><ellipse cx={150 + i * 36} cy={138} rx={24} ry={shut ? 3 : 30} fill="#FFFFFF" stroke={line} strokeWidth={7} />{!shut && <circle cx={150 + i * 36 + (pose === 'point' ? -9 : pose === 'think' ? 7 : 0)} cy={138 + (pose === 'think' ? -10 : 4)} r={10} fill={line} />}</g>)}
          <path d={pose === 'think' ? 'M92 92l40 6M170 86l38-6' : pose === 'cheer' ? 'M92 92q20-14 40-2M168 90q20-12 40 2' : 'M94 98q18-10 36-3M170 95q18-8 36 3'} stroke={line} strokeWidth={8} strokeLinecap="round" fill="none" />
          {open > 2 ? <ellipse cx={150} cy={204} rx={pose === 'cheer' ? 32 : 22} ry={open} fill="#5A1A1A" stroke={line} strokeWidth={7} /> : <path d={pose === 'think' ? 'M130 208q20-8 38 2' : 'M122 198q28 22 56 0'} stroke={line} strokeWidth={8} strokeLinecap="round" fill="none" />}
        </g>
      </g>
    </svg>
  );
};

/** Which scenes they join, and what they do there. Charts and drawings keep the whole frame. */
const JOINS: Record<string, Pose> = {title: 'talk', list: 'point', statement: 'talk', quote: 'think', number: 'cheer'};

/** Gives the graphic the frame that is left when somebody stands beside it (16:9) or under it (9:16). */
export const WithCast: React.FC<{type: string; children: React.ReactNode}> = ({type, children}) => {
  const {cast} = useParts();
  const box = useBox();
  const {tall, W} = useShape();
  const frame = useCurrentFrame();
  const {height: H} = useVideoConfig();
  const pose = JOINS[type];
  if ((cast !== 'person' && cast !== 'robot' && cast !== 'stick') || !pose) return <>{children}</>;
  const share = cast === 'robot' ? 0.75 : 1;
  const h = tall ? Math.min(H * 0.25, box.h * 0.4) * share : box.h * 0.72 * share;
  const w = h * (300 / 470);
  const own: Box = tall ? {...box, h: box.h - h - H * 0.012} : type === 'list' ? box : {...box, w: box.w - w - W * 0.05};
  const at = tall ? {left: box.x + (box.w - w) / 2, top: box.y + box.h - h} : {left: type === 'list' ? W * 0.74 : box.x + box.w - w, top: box.y + box.h - h};
  return (
    <>
      <div style={{position: 'absolute', ...at, width: w, height: h, transformOrigin: '50% 100%', transform: cast === 'robot' ? `translateY(${frame < 8 ? (4 - Math.floor(frame / 2)) * 30 : 0}px)` : `scale(${pop(frame, 0, 13)})`}}>{cast === 'person' ? <Person pose={pose} /> : cast === 'stick' ? <Stick pose={pose} /> : <Robot pose={pose} />}</div>
      <BoxProvider value={own}>{children}</BoxProvider>
    </>
  );
};
