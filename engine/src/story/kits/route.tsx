// Map route. Everything happens on a map: a title is a place you search for, steps are stops, amounts are distances, a
// comparison is two ways to the same pin. The city is a white 3D model, and labels sit exactly on its streets.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {countUp, easeOut, enter, fmt} from '../../lib/anim';
import {face, useTimes, type Box} from '../kit';
import {Media} from '../Pictures';
import type {Slot} from '../slots';
import {LAND} from '../style/land';
import {faint, mixed, sheet} from '../style/material';
import {noStop, num, places, withUnit} from '../values';
import {Big, Layer, R, Stroke, Svg, Three, Txt, clamp, ease, many, mix, part, useFrame, type At, type Kit, type S} from './base';

type Pt = [number, number];
/** Nodes are street corners, counted in blocks from the middle of the city. */
type Way = {nodes: Pt[]; color: string; p: number; w?: number; low?: boolean};
/** The middle of the picture, how many metres fit in the height of `b`, and how far the camera leans. */
type View = {x: number; z: number; tall: number; b: Box; lean?: number; turn?: number};
const CELL = 8, FOV = 24, street = (n: number) => n * CELL + 4;
const meters = (nodes: Pt[]) => nodes.map(([i, j]): Pt => [street(i), street(j)]);
const along = (nodes: Pt[], p: number): Pt => {
  const q = meters(nodes), long = q.slice(1).map((b, i) => Math.hypot(b[0] - q[i][0], b[1] - q[i][1]));
  let left = clamp(p) * long.reduce((a, x) => a + x, 0);
  for (let i = 0; i < long.length; i++) { if (left <= long[i] || i === long.length - 1) { const k = long[i] ? left / long[i] : 0; return [mix(q[i][0], q[i + 1][0], k), mix(q[i][1], q[i + 1][1], k)]; } left -= long[i]; }
  return q[0];
};
/** Corner by corner from one place to another, so it stays on the streets. */
const corners = (a: Pt, b: Pt): Pt[] => [a, [b[0], a[1]], b];

const aim = (camera: THREE.PerspectiveCamera, v: View, W: number, H: number) => {
  const away = ((v.tall * H) / v.b.h) / 2 / Math.tan((FOV * Math.PI) / 360), lean = ((v.lean ?? 24) * Math.PI) / 180, turn = ((v.turn ?? 0) * Math.PI) / 180;
  camera.fov = FOV; camera.aspect = W / H; camera.near = 1; camera.far = away * 3 + 60;
  camera.position.set(v.x + Math.sin(turn) * Math.sin(lean) * away, Math.cos(lean) * away, v.z + Math.cos(turn) * Math.sin(lean) * away);
  camera.up.set(-Math.sin(turn), 0, -Math.cos(turn)); camera.lookAt(v.x, 0, v.z);
  camera.setViewOffset(W, H, W / 2 - (v.b.x + v.b.w / 2), H / 2 - (v.b.y + v.b.h / 2), W, H); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
};

const City: React.FC<{ways?: Way[]; view: View; children?: (at: (x: number, z: number, y?: number) => Pt) => React.ReactNode}> = ({ways = [], view, children}) => {
  const {W, H, c} = useFrame();
  const eye = useMemo(() => new THREE.PerspectiveCamera(), []);
  aim(eye, view, W, H);
  const at = (x: number, z: number, y = 0.6): Pt => { const v = new THREE.Vector3(x, y, z).project(eye); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; };
  const what = `route ${c.background} ${ways.map((w) => `${w.color}${w.w ?? ''}${w.low ?? ''}${w.nodes.join(';')}`).join('|')}`;
  const build = () => {
    const tone = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k), bg = /^#/.test(c.background) ? c.background : '#EDEFF2';
    const scene = new THREE.Scene(), ground = tone('#D3DAE4', bg, 0.3), camera = new THREE.PerspectiveCamera(); scene.background = ground;
    const matte = (color: THREE.ColorRepresentation) => new THREE.MeshStandardMaterial({color, roughness: 0.9});
    scene.add(new THREE.HemisphereLight('#FFFFFF', '#C5CFDD', 2.1));
    const sun = new THREE.DirectionalLight('#FFF8EE', 2); sun.position.set(34, 60, 26); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, {left: -120, right: 120, top: 120, bottom: -120, far: 220}); sun.shadow.bias = -0.0004; scene.add(sun);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), matte(ground)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const unit = new THREE.BoxGeometry(1, 1, 1), m = new THREE.Matrix4(), put = (list: number[][], color: THREE.ColorRepresentation, cast = true) => { const mesh = new THREE.InstancedMesh(unit, matte(color), list.length); list.forEach(([x, y, z, w, h, d], i) => mesh.setMatrixAt(i, m.makeScale(w, h, d).setPosition(x, y, z))); mesh.castShadow = cast; mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); };
    const yards: number[][] = [], parks: number[][] = [], houses: number[][] = [], taller: number[][] = [], trees: number[][] = [], water: number[][] = [];
    for (let i = -24; i <= 24; i++) for (let j = -26; j <= 24; j++) {
      const k = `${i}:${j}`, x = i * CELL, z = j * CELL;
      if (((i % 11) + 11) % 11 === 7) { water.push([x, 0.02, z, 8.2, 0.1, 5.7]); continue; }
      if (R(`p${k}`) > 0.86) { parks.push([x, 0.1, z, 5.9, 0.2, 5.9]); many(6).forEach((t) => trees.push([x + (R(`a${k}${t}`) - 0.5) * 4.4, 0, z + (R(`b${k}${t}`) - 0.5) * 4.4, 0.55 + R(`s${k}${t}`) * 0.5])); continue; }
      yards.push([x, 0.1, z, 5.9, 0.2, 5.9]);
      if (R(`big${k}`) > 0.82) taller.push([x, 1.6, z, 4.6, 2.8 + R(`t${k}`) * 1.4, 4.6]);
      else many(4).forEach((t) => { const h = 0.6 + R(`h${k}${t}`) ** 2 * 2; houses.push([x + (t % 2 ? 1.35 : -1.35), 0.2 + h / 2, z + (t < 2 ? 1.35 : -1.35), 2.2 + R(`w${k}${t}`) * 0.4, h, 2.2 + R(`d${k}${t}`) * 0.4]); });
    }
    put(yards, tone('#F1F3F7', bg, 0.2), false); put(parks, tone('#CBE7BF', bg, 0.08), false); put(water, '#A9D3EE', false); put(houses, '#FFFFFF'); put(taller, '#FAFBFD');
    const crowns = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), matte('#7CBF6B'), trees.length); trees.forEach(([x, , z, s], i) => crowns.setMatrixAt(i, m.makeScale(s, s, s).setPosition(x, 0.2 + s * 0.8, z))); crowns.castShadow = true; crowns.frustumCulled = false; scene.add(crowns);
    // A way: a white edge with the colour on it, leg by leg, round at every corner.
    const drawn = ways.map((w, n) => {
      const q = meters(w.nodes), wide = w.w ?? 1.5, y = 0.5 + (w.low ? 0 : 0.14) + n * 0.02, legs = q.slice(1).map((b, i) => ({a: q[i], b, long: Math.hypot(b[0] - q[i][0], b[1] - q[i][1])}));
      const paint = ['#FFFFFF', w.color].map((color) => new THREE.MeshBasicMaterial({color, toneMapped: false, depthTest: false}));
      const meshes = legs.map((l) => ({...l, parts: paint.map((mat, k) => { const g = new THREE.Group(), s = new THREE.Mesh(unit, mat), r = wide / 2 + (k ? 0 : 0.34), caps = [0, 1].map(() => { const d = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.1, 28), mat); g.add(d); return d; }); s.position.y = 0; g.add(s); g.position.y = y + k * 0.07; g.traverse((x) => (x.renderOrder = 10 + n * 2 + k)); scene.add(g); return {g, s, caps, r}; })}));
      return {meshes, total: legs.reduce((a, l) => a + l.long, 0)};
    });
    return {scene, camera, tick: ({ps, view: v, W: w, H: h}: {ps: number[]; view: View; W: number; H: number}) => {
      aim(camera, v, w, h);
      drawn.forEach(({meshes, total}, n) => { let left = clamp(ps[n]) * total; meshes.forEach(({a, b, long, parts}) => { const go = clamp(left / (long || 1)); left -= long; const ex = mix(a[0], b[0], go), ez = mix(a[1], b[1], go), flat = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]); parts.forEach(({g, s, caps, r}) => { g.visible = go > 0.001; s.position.set((a[0] + ex) / 2, 0, (a[1] + ez) / 2); s.scale.set(flat ? Math.max(0.01, Math.abs(ex - a[0])) : r * 2, 0.1, flat ? r * 2 : Math.max(0.01, Math.abs(ez - a[1]))); caps[0].position.set(a[0], 0, a[1]); caps[1].position.set(ex, 0, ez); }); }); });
    }};
  };
  return <><Three what={what} build={build} now={{ps: ways.map((w) => w.p), view, W, H}} exposure={1.5} />{children?.(at)}</>;
};

