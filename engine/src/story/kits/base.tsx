// What the graphics kits share. A kit is how ONE style shows things: its own number, list, comparison and so on, not a
// generic card in other colours. What each kit has, and what it never does, is in shared/kits.json and docs/styles/.
import React, {useLayoutEffect, useRef} from 'react';
import {random, useCurrentFrame} from 'remotion';
import * as THREE from 'three';
import {easeInOut, enter} from '../../lib/anim';
import {useTheme} from '../../lib/context';
import type {Box} from '../box';
import {Fit, Words, face, useBox, useShape, type Kind} from '../kit';
import type {SceneItem} from '../types';
import {inks} from '../style/material';
import {isUrdu} from '../words';

export type At = {at?: number};
export type S<P = any> = React.FC<{p: P; dur: number}>;
export type Kit = {
  scenes: Record<string, S>;
  /** Its scenes paint the whole frame, so nothing else has to be drawn behind them. */
  full?: boolean;
  /** Its own preview: scenes only this style has, about something that suits it. `still` is the frame on its card. */
  sample: {scenes: SceneItem[]; still: number};
};

export const many = (n: number) => Array.from({length: Math.max(0, Math.round(n))}, (_, i) => i);
export const R = (k: string | number) => random(`kit${k}`);
export const ease = (f: number, at: number, long: number) => enter(f, at, long, easeInOut);
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const inner = (b: Box, x: number, y = x): Box => ({x: b.x + x, y: b.y + y, w: b.w - 2 * x, h: b.h - 2 * y});
export const part = (b: Box, x: number, y: number, w: number, h: number): Box => ({x: b.x + b.w * x, y: b.y + b.h * y, w: b.w * w, h: b.h * h});
/** One unit is a thousandth of the short side, so a kit draws the same in both shapes. */
export const useFrame = () => { const {t, ...rest} = useReadable(); return {...rest, t, c: inks(t)}; };
/** The same, with every colour dark or light enough to be read as a letter on the background. */
export const useReadable = () => { const f = useCurrentFrame(), {W, H, tall} = useShape(), box = useBox(), t = useTheme(); return {f, W, H, tall, box, t, c: t.colors, u: Math.min(W, H) / 1000}; };

export const Layer: React.FC<{style?: React.CSSProperties; children?: React.ReactNode}> = ({style, children}) => <div style={{position: 'absolute', inset: 0, ...style}}>{children}</div>;
export const Svg: React.FC<{style?: React.CSSProperties; children?: React.ReactNode}> = ({style, children}) => { const {W, H} = useShape(); return <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0, overflow: 'visible', ...style}}>{children}</svg>; };

/** One line of type as large as its box allows. */
export const Big: React.FC<{text: string; box: Box; color?: string; kind?: Kind; align?: 'left' | 'center'; max?: number; upper?: boolean; style?: React.CSSProperties; children?: React.ReactNode}> = ({text, box, color, kind = 'title', align, max, upper, style, children}) => {
  const t = useTheme(), urdu = isUrdu(text);
  return <Fit max={Math.min(max ?? 1e4, box.h * (urdu ? 0.5 : 1.04))} what={text} box={box} align={align}><div data-fit="" data-loose="" style={{...face(t, text, kind), lineHeight: urdu ? 1.9 : 0.94, whiteSpace: 'nowrap', textTransform: upper && !urdu ? 'uppercase' : undefined, color: color ?? t.colors.text, alignSelf: align === 'left' ? 'flex-start' : undefined, ...style}}>{children ?? text}</div></Fit>;
};
/** Words that wrap and always fit their box. */
export const Txt: React.FC<{text: string; box: Box; max: number; kind?: Kind; weight?: number; color?: string; accent?: string | string[]; accentColor?: string; align?: 'left' | 'center'; at?: number; gap?: number; still?: boolean; mark?: boolean; style?: React.CSSProperties}> = ({text, box, max, kind = 'body', weight, color, accent, accentColor, align, at = 0, gap = 1.5, still, mark, style}) => {
  const t = useTheme();
  return <Fit max={max} what={[text, accent]} box={box} align={align}><div data-fit="" style={{...face(t, text, kind, weight), color: color ?? t.colors.text, maxWidth: '100%', ...style}}>{still ? text : <Words text={text} accent={accent} at={at} gap={gap} color={color} accentColor={accentColor} mark={mark} />}</div></Fit>;
};

/** A path that draws itself. */
export const Stroke: React.FC<{d: string; p: number; color: string; w: number; dash?: string; style?: React.CSSProperties; fill?: string}> = ({d, p, color, w, style, fill = 'none'}) => <path d={d} fill={fill} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - p} opacity={p > 0 ? 1 : 0} style={style} />;

/** Lines of about the same length. */
export const rowsOf = (text: string, n: number): string[] => {
  const words = text.split(/\s+/).filter(Boolean), want = text.length / Math.max(1, n);
  return words.reduce<string[]>((a, w, i) => { if (i && (a[a.length - 1] + w).length <= want + 1) a[a.length - 1] += ` ${w}`; else if (a.length >= n && i) a[a.length - 1] += ` ${w}`; else a.push(w); return a; }, []);
};

// ---------- 3D, drawn from the time alone so the preview and the video are the same
export type View3 = {scene: THREE.Scene; camera: THREE.PerspectiveCamera; tick: (now: any) => void};
/** `what` names everything the world is built from: it is only built again when that changes. */
export const Three: React.FC<{what: string; build: (wide: number) => View3; now: any; coarse?: number; exposure?: number; style?: React.CSSProperties}> = ({what, build, now, coarse = 1, exposure = 1.1, style}) => {
  const {W, H} = useShape();
  const canvas = useRef<HTMLCanvasElement>(null);
  const made = useRef<{key: string; gl: THREE.WebGLRenderer; v: View3} | null>(null);
  const key = `${what} ${W} ${H}`;
  useLayoutEffect(() => {
    if (made.current?.key !== key) {
      const gl = made.current?.gl ?? new THREE.WebGLRenderer({canvas: canvas.current!, antialias: coarse <= 1, preserveDrawingBuffer: true});
      gl.setPixelRatio(1); gl.setSize(Math.round(W / coarse), Math.round(H / coarse), false); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = exposure;
      made.current = {key, gl, v: build(W / H)};
    }
    const {gl, v} = made.current!;
    v.tick(now);
    gl.render(v.scene, v.camera);
  });
  useLayoutEffect(() => () => { made.current?.gl.dispose(); made.current = null; }, []);
  return <canvas ref={canvas} style={{position: 'absolute', inset: 0, width: '100%', height: '100%', ...style}} />;
};