// ---------- what lies on the map
const Paper: React.FC<{b: Box; at?: number; round?: number; fill?: string; children?: React.ReactNode}> = ({b, at = 0, round = 30, fill, children}) => {
  const {f, u, t} = useFrame(), p = enter(f, at, 11, easeOut);
  return <Layer style={{opacity: clamp(p * 2), transform: `translateY(${(1 - p) * 34 * u}px)`}}><div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, borderRadius: round * u, background: fill ?? sheet(t), boxShadow: `0 ${3 * u}px ${8 * u}px rgba(30,45,70,0.16), 0 ${16 * u}px ${44 * u}px rgba(30,45,70,0.24)`}} />{children}</Layer>;
};
const Pin: React.FC<{at: Pt; from?: number; size?: number; color?: string; text?: string}> = ({at: [x, y], from = 0, size = 92, color, text}) => {
  const {f, u, c, t} = useFrame(), p = enter(f, from, 10, easeOut), s = size * u, shown = clamp(p * 3), k = s / 100;
  return (
    <g opacity={shown}>
      <ellipse cx={x} cy={y} rx={s * 0.2 * p} ry={s * 0.09 * p} fill="rgba(20,30,50,0.35)" />
      <g transform={`translate(${x} ${y - (1 - p) * 130 * u}) scale(${k})`}>
        <path d="M0 0C-8 -26 -38 -42 -38 -72A38 38 0 1 1 38 -72C38 -42 8 -26 0 0Z" fill={color ?? c.primary} stroke="#FFFFFF" strokeWidth={5} /><circle cx={0} cy={-72} r={text ? 25 : 14} fill="#FFFFFF" />
        {text && <text x={0} y={-72} textAnchor="middle" dominantBaseline="central" style={{...face(t, text, 'display'), fontSize: text.length > 2 ? 22 : 32}} fill={color ?? c.primary}>{text}</text>}
      </g>
    </g>
  );
};
/** You are here. */
const Puck: React.FC<{at: Pt; color?: string}> = ({at: [x, y], color}) => { const {f, u, c} = useFrame(), k = (f % 42) / 42, col = color ?? c.primary; return <g><circle cx={x} cy={y} r={(22 + k * 44) * u} fill={col} opacity={0.28 * (1 - k)} /><circle cx={x} cy={y} r={21 * u} fill="#FFFFFF" /><circle cx={x} cy={y} r={15 * u} fill={col} /></g>; };
/** The bubble that says how long a way is. */
const Bubble: React.FC<{at: Pt; text: string; from?: number; color?: string; on?: boolean; max?: number; side?: 'up' | 'right'}> = ({at: [x, y], text, from = 0, color, on = true, max = 60, side = 'up'}) => {
  const {f, u, c, t, box} = useFrame(), p = enter(f, from, 9, easeOut), size = max * u, w = [...text].reduce((a, x) => a + (/[%MWm]/.test(x) ? 0.92 : /[.,: ]/.test(x) ? 0.32 : 0.6), 0) * size + 56 * u, h = size * 1.5, col = color ?? c.primary, left = side === 'up' ? clamp(x - w / 2, box.x, box.x + box.w - w) : x, top = side === 'up' ? y - h - 24 * u : y - h / 2;
  return (
    <div style={{position: 'absolute', left, top, width: w, height: h, opacity: clamp(p * 2), transform: `scale(${mix(0.6, 1, p)})`, transformOrigin: side === 'up' ? `${x - left}px 100%` : '0 50%', filter: `drop-shadow(0 ${6 * u}px ${12 * u}px rgba(30,45,70,0.3))`}}>
      <div style={{position: 'absolute', left: side === 'up' ? x - left - 12 * u : -9 * u, top: side === 'up' ? h - 13 * u : h / 2 - 12 * u, width: 24 * u, height: 24 * u, background: on ? col : sheet(t), transform: 'rotate(45deg)'}} />
      <div style={{position: 'absolute', inset: 0, borderRadius: h / 2.6, background: on ? col : sheet(t), display: 'grid', placeItems: 'center', ...face(t, text, 'display'), fontSize: size, lineHeight: 1, whiteSpace: 'nowrap', color: on ? '#FFFFFF' : c.text}}>{text}</div>
    </div>
  );
};
const Glass: React.FC<{b: Box}> = ({b}) => { const {c, u} = useFrame(), s = Math.min(b.h * 0.2, b.w * 0.26); return <Svg><g fill="none" stroke={c.muted} strokeWidth={Math.min(9 * u, s * 0.3)} strokeLinecap="round"><circle cx={b.x + b.w / 2 - s * 0.2} cy={b.y + b.h / 2 - s * 0.2} r={s * 0.75} /><path d={`M${b.x + b.w / 2 + s * 0.38} ${b.y + b.h / 2 + s * 0.38}l${s * 0.6} ${s * 0.6}`} /></g></Svg>; };
/** A title on a map is what was searched for. */
const Search: React.FC<{text?: string; b: Box; at?: number}> = ({text, b, at = 0}) => {
  const {c, u} = useFrame();
  if (!text) return null;
  const icon = Math.min(b.h, b.w * 0.14);
  return <Paper b={b} at={at} round={Math.min(b.h / u / 2, 46)}><Glass b={{...b, w: icon}} /><Txt text={noStop(text)} box={{x: b.x + icon, y: b.y + b.h * 0.1, w: b.w - icon * 1.35, h: b.h * 0.8}} max={b.h * 0.56} kind="title" align="left" at={at + 4} color={c.text} /></Paper>;
};
const top = (box: Box, text?: string, share = 0.15) => (text ? {head: part(box, 0.06, 0, 0.88, share), rest: part(box, 0, share + 0.04, 1, 0.96 - share)} : {head: box, rest: box});
const Src: React.FC<{text?: string; b: Box}> = ({text, b}) => { const {c, u} = useFrame(); return text ? <Txt text={text} box={b} max={30 * u} color={c.muted} still /> : null; };
const val = (v: unknown, unit?: string) => withUnit(fmt(num(v), places(v as number)), unit);

// ---------- the scenes
const Title: S<{text: string; accent?: string; kicker?: string; number?: number}> = ({p, dur}) => {
  const {box, tall, c, f} = useFrame(), go = ease(f, 6, Math.min(44, dur * 0.55)), nodes: Pt[] = [[-5, 3], [-2, 3], [-2, 1], [0, 1], [0, 0]], bar = part(box, 0, tall ? 0.08 : 0.04, 1, tall ? 0.34 : 0.42), map = part(box, 0, tall ? 0.46 : 0.5, 1, tall ? 0.5 : 0.48), small = [p.number !== undefined ? `${p.number}.` : '', p.kicker ?? ''].join(' ').trim();
  return (
    <City ways={[{nodes, color: c.primary, p: go}]} view={{x: 4 - f * 0.02, z: 10, tall: 30, b: map, lean: 34, turn: -14 + f * 0.03}}>
      {(at) => { const end = at(...along(nodes, 1)); return <><Svg><Puck at={at(...along(nodes, go))} /><Pin at={end} from={4} size={150} color={c.alt} /></Svg><Paper b={bar} round={46}><Glass b={{...bar, w: Math.min(bar.h * 0.7, bar.w * 0.15)}} />{small && <Txt text={small} box={part(bar, 0.15, 0.1, 0.78, 0.18)} max={bar.h * 0.15} color={c.muted} align="left" weight={600} still />}<Txt text={noStop(p.text)} accent={p.accent} accentColor={c.primary} mark={false} box={part(bar, 0.15, small ? 0.28 : 0.1, 0.8, small ? 0.64 : 0.8)} max={bar.h * 0.5} kind="title" align="left" at={5} /></Paper></>; }}
    </City>
  );
};

/** From here to there. The one this style is for. */
const Route: S<{from: string; to: string; value?: number | string; unit?: string; note?: string; stops?: string[]}> = ({p, dur}) => {
  const {box, tall, c, f, u} = useFrame(), long = Math.min(dur * 0.62, 80), go = ease(f, 10, long), nodes: Pt[] = tall ? [[-2, 5], [-2, 3], [1, 3], [1, 0], [-1, 0], [-1, -3], [1, -3]] : [[-6, 2], [-3, 2], [-3, -1], [0, -1], [0, 1], [3, 1], [3, -2], [6, -2]], card = tall ? part(box, 0, 0.74, 1, 0.26) : part(box, 0.2, 0.74, 0.6, 0.26), map = part(box, 0, 0.14, 1, tall ? 0.56 : 0.54);
  const stops = (p.stops ?? []).slice(0, 3), end = 10 + long;
  return (
    <City ways={[{nodes, color: c.muted, p: 1, low: true, w: 1.2}, {nodes, color: c.primary, p: go, w: 1.8}]} view={{x: 4, z: tall ? 12 : 4, tall: tall ? 84 : 50, b: map, lean: 28, turn: -5 + f * 0.04}}>
      {(at) => {
        const a = at(...along(nodes, 0)), b = at(...along(nodes, 1)), tag = (text: string, q: Pt, from: number) => { const size = 40 * u, w = Math.min(box.w * 0.46, text.length * size * 0.56 + 40 * u); return <Paper at={from} round={18} b={{x: clamp(q[0] - w / 2, box.x, box.x + box.w - w), y: q[1] + 18 * u, w, h: 64 * u}}><Txt text={text} box={{x: clamp(q[0] - w / 2, box.x, box.x + box.w - w) + 14 * u, y: q[1] + 24 * u, w: w - 28 * u, h: 52 * u}} max={size} weight={700} still /></Paper>; };
        return (
          <>
            <Svg><Pin at={a} from={0} size={100} color={c.text} text="A" />{stops.map((_, i) => { const k = (i + 1) / (stops.length + 1), q = at(...along(nodes, k)); return <g key={i} opacity={go >= k ? 1 : 0.35}><circle cx={q[0]} cy={q[1]} r={17 * u} fill="#FFFFFF" stroke={c.primary} strokeWidth={8 * u} /></g>; })}<Pin at={b} from={6} size={120} color={c.alt} text="B" /><Puck at={at(...along(nodes, go))} /></Svg>
            {stops.map((s, i) => { const k = (i + 1) / (stops.length + 1); return <React.Fragment key={i}>{tag(s, at(...along(nodes, k)), 10 + long * k)}</React.Fragment>; })}
            <Paper b={card} at={4}>
              {p.value !== undefined && <Big text={withUnit(fmt(countUp(f, 0, num(p.value), 10, long, (x) => x), places(p.value)), p.unit)} box={part(card, 0.04, 0.1, tall ? 0.92 : 0.36, tall ? 0.42 : 0.8)} color={c.primary} kind="display" max={card.h * 0.5} />}
              <Txt text={`${p.from} to ${p.to}`} box={p.value === undefined ? part(card, 0.05, 0.12, 0.9, p.note ? 0.48 : 0.76) : tall ? part(card, 0.05, 0.5, 0.9, p.note ? 0.24 : 0.4) : part(card, 0.43, p.note ? 0.12 : 0.1, 0.53, p.note ? 0.46 : 0.8)} max={62 * u} weight={700} at={8} />
              {p.note && <Txt text={p.note} box={p.value === undefined || tall ? part(card, 0.05, 0.74, 0.9, 0.2) : part(card, 0.43, 0.6, 0.53, 0.28)} max={40 * u} color={c.muted} at={end - 8} />}
            </Paper>
          </>
        );
      }}
    </City>
  );
};

/** The directions: every item a stop, with the line running down past them. */
const List: S<{title?: string; items: ({text: string; note?: string} & At)[]}> = ({p, dur}) => {
  const {box: all, W, tall, c, u, f} = useFrame(), box = tall ? all : {...all, w: W * 0.6 - all.x}, times = useTimes(p.items, dur, 12), n = p.items.length, head = p.title ? 0.2 : 0, pad = 0.05, list = part(box, 0, head, 1, 1 - head), row = (list.h * 0.92) / n, x = list.x + list.w * pad + 34 * u, ys = p.items.map((_, i) => list.y + list.h * 0.04 + (i + 0.5) * row);
  const go = times.reduce((a, at, i) => a + (i ? ease(f, at - 8, 12) : 0), 0) / Math.max(1, n - 1), nodes: Pt[] = [[-2, 6], [-2, 2], [1, 2], [1, -1], [-1, -1], [-1, -5]];
  return (
    <City ways={[{nodes, color: c.primary, p: 0.1 + 0.9 * go}]} view={tall ? {x: 4, z: 8, tall: 90, b: all, lean: 24} : {x: 2, z: 6, tall: 80, b: {x: W * 0.62, y: all.y, w: W * 0.34, h: all.h}, lean: 24, turn: 6}}>
      {(at) => (
        <>
          {!tall && <Svg>{times.map((s, i) => <Pin key={i} at={at(...along(nodes, 0.1 + (0.9 * i) / Math.max(1, n - 1)))} from={s} size={110} text={String(i + 1)} color={i % 2 ? c.alt : c.primary} />)}</Svg>}
          <Search text={p.title} b={part(box, 0, 0, 1, 0.16)} />
          <Paper b={list} at={4}>
            <Svg><path d={`M${x} ${ys[0]}V${ys[n - 1]}`} stroke={faint(c.muted, 35)} strokeWidth={9 * u} strokeLinecap="round" /><path d={`M${x} ${ys[0]}V${mix(ys[0], ys[n - 1], go)}`} stroke={c.primary} strokeWidth={9 * u} strokeLinecap="round" opacity={f >= times[0] ? 1 : 0} />{ys.map((y, i) => { const on = enter(f, times[i], 8); return <g key={i}><circle cx={x} cy={y} r={mix(15, 28, on) * u} fill={on > 0.1 ? (i % 2 ? c.alt : c.primary) : mixed(c.muted, 50, '#FFFFFF')} stroke="#FFFFFF" strokeWidth={6 * u} /></g>; })}</Svg>
            {p.items.map((it, i) => { const b = {x: x + 60 * u, y: ys[i] - row / 2, w: list.x + list.w * (1 - pad) - x - 60 * u, h: row}; return <React.Fragment key={i}><Layer style={{opacity: enter(f, times[i], 6)}}><Txt text={String(i + 1)} box={{x: x - 24 * u, y: ys[i] - 24 * u, w: 48 * u, h: 48 * u}} max={32 * u} color="#FFFFFF" weight={800} still /></Layer><Txt text={it.text} box={part(b, 0, it.note ? 0.1 : 0.12, 1, it.note ? 0.52 : 0.76)} max={72 * u} weight={700} align="left" at={times[i]} />{it.note && <Txt text={it.note} box={part(b, 0, 0.62, 1, 0.28)} max={42 * u} color={c.muted} align="left" at={times[i] + 6} />}</React.Fragment>; })}
          </Paper>
        </>
      )}
    </City>
  );
};

/** Stops on the way, each with its card on the street. */
const Stops: React.FC<{title?: string; stops: {big?: string; text: string; note?: string; at?: number}[]; dur: number; loop?: boolean}> = ({title, stops, dur, loop}) => {
  const {box, tall, c, u, f, H} = useFrame(), times = useTimes(stops, dur, 12), n = stops.length, {head, rest} = top(box, title), step = tall ? 2 : 3;
  const spots = stops.map((_, i): Pt => (tall ? [i % 2 ? 1 : 0, (i - (n - 1) / 2) * step] : [(i - (n - 1) / 2) * step, i % 2 ? 1 : -1].map((x, k) => (k ? x : Math.round(x * 2) / 2)) as Pt)), nodes = spots.slice(1).reduce<Pt[]>((a, s) => [...a, ...corners(a[a.length - 1], s).slice(1)], [spots[0]]);
  const legs = spots.slice(1).map((s, i) => Math.abs(s[0] - spots[i][0]) + Math.abs(s[1] - spots[i][1])), whole = legs.reduce((a, x) => a + x, 0) || 1, go = legs.reduce((a, l, i) => a + (l / whole) * ease(f, times[i + 1] - 14, 15), 0);
  const units = tall ? n * step * CELL : (rest.h / (rest.w / (n * step * CELL))), cardW = tall ? rest.w * 0.66 : (rest.w / n) * 0.9, back = corners(spots[n - 1], spots[0]);
  return (
    <City ways={[{nodes, color: c.muted, p: 1, low: true, w: 1.1}, {nodes, color: c.primary, p: go, w: 1.7}, ...(loop ? [{nodes: back, color: c.alt, p: ease(f, times[n - 1] + 16, 22), w: 1}] : [])]} view={{x: 4 + (tall ? (rest.w * 0.33) / (rest.h / units) : 0), z: tall ? 4 : 8, tall: units, b: rest, lean: 14}}>
      {(at) => (
        <>
          <Svg>{spots.map((s, i) => <Pin key={i} at={at(street(s[0]), street(s[1]))} from={times[i]} size={tall ? 96 : 112} color={i % 2 ? c.alt : c.primary} text={String(i + 1)} />)}<Puck at={at(...along(nodes, go))} /></Svg>
          <Search text={title} b={head} />
          {stops.map((s, i) => {
            const [x, y] = at(street(spots[i][0]), street(spots[i][1])), h = tall ? Math.min((rest.h / n) * 0.86, 250 * u) : Math.min(rest.h * 0.34, 270 * u), b: Box = tall ? {x: box.x + box.w - cardW, y: clamp(y - h * 0.62, box.y, box.y + box.h - h), w: cardW, h} : {x: clamp(x - cardW / 2, box.x, box.x + box.w - cardW), y: i % 2 ? Math.min(y + 24 * u, box.y + box.h - h) : Math.min(y + 24 * u, H), w: cardW, h};
            const parts = [s.big ? 0.4 : 0, s.big ? 0.46 : s.note ? 0.54 : 0.84, s.note ? 0.26 : 0];
            return <Paper key={i} b={b} at={times[i] + 4} round={26}>{s.big && <Txt text={s.big} box={part(b, 0.05, 0.07, 0.9, parts[0])} max={76 * u} kind="display" color={i % 2 ? c.alt : c.primary} at={times[i] + 5} />}<Txt text={s.text} box={part(b, 0.06, 0.08 + parts[0], 0.88, parts[1])} max={62 * u} weight={700} at={times[i] + 7} />{s.note && <Txt text={s.note} box={part(b, 0.06, 0.66, 0.88, parts[2])} max={40 * u} color={c.muted} at={times[i] + 12} />}</Paper>;
          })}
        </>
      )}
    </City>
  );
};
const Flow: S<{title?: string; steps: ({text: string; note?: string} & At)[]; loop?: boolean}> = ({p, dur}) => <Stops title={p.title} stops={p.steps} dur={dur} loop={p.loop} />;
const Timeline: S<{title?: string; events: ({date: string; text: string} & At)[]}> = ({p, dur}) => <Stops title={p.title} stops={p.events.map((e) => ({big: e.date, text: e.text, at: e.at}))} dur={dur} />;

/** Amounts are distances: every bar is a drive down its own street, and the longest goes furthest. */
const Bars: S<{title?: string; unit?: string; bars: ({label: string; value: number} & At)[]; source?: string}> = ({p, dur}) => {
  const {box, c, u, f} = useFrame(), times = useTimes(p.bars, dur, 14), n = p.bars.length, {head, rest} = top(box, p.title), most = Math.max(...p.bars.map((b) => Math.abs(num(b.value))), 1e-9), units = n * 2 * CELL, across = (rest.w / rest.h) * units, colors = [c.primary, c.alt, c.info], left = -across / 2 / CELL + 0.8;
  const ways = p.bars.map((b, i): Way => ({nodes: [[left, i * 2 - (n - 1)], [left + Math.max(0.3, (Math.abs(num(b.value)) / most) * ((across * 0.68) / CELL)), i * 2 - (n - 1)]], color: colors[i % 3], p: ease(f, times[i], Math.min(34, dur * 0.35)), w: 2}));
  return (
    <City ways={ways} view={{x: 4, z: 4, tall: units, b: rest, lean: 12}}>
      {(at) => (
        <>
          <Svg>{ways.map((w, i) => <g key={i}><circle cx={at(...along(w.nodes, 0))[0]} cy={at(...along(w.nodes, 0))[1]} r={19 * u} fill="#FFFFFF" stroke={w.color} strokeWidth={9 * u} opacity={enter(f, times[i], 6)} /></g>)}</Svg>
          <Search text={p.title} b={head} />
          {p.bars.map((b, i) => { const s = at(...along(ways[i].nodes, 0)), e = at(...along(ways[i].nodes, ways[i].p)), size = 50 * u, w = Math.min(rest.w * 0.7, b.label.length * size * 0.56 + 50 * u), h = 76 * u, q = {x: s[0] - 18 * u, y: s[1] - h - 30 * u, w, h}; return <React.Fragment key={i}><Paper b={q} at={times[i] - 4} round={22}><Txt text={b.label} box={part(q, 0.06, 0.08, 0.88, 0.84)} max={size} weight={700} still /></Paper><Bubble at={[e[0] + 30 * u, e[1]]} side="right" from={times[i] + 2} color={colors[i % 3]} max={58} text={withUnit(fmt(num(b.value) * ways[i].p, places(b.value)), p.unit)} /></React.Fragment>; })}
          <Src text={p.source} b={part(box, 0, 0.95, 1, 0.05)} />
        </>
      )}
    </City>
  );
};

const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {box, c, u, f, tall} = useFrame(), long = Math.min(dur * 0.55, 56), go = ease(f, 8, long), nodes: Pt[] = [[-7, 4], [-4, 4], [-4, 1], [-1, 1], [-1, 3], [2, 3], [2, -1], [0, -1]], card = tall ? part(box, 0, 0.46, 1, 0.42) : part(box, 0.12, 0.4, 0.76, 0.6), map = part(box, 0, 0, 1, 0.42);
  return (
    <City ways={[{nodes, color: c.primary, p: go, w: 1.8}]} view={{x: 2, z: 0, tall: 34, b: map, lean: 30, turn: -8 + f * 0.04}}>
      {(at) => <><Svg><Pin at={at(...along(nodes, 1))} from={4} size={130} color={c.alt} /><Puck at={at(...along(nodes, go))} /></Svg><Paper b={card} round={44}><Big text={`${p.prefix ?? ''}${fmt(num(p.value) * go, places(p.value))}${p.suffix ?? ''}`} box={part(card, 0.05, 0.08, 0.9, p.label ? 0.54 : 0.8)} max={card.h * 0.6} color={c.primary} kind="display" style={{fontVariantNumeric: 'tabular-nums'}} />{p.label && <Txt text={p.label} box={part(card, 0.06, 0.63, 0.88, p.source ? 0.2 : 0.28)} max={74 * u} weight={700} at={14} />}<Src text={p.source} b={part(card, 0.1, 0.86, 0.8, 0.09)} /></Paper></>}
    </City>
  );
};

/** Two ways to the same pin: the old one long and grey, the new one short. */
const Change: S<{before: number; after: number; unit?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {box, c, f, tall} = useFrame(), {head, rest} = top(box, p.label), turn = Math.min(34, dur * 0.36), up = num(p.after) > num(p.before), far: Pt[] = tall ? [[-2, 3], [-3, 3], [-3, -2], [2, -2], [2, -3]] : [[-5, 1], [-5, -2], [4, -2], [4, 0]], near: Pt[] = tall ? [[-2, 3], [1, 3], [1, -1], [2, -1], [2, -3]] : [[-5, 1], [-1, 1], [-1, 0], [4, 0]], first = up ? near : far, then = up ? far : near;
  const go = ease(f, 6, turn - 4), on = ease(f, turn + 4, Math.min(30, dur * 0.3));
  return (
    <City ways={[{nodes: first, color: c.muted, p: go, low: true, w: 1.5}, {nodes: then, color: c.primary, p: on, w: 2}]} view={{x: tall ? 2 : 0, z: tall ? 4 : 0, tall: tall ? 66 : 42, b: rest, lean: 22, turn: f * 0.02}}>
      {(at) => <><Svg><Pin at={at(...along(first, 0))} size={100} color={c.text} text="A" /><Pin at={at(...along(first, 1))} from={5} size={120} color={c.alt} text="B" />{on > 0 && <Puck at={at(...along(then, on))} />}</Svg><Search text={p.label} b={head} /><Bubble at={at(...along(first, up ? 0.45 : 0.55))} text={val(p.before, p.unit)} on={false} from={turn - 12} max={76} /><Bubble at={at(...along(then, up ? 0.55 : 0.3))} text={val(p.after, p.unit)} from={turn + 18} max={104} /><Src text={p.source} b={part(box, 0, 0.95, 1, 0.05)} /></>}
    </City>
  );
};

type Side = {title: string; points: string[]};
const Versus: S<{title?: string; left: Side; right: Side}> = ({p, dur}) => {
  const {box, c, u, f, tall} = useFrame(), {head, rest} = top(box, p.title, 0.14), a: Pt[] = tall ? [[0, 1], [-2, 1], [-2, -1], [0, -1]] : [[0, 2], [-3, 2], [-3, -2], [0, -2]], b: Pt[] = a.map(([i, j]) => [-i, j]), long = Math.min(dur * 0.5, 60), cards = tall ? [part(rest, 0, 0.46, 1, 0.26), part(rest, 0, 0.74, 1, 0.26)] : [part(rest, 0, 0.04, 0.32, 0.92), part(rest, 0.68, 0.04, 0.32, 0.92)], map = tall ? part(rest, 0, 0, 1, 0.42) : part(rest, 0.33, 0, 0.34, 1);
  return (
    <City ways={[{nodes: a, color: c.primary, p: ease(f, 8, long), w: 1.9}, {nodes: b, color: c.alt, p: ease(f, 8, long * 0.8), w: 1.9}]} view={{x: 4, z: 2, tall: tall ? 34 : 84, b: map, lean: 18}}>
      {(at) => <><Svg><Pin at={at(...along(a, 0))} size={90} color={c.text} text="A" /><Pin at={at(...along(a, 1))} size={110} color={c.text} text="B" from={4} /><Puck at={at(...along(a, ease(f, 8, long)))} /><Puck at={at(...along(b, ease(f, 8, long * 0.8)))} color={c.alt} /></Svg><Search text={p.title} b={head} />{[p.left, p.right].map((s, k) => { const q = cards[k], n = Math.max(1, s.points.length), y0 = tall ? 0.36 : 0.3, h = (0.94 - y0) / n; return <Paper key={k} b={q} at={4 + k * 6}><Txt text={s.title} box={part(q, 0.06, 0.06, 0.88, y0 - 0.08)} max={(tall ? 74 : 82) * u} kind="title" color={k ? c.alt : c.primary} at={6 + k * 6} />{s.points.map((x, i) => <Txt key={i} text={x} box={part(q, 0.08, y0 + i * h, 0.84, h * 0.92)} max={52 * u} weight={600} at={18 + (i * 2 + k) * 8} />)}</Paper>; })}</>}
    </City>
  );
};

/** How much of the way is done. */
const Share: S<{value: number; label?: string; source?: string}> = ({p, dur}) => {
  const {box, c, u, f, tall} = useFrame(), v = clamp(num(p.value), 0, 100) / 100, nodes: Pt[] = tall ? [[-2, 3], [2, 3], [2, 0], [-2, 0], [-2, -3], [2, -3]] : [[-7, 1], [-4, 1], [-4, -1], [0, -1], [0, 1], [4, 1], [4, -1], [6, -1]], go = ease(f, 8, Math.min(dur * 0.55, 60)) * v, map = part(box, 0, 0.08, 1, p.label ? 0.62 : 0.84), card = part(box, tall ? 0 : 0.15, 0.78, tall ? 1 : 0.7, p.source ? 0.17 : 0.22);
  return (
    <City ways={[{nodes, color: c.muted, p: 1, low: true, w: 1.9}, {nodes, color: c.primary, p: go, w: 2.2}]} view={{x: tall ? 4 : 0, z: 4, tall: tall ? 70 : 44, b: map, lean: 22}}>
      {(at) => <><Svg><Pin at={at(...along(nodes, 0))} size={84} color={c.text} /><Pin at={at(...along(nodes, 1))} size={110} color={c.alt} from={4} /><Puck at={at(...along(nodes, go))} /></Svg><Bubble at={at(...along(nodes, go))} text={`${fmt(go * 100, places(p.value))}%`} max={130} from={4} />{p.label && <Paper b={card} at={10}><Txt text={p.label} box={part(card, 0.05, 0.1, 0.9, 0.8)} max={66 * u} weight={700} at={12} /></Paper>}<Src text={p.source} b={part(box, 0, 0.96, 1, 0.04)} /></>}
    </City>
  );
};

/** Pins on the map, one for each. */
const Count: S<{total: number; filled: number; label?: string; source?: string}> = ({p, dur}) => {
  const {box, c, u, f, tall} = useFrame(), total = clamp(Math.round(num(p.total)), 1, 100), filled = clamp(Math.round(num(p.filled)), 0, total), map = part(box, 0, 0.06, 1, 0.64), card = part(box, tall ? 0 : 0.14, 0.76, tall ? 1 : 0.72, 0.24), ratio = map.w / map.h, cols = Math.max(1, Math.round(Math.sqrt(total * ratio * 1.1))), rows = Math.ceil(total / cols), gap = Math.max(1, Math.round(5 / Math.sqrt(total / 8))), units = Math.max(rows * gap * CELL * 1.15, (cols * gap * CELL) / ratio), each = Math.min(4, (dur * 0.5) / total);
  return (
    <City view={{x: 4, z: 4, tall: units, b: map, lean: 16}}>
      {(at) => { const size = clamp(((map.h / units) * gap * CELL * 0.82) / u, 34, 130); return <><Svg>{many(total).map((i) => { const row = Math.floor(i / cols), inRow = Math.min(cols, total - row * cols), q = at(street((i % cols - (inRow - 1) / 2) * gap), street((row - (rows - 1) / 2) * gap + gap * 0.3)), on = i < filled; return on ? <Pin key={i} at={q} from={6 + i * each} size={size} /> : <circle key={i} cx={q[0]} cy={q[1]} r={size * 0.16 * u} fill="#FFFFFF" stroke={c.muted} strokeWidth={size * 0.06 * u} opacity={enter(f, 6 + i * each, 6)} />; })}</Svg><Paper b={card} at={6}><Txt text={`${filled} / ${total}`} box={part(card, 0.04, 0.08, p.label ? (tall ? 0.92 : 0.3) : 0.92, p.label && tall ? 0.4 : 0.84)} max={card.h * 0.5} kind="display" color={c.primary} at={8} />{p.label && <Txt text={p.label} box={tall ? part(card, 0.05, 0.5, 0.9, 0.42) : part(card, 0.38, 0.1, 0.58, 0.8)} max={62 * u} weight={700} at={12} />}</Paper></>; }}
    </City>
  );
};

/** The height profile of a ride. */
const Trend: S<{title?: string; unit?: string; points: {label?: string; value: number}[]; source?: string}> = ({p, dur}) => {
  const {box, c, u, f, tall} = useFrame(), {head, rest} = top(box, p.title), v = p.points.map((x) => num(x.value)), lo = Math.min(...v, 0), hi = Math.max(...v), n = v.length, card = rest, a = part(card, 0.06, 0.2, 0.88, 0.6), go = ease(f, 12, Math.min(60, dur * 0.55)), skip = Math.ceil(n / (tall ? 4 : 7));
  const xy = v.map((y, i): Pt => [a.x + (i / Math.max(1, n - 1)) * a.w, a.y + a.h - ((y - lo) / (hi - lo || 1)) * a.h]), line = xy.map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [px, py] = xy[i - 1], m = (px + x) / 2; return `C${m} ${py} ${m} ${y} ${x} ${y}`; }).join(''), k = clamp(go) * (n - 1), i0 = Math.min(n - 2, Math.floor(k)), q = k - i0, s = q * q * (3 - 2 * q), now: Pt = n > 1 ? [mix(xy[i0][0], xy[i0 + 1][0], q), mix(xy[i0][1], xy[i0 + 1][1], s)] : xy[0];
  return (
    <City view={{x: 4, z: 4, tall: 60, b: box, lean: 26, turn: f * 0.03}}>
      {() => (
        <>
          <Search text={p.title} b={head} />
          <Paper b={card} at={4} round={40}>
            <Svg><defs><clipPath id="ve-climb"><rect x={a.x - 20 * u} y={card.y} width={Math.max(0, now[0] - a.x + 20 * u)} height={card.h} /></clipPath></defs>{many(4).map((i) => <path key={i} d={`M${a.x} ${a.y + (a.h * i) / 3}H${a.x + a.w}`} stroke={faint(c.muted, 28)} strokeWidth={3 * u} />)}<g clipPath="url(#ve-climb)"><path d={`${line}L${a.x + a.w} ${a.y + a.h}L${a.x} ${a.y + a.h}Z`} fill={faint(c.primary, 24)} /><path d={line} fill="none" stroke={c.primary} strokeWidth={13 * u} strokeLinecap="round" strokeLinejoin="round" /></g>{xy.map(([x, y], i) => i / Math.max(1, n - 1) <= go + 0.001 && <circle key={i} cx={x} cy={y} r={13 * u} fill="#FFFFFF" stroke={c.primary} strokeWidth={7 * u} />)}<Puck at={now} /></Svg>
            {xy.map(([x], i) => { const last = i === n - 1; return p.points[i].label && (last || (i % skip === 0 && n - 1 - i >= skip)) ? <Txt key={i} text={p.points[i].label!} box={{x: clamp(x - 90 * u, card.x + 12 * u, card.x + card.w - 192 * u), y: a.y + a.h + 22 * u, w: 180 * u, h: card.y + card.h - a.y - a.h - 40 * u}} max={42 * u} color={c.muted} weight={600} still /> : null; })}
          </Paper>
          <Bubble at={now} from={12} text={withUnit(fmt(n > 1 ? mix(v[i0], v[i0 + 1], s) : v[0], places(p.points[n - 1].value)), p.unit)} max={74} />
          <Src text={p.source} b={part(box, 0, 0.96, 1, 0.04)} />
        </>
      )}
    </City>
  );
};

/** The turn instruction at the top of the screen. */
const Statement: S<{text: string; accent?: string | string[]}> = ({p, dur}) => {
  const {box, c, u, f, tall} = useFrame(), nodes: Pt[] = [[0, 5], [0, 1], [3, 1], [3, -3]], go = ease(f, 4, dur * 0.8), bar = part(box, 0, tall ? 0.04 : 0, 1, tall ? 0.5 : 0.58), map = part(box, 0, 0.62, 1, 0.38), icon = tall ? part(bar, 0.36, 0.06, 0.28, 0.2) : part(bar, 0.03, 0.2, 0.15, 0.6), s = Math.min(icon.w, icon.h), x = icon.x + icon.w / 2, y = icon.y + icon.h / 2;
  return (
    <City ways={[{nodes, color: c.primary, p: 1, w: 1.9}]} view={{x: along(nodes, go)[0], z: along(nodes, go)[1], tall: 22, b: map, lean: 46, turn: -12}}>
      {(at) => <><Svg><Puck at={at(...along(nodes, go))} /></Svg><Paper b={bar} fill={c.primary} round={46}><Svg><g fill="none" stroke="#FFFFFF" strokeWidth={s * 0.13} strokeLinecap="round" strokeLinejoin="round"><Stroke d={`M${x - s * 0.22} ${y + s * 0.42}V${y - s * 0.02}Q${x - s * 0.22} ${y - s * 0.18} ${x - s * 0.06} ${y - s * 0.18}H${x + s * 0.34}`} p={ease(f, 6, 16)} color="#FFFFFF" w={s * 0.13} /><Stroke d={`M${x + s * 0.12} ${y - s * 0.42}L${x + s * 0.38} ${y - s * 0.18}L${x + s * 0.12} ${y + s * 0.06}`} p={ease(f, 18, 8)} color="#FFFFFF" w={s * 0.13} /></g></Svg><Txt text={noStop(p.text)} box={tall ? part(bar, 0.07, 0.3, 0.86, 0.64) : part(bar, 0.21, 0.1, 0.74, 0.8)} max={(tall ? 104 : 120) * u} kind="title" color="#FFFFFF" align={tall ? 'center' : 'left'} at={6} mark={false} accentColor="#FFFFFF" /></Paper></>}
    </City>
  );
};

/** What somebody said about a place, on the card of that place. */
const Quote: S<{text: string; who: string; source?: string}> = ({p}) => {
  const {box, c, u, f, tall} = useFrame(), card = part(box, tall ? 0 : 0.1, tall ? 0.22 : 0.26, tall ? 1 : 0.8, tall ? 0.7 : 0.74), who = [p.who, p.source].filter(Boolean).join(', '), r = 46 * u, foot = part(card, 0.07, 0.78, 0.86, 0.16), y = foot.y + foot.h / 2;
  return (
    <City view={{x: 4, z: 4, tall: 26, b: part(box, 0, 0, 1, 0.26), lean: 34, turn: -10 + f * 0.04}}>
      {() => <><Svg><Pin at={[card.x + card.w / 2, card.y - 6 * u]} from={0} size={170} color={c.alt} /></Svg><Paper b={card} at={4} round={44}><Txt text={`“${p.text}”`} box={part(card, 0.07, 0.07, 0.86, 0.66)} max={88 * u} kind="title" at={8} /><Svg><circle cx={foot.x + r} cy={y} r={r} fill={c.primary} /></Svg><Txt text={p.who.trim()[0] ?? ''} box={{x: foot.x, y: y - r, w: 2 * r, h: 2 * r}} max={52 * u} color="#FFFFFF" weight={800} still /><Txt text={who} box={{x: foot.x + 2.6 * r, y: foot.y, w: foot.w - 2.6 * r, h: foot.h}} max={50 * u} weight={700} align="left" at={20} /></Paper></>}
    </City>
  );
};

/** The photo of a place, hanging from its pin. */
const Image: S<Slot> = ({p, dur}) => {
  const {box, c, u, f, t} = useFrame(), k = p.size ? p.size[0] / p.size[1] : 1.5, a = part(box, 0, 0, 1, 0.84), foot = p.caption ? 96 * u : 0, w = Math.min(a.w, (a.h - foot) * k), h = w / k + foot, b: Box = {x: a.x + (a.w - w) / 2, y: a.y + (a.h - h) / 2, w, h}, g = 14 * u;
  return (
    <City view={{x: 4, z: 4 - f * 0.03, tall: 40, b: box, lean: 30}}>
      {() => <><Svg><Puck at={[box.x + box.w / 2, b.y + b.h + 74 * u]} /></Svg><Paper b={b} at={4} round={34}><div style={{position: 'absolute', left: b.x + b.w / 2 - 22 * u, top: b.y + b.h - 22 * u, width: 44 * u, height: 44 * u, background: sheet(t), transform: 'rotate(45deg)'}} /><div style={{position: 'absolute', left: b.x + g, top: b.y + g, width: b.w - 2 * g, height: b.h - foot - 2 * g, borderRadius: 24 * u, overflow: 'hidden', background: mixed(c.primary, 18, '#FFFFFF')}}>{p.src ? <Media src={p.src} style={{width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.02 + (f / dur) * 0.07})`}} /> : <div style={{height: '100%', display: 'grid', placeItems: 'center', textAlign: 'center', padding: 30 * u, boxSizing: 'border-box', ...face(t, p.search ?? '', 'body', 600), fontSize: 44 * u, color: c.text}}>{p.search}</div>}</div>{p.caption && <Txt text={p.caption} box={{x: b.x + g * 2, y: b.y + b.h - foot, w: b.w - 4 * g, h: foot - g}} max={54 * u} weight={700} at={10} />}</Paper></>}
    </City>
  );
};

type Place = {name: string; lat: number; lon: number; note?: string} & At;
/** Real places on the map of the world, joined when it is a journey. */
export const World: S<{title?: string; places: Place[]; route?: boolean}> = ({p, dur}) => {
  const {box, c, u, f, t} = useFrame(), {head, rest} = top(box, p.title), times = useTimes(p.places, dur, 14), xy = p.places.map((q): Pt => [((num(q.lon) + 180) / 360) * 2000, ((90 - num(q.lat)) / 180) * 1000]), n = xy.length;
  const xs = xy.map((q) => q[0]), ys = xy.map((q) => q[1]), mid: Pt = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2], area = {x: rest.x + rest.w * 0.16, y: rest.y + rest.h * 0.24, w: rest.w * 0.68, h: rest.h * 0.52}, near = Math.min(area.w / Math.max(60, Math.max(...xs) - Math.min(...xs)), area.h / Math.max(40, Math.max(...ys) - Math.min(...ys))), k = near * mix(0.72, 1, ease(f, 0, 34)), to = ([x, y]: Pt): Pt => [area.x + area.w / 2 + (x - mid[0]) * k, area.y + area.h / 2 + (y - mid[1]) * k], at = xy.map(to);
  const arc = (a: Pt, b: Pt) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); return `M${a}Q${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2 - d * 0.22} ${b}`; };
  // A name goes under its pin, or above it where another name already is.
  const labels = p.places.reduce<Box[]>((done, q, i) => {
    const w = Math.min(box.w * 0.5, Math.max(q.name.length * 28 * u, (q.note?.length ?? 0) * 20 * u) + 48 * u), h = (q.note ? 124 : 78) * u, x = clamp(at[i][0] - w / 2, box.x, box.x + box.w - w), spots = [18, -118 - h / u, -230 - h / u, 140].map((d) => ({x, y: clamp(at[i][1] + d * u, box.y, box.y + box.h - h), w, h})), hits = (a: Box) => done.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
    return [...done, spots.find((a) => !hits(a)) ?? spots[0]];
  }, []);
  return (
    <>
      <Layer style={{background: mixed(c.primary, 16, '#DCEBF5')}} />
      <Svg><g transform={`translate(${area.x + area.w / 2 - mid[0] * k} ${area.y + area.h / 2 - mid[1] * k}) scale(${k})`}>{[-2000, 0, 2000].map((x) => <path key={x} transform={`translate(${x})`} d={LAND} fill={sheet(t)} stroke={mixed(c.muted, 45, '#FFFFFF')} strokeWidth={1.6 / k} fillRule="evenodd" />)}</g>{(p.route ?? true) && at.slice(1).map((q, i) => <g key={i}><Stroke d={arc(at[i], q)} p={ease(f, times[i + 1] - 16, 18)} color="#FFFFFF" w={20 * u} /><Stroke d={arc(at[i], q)} p={ease(f, times[i + 1] - 16, 18)} color={c.primary} w={12 * u} /></g>)}{at.map((q, i) => <Pin key={i} at={q} from={times[i]} size={110} color={i === n - 1 ? c.alt : c.primary} />)}</Svg>
      <Search text={p.title} b={head} />
      {labels.map((b, i) => { const q = p.places[i]; return <Paper key={i} b={b} at={times[i] + 3} round={22}><Txt text={q.name} box={part(b, 0.06, 0.06, 0.88, q.note ? 0.54 : 0.88)} max={50 * u} weight={800} still />{q.note && <Txt text={q.note} box={part(b, 0.06, 0.6, 0.88, 0.34)} max={36 * u} color={c.muted} still />}</Paper>; })}
    </>
  );
};

export const route: Kit = {
  full: true,
  scenes: {title: Title, route: Route, map: World, list: List, flow: Flow, timeline: Timeline, bars: Bars, number: Number_, change: Change, versus: Versus, share: Share, count: Count, trend: Trend, statement: Statement, quote: Quote, image: Image},
  sample: {still: 168, scenes: [
    {start: 0, end: 2.8, type: 'title', props: {text: 'Harbour to lighthouse', accent: 'lighthouse', kicker: 'Search'}},
    {start: 2.8, end: 6.8, type: 'route', props: {from: 'Harbour', to: 'Lighthouse', value: 24, unit: 'min', note: 'On foot, along the river', stops: ['Fish market', 'Old bridge']}},
    {start: 6.8, end: 10, type: 'change', props: {label: 'After the new bridge', before: 24, after: 15, unit: 'min'}},
    {start: 10, end: 13.6, type: 'map', props: {title: 'Where the ships come from', places: [{name: 'Santos', lat: -23.96, lon: -46.33}, {name: 'Dakar', lat: 14.72, lon: -17.47}, {name: 'Porto', lat: 41.15, lon: -8.61}]}},
  ]},
};
