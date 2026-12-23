// 3D motion. Clean product-film 3D: a few big rounded objects in satin, glass and soft metal, studio light, a soft floor and
// contact shadows, a camera that glides. Words stay flat and crisp on top, in any font.
// Every object is built once and moved from the frame alone (see skills: threejs-motion), so the preview and the video are the same.
import React, {createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {Media} from '../Pictures';
import type {Box} from '../kit';
import {Layer, Svg, Txt, clamp, mix, part, useFrame} from '../kits/base';
import {LAND} from '../style/land';
import {faint, mixed} from '../style/material';
import {World as World3D} from '../style/worlds';
import {wordsIn, type Mood, type Pieces} from './pieces';
import {apart as moved, thing as shapes, type Part, type Pt} from './things';

// ---------- how busy, and whether this is a transparent track: both come from the video
export type Busy = 'calm' | 'normal' | 'busy';
export const BusyCtx = createContext<Busy>('calm');
export const ClearCtx = createContext(false);
/** The moves of the skill, by how busy the video is. */
const MOVES = {
  calm: {arrive: 18, settle: 0, float: 0.6, stagger: 8, leave: 8, turn: 0.04},
  normal: {arrive: 14, settle: 0.06, float: 1, stagger: 6, leave: 6, turn: 0.12},
  busy: {arrive: 10, settle: 0.12, float: 1.6, stagger: 4, leave: 5, turn: 0.22},
} as const;
const useC = () => {
  const x = useFrame(), m = MOVES[useContext(BusyCtx)] ?? MOVES.calm;
  return {...x, m, col: (i = 0) => [x.c.primary, x.c.info, x.c.alt][((i % 3) + 3) % 3]};
};
/** Arrives: scale 0.85 to 1 with a rise, and a small settle when the video is busier. */
const arrive = (f: number, at: number, long: number, settle: number) => {
  const x = clamp((f - at) / long);
  if (x <= 0) return 0;
  const e = 1 - (1 - x) ** 3;
  return e + Math.sin(x * Math.PI) * settle;
};
/** A colour for a material. The style's mixes (color-mix in CSS) are worked out here, so the 3D keeps the same colours. */
/** Dark words on a light surface, white on a dark one. */
const inkOn = (c: string) => { const k = hex(c).convertLinearToSRGB(); return 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b > 0.5 ? '#14182A' : '#FFFFFF'; };
const hex = (c: string): THREE.Color => {
  const m = /^color-mix\(in srgb,\s*(.+?)\s+([\d.]+)%,\s*(.+)\)$/.exec(c.trim());
  if (m) return hex(m[3]).lerp(hex(m[1]), Number(m[2]) / 100);
  return new THREE.Color(/^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? c : '#8899BB');
};

// ---------- one renderer for every object in a frame; each is copied to its own canvas
let shared: {gl: THREE.WebGLRenderer; env: THREE.Texture} | null = null;
const renderer = () => {
  if (shared && shared.gl.getContext().isContextLost()) shared = null; // a lost context is made again
  if (!shared) {
    const gl = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true});
    gl.setPixelRatio(1); gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = 1.0; // Neutral keeps the palette colours; ACES turned them pastel gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
    const pm = new THREE.PMREMGenerator(gl), env = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    shared = {gl, env};
  }
  return shared;
};
type Built = {scene: THREE.Scene; camera: THREE.Camera; tick: (n: any) => void};
/** Studio light: soft key from the upper left, a cooler fill, a rim from behind, the room reflected in every surface. */
const studio = (s: THREE.Scene, rim: string, shadow = true) => {
  s.environment = renderer().env;
  const key = new THREE.DirectionalLight('#FFF4E6', 1.6); key.position.set(-4, 6, 6);
  if (shadow) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; Object.assign(key.shadow.camera, {left: -4, right: 4, top: 4, bottom: -4, near: 0.5, far: 30}); }
  const fill = new THREE.DirectionalLight('#BFD2FF', 0.7); fill.position.set(5, 2, 4);
  const back = new THREE.DirectionalLight(rim, 1.6); back.position.set(0, 3, -6);
  s.add(key, fill, back);
};
/** A soft contact shadow under the object, 25% dark. */
const floor = (s: THREE.Scene, y: number) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({opacity: 0.25})); g.rotation.x = -Math.PI / 2; g.position.y = y; g.receiveShadow = true; s.add(g); };
const satin = (c: string) => new THREE.MeshPhysicalMaterial({color: hex(c), roughness: 0.45, clearcoat: 0.6, clearcoatRoughness: 0.3, envMapIntensity: 0.55}); // the palette stays itself under the studio light
const glass = (c: string) => new THREE.MeshPhysicalMaterial({color: hex(c), transmission: 1, roughness: 0.15, thickness: 0.5, ior: 1.4, transparent: true, opacity: 0.92, envMapIntensity: 1.1});
const metal = (c: string) => new THREE.MeshPhysicalMaterial({color: hex(c), metalness: 1, roughness: 0.3, envMapIntensity: 1});
const cast = <T extends THREE.Mesh>(m: T) => { m.castShadow = true; m.receiveShadow = true; return m; };
/** A camera that sees `half` up and down around the middle, with a little perspective, whatever the shape. */
const lens = (half: number, wide: number, tall = false) => { const fov = tall ? 30 : 22, far = half / Math.tan((fov * Math.PI) / 360), c = new THREE.PerspectiveCamera(fov, wide, far * 0.05, far * 4); c.position.set(0, half * 0.18, far); c.lookAt(0, 0, 0); return c; };

const Model: React.FC<{b: Box; what: string; build: () => Built; now: any; style?: React.CSSProperties}> = ({b, what, build, now, style}) => {
  const ref = useRef<HTMLCanvasElement>(null), w = Math.max(8, Math.round(b.w) || 8), h = Math.max(8, Math.round(b.h) || 8), made = useMemo(build, [what]);
  useEffect(() => () => made.scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose(); (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }); }), [made]);
  useLayoutEffect(() => {
    const {gl} = renderer(), g = ref.current!.getContext('2d')!;
    gl.setSize(w, h, false); gl.setClearColor(0, 0); made.tick(now); gl.render(made.scene, made.camera);
    g.clearRect(0, 0, w, h); if (gl.domElement.width && gl.domElement.height) g.drawImage(gl.domElement, 0, 0, w, h, 0, 0, w, h);
  });
  return <canvas ref={ref} width={w} height={h} style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, ...style}} />;
};
/** The box an object is drawn in: bigger than its place, so its shadow and glow have room. */
const room = (b: Box, k = 1.3): Box => ({x: b.x - (b.w * (k - 1)) / 2, y: b.y - (b.h * (k - 1)) / 2, w: b.w * k, h: b.h * k});

// ---------- flat words on top
const lift = (p: number, u: number): React.CSSProperties => ({opacity: clamp(p * 1.4), transform: `translateY(${(1 - Math.min(1, p)) * 26 * u}px)`});
const soft = (u: number) => ({textShadow: `0 ${6 * u}px ${22 * u}px rgba(0,0,0,.45)`});

const World: Pieces['World'] = ({seed, i = 0}) => {
  const {W, H, f, t} = useC(), clear = useContext(ClearCtx);
  if (clear) return null; // on a transparent track the studio is a layer of its own
  void seed; void t;
  return <World3D name="sweep" W={W} H={H} s={f / 30} since={f} turn={i} />;
};
const Head: Pieces['Head'] = ({text, b}) => { const {f, u, m} = useC(), p = arrive(f, 0, m.arrive, 0); return <Layer style={lift(p, u)}><Txt text={text} box={b} max={b.h * 0.8} kind="title" color="#FFFFFF" still style={soft(u)} /></Layer>; };
const Words: Pieces['Words'] = ({text, b, max, at = 0, accent, align, tone = 'text', kind = 'title'}) => {
  const {f, u, c, m} = useC(), p = arrive(f, at, m.arrive, 0);
  return p > 0 ? <Layer style={lift(p, u)}><Txt text={text} box={b} max={max} kind={kind} align={align} accent={accent} accentColor={c.primary} at={at} color={tone === 'main' ? c.primary : tone === 'soft' ? c.muted : '#FFFFFF'} weight={kind === 'body' ? 600 : undefined} style={soft(u)} /></Layer> : null;
};
/** A big number with a soft shadow, standing a little in front of the studio. */
const Big: Pieces['Big'] = ({text, b, at = 0, i = 0, align}) => {
  const {f, u, m, col} = useC(), p = arrive(f, at, m.arrive, m.settle);
  return p > 0 ? <Layer style={{opacity: clamp(p * 1.5), transformOrigin: `${b.x + b.w / 2}px ${b.y + b.h}px`, transform: `scale(${mix(0.85, 1, Math.min(1, p))}) translateY(${(1 - Math.min(1, p)) * 30 * u}px)`}}><Txt text={text} box={b} max={b.h * 0.94} kind="display" align={align} color={i ? col(i) : '#FFFFFF'} still style={{lineHeight: 1, whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums', textShadow: `0 ${18 * u}px ${40 * u}px rgba(0,0,0,.5), 0 ${4 * u}px ${8 * u}px rgba(0,0,0,.35)`}} /></Layer> : null;
};

/** A slab: satin, or glass when it is on top of something. */
const slab = (w: number, h: number, d: number, colour: string, kind: 'satin' | 'glass' | 'metal', r = 0.18) => cast(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(r, w / 2, h / 2)), kind === 'glass' ? glass(colour) : kind === 'metal' ? metal(colour) : satin(colour)));
const Slab: React.FC<{b: Box; at: number; i: number; colour: string; kind?: 'satin' | 'glass' | 'metal'; tilt?: number; r?: number; what?: string}> = ({b, at, i, colour, kind = 'satin', tilt = 1, r = 0.16}) => {
  const {f, m} = useC(), q = room(b, 1.22), wide = q.w / q.h, p = arrive(f, at, m.arrive, m.settle);
  const build = (): Built => {
    const s = new THREE.Scene(); studio(s, colour); const half = 1 / 1.22, w = 2 * half * (b.w / b.h), o = slab(w, 2 * half, 0.22, colour, kind, r * 2 * half); s.add(o); floor(s, -half - 0.18);
    return {scene: s, camera: lens(1, wide), tick: ({p, t}: {p: number; t: number}) => { o.scale.setScalar(mix(0.85, 1, Math.min(1, p))); o.position.y = (1 - Math.min(1, p)) * -0.25 + Math.sin(t / 40 + i) * 0.015 * m.float; o.rotation.set(-0.05 * tilt, Math.sin(t / 70 + i) * m.turn * 0.4 * tilt, 0); }};
  };
  return p > 0 ? <Model b={q} what={`slab${colour}${kind}${Math.round(b.w)}x${Math.round(b.h)}${r}`} build={build} now={{p, t: f}} style={{opacity: clamp(p * 2)}} /> : null;
};

const Card: Pieces['Card'] = ({b, at = 0, i = 0, hot, big, text, note, say, align = 'center', pic}) => {
  const {f, u, c, m, col} = useC(), p = arrive(f, at, m.arrive, 0), n = wordsIn(b, pic), on = !!hot && !pic, ink = on ? inkOn(col(i)) : c.text;
  return <>
    <Slab b={b} at={at} i={i} colour={on ? col(i) : mixed(c.info, 30, c.background)} kind={on ? 'satin' : 'glass'} />
    {say && p > 0 && <Svg><path d={`M${clamp(say[0], b.x + 60 * u, b.x + b.w - 60 * u) - 24 * u} ${b.y + b.h}L${clamp(say[0], b.x + 60 * u, b.x + b.w - 60 * u)} ${b.y + b.h + 30 * u}L${clamp(say[0], b.x + 60 * u, b.x + b.w - 60 * u) + 24 * u} ${b.y + b.h}Z`} fill={on ? col(i) : faint(c.info, 50)} /></Svg>}
    {p > 0 && <Layer style={lift(p, u)}>
      {big && <Txt text={big} box={part(n, 0, 0, 1, 0.48)} max={120 * u} kind="display" color={on ? ink : mixed(col(i), 55, '#FFFFFF')} still />}
      {text && <Txt text={text} box={big ? part(n, 0, 0.52, 1, note ? 0.26 : 0.48) : note ? part(n, 0, 0, 1, 0.6) : n} max={70 * u} align={align} weight={700} color={ink} still />}
      {note && <Txt text={note} box={part(n, 0, big ? 0.8 : 0.63, 1, big ? 0.2 : 0.37)} max={44 * u} align={align} color={on ? ink : c.muted} still />}
    </Layer>}
  </>;
};
/** A capsule of colour with the name on it. */
const Tag: Pieces['Tag'] = ({text, b, at = 0, i = 0, max = 54}) => {
  const {f, u, m, col} = useC(), p = arrive(f, at, m.arrive, m.settle), size = Math.min(max * u, b.h * 0.62), w = Math.min(b.w, text.length * size * 0.52 + size * 1.4), h = Math.min(b.h, size * 1.6), q = {x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h};
  return <><Slab b={q} at={at} i={i} colour={col(i)} r={0.5} tilt={0.4} />{p > 0 && <Layer style={lift(p, u)}><Txt text={text} box={part(q, 0.08, 0.08, 0.84, 0.84)} max={size} weight={700} color={inkOn(col(i))} still /></Layer>}</>;
};
const Frame: Pieces['Frame'] = ({b, kind, at = 0, i = 0}) => {
  const {c, col} = useC();
  if (kind === 'phone') return <><Slab b={b} at={at} i={i} colour="#2A2F3E" kind="metal" r={0.2} /><Slab b={part(b, 0.06, 0.035, 0.88, 0.93)} at={at + 2} i={i} colour={mixed(c.background, 70, '#000000')} r={0.12} tilt={0} /></>;
  return <Slab b={b} at={at} i={i} colour={kind === 'board' ? mixed(c.background, 60, '#000000') : kind === 'half' ? col(i ? 0 : 1) : mixed(c.info, 26, c.background)} kind={kind === 'board' || kind === 'half' ? 'satin' : 'glass'} r={kind === 'window' ? 0.06 : 0.12} />;
};
const Ink: Pieces['Ink'] = ({text, b, max, at = 0, align, kind, tone = 'text'}) => { const {f, u, c, m} = useC(), p = arrive(f, at, m.arrive, 0); return p > 0 ? <Layer style={lift(p, u)}><Txt text={text} box={b} max={max} align={align} kind={kind} weight={kind === 'title' ? undefined : 700} color={tone === 'main' ? c.primary : tone === 'soft' ? c.muted : '#FFFFFF'} still /></Layer> : null; };

// ---------- 3D pieces drawn in a whole-frame scene, so they line up with pixels of the frame
/** A camera that sees exactly the frame: a point (x, y) of the frame is at (x, -y) on z = 0. */
const frameCamera = (W: number, H: number) => { const fov = 18, c = new THREE.PerspectiveCamera(fov, W / H, 1, 1e5), far = H / 2 / Math.tan((fov * Math.PI) / 360); c.position.set(W / 2, -H / 2, far); c.lookAt(W / 2, -H / 2, 0); return c; };
const frameLights = (s: THREE.Scene, rim: string) => { s.environment = renderer().env; const key = new THREE.DirectionalLight('#FFF4E6', 1.6); key.position.set(-1, 1.4, 1.6); const fill = new THREE.DirectionalLight('#BFD2FF', 0.6); fill.position.set(1, 0.3, 1); const back = new THREE.DirectionalLight(rim, 1.2); back.position.set(0, 0.6, -1); s.add(key, fill, back); };

const bent = (a: Pt, b: Pt, k: number): Pt => [(a[0] + b[0]) / 2 - (b[1] - a[1]) * k, (a[1] + b[1]) / 2 + (b[0] - a[0]) * k];
/** A tube that grows from a to b, with a glowing bead travelling on it. */
const Link: Pieces['Link'] = ({a, b, go, i = 0, bend = 0, arrow}) => {
  const {f, u, col} = useC(), m = bent(a, b, bend), colour = col(i);
  if (go <= 0) return null;
  const build = (): Built => {
    const s = new THREE.Scene(); frameLights(s, colour);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(a[0], -a[1], 0), new THREE.Vector3(m[0], -m[1], 30 * u), new THREE.Vector3(b[0], -b[1], 0));
    const geo = new THREE.TubeGeometry(curve, 80, 7 * u, 16, false), tube = new THREE.Mesh(geo, satin(colour)); s.add(tube);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(11 * u, 24, 16), new THREE.MeshStandardMaterial({color: '#FFFFFF', emissive: hex(colour), emissiveIntensity: 1.4})); s.add(bead);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(18 * u, 38 * u, 24), satin(colour)); tip.visible = !!arrow; s.add(tip);
    const all = geo.index!.count;
    return {scene: s, camera: frameCamera(0, 0), tick: ({go, t}: {go: number; t: number}) => {
      geo.setDrawRange(0, Math.floor((all * Math.min(1, go)) / 6) * 6);
      bead.position.copy(curve.getPointAt(go < 1 ? Math.min(1, go) : (t / 60) % 1)); bead.visible = go > 0.02;
      const end = curve.getPointAt(1), dir = curve.getTangentAt(1); tip.position.copy(end); tip.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir); tip.visible = !!arrow && go >= 1;
    }};
  };
  return <FlatScene what={`link${a}${b}${bend}${colour}${arrow}`} build={build} now={{go, t: f}} />;
};
/** Like Flat, but the camera is made by the scene's tick from the frame's size. */
const FlatScene: React.FC<{what: string; build: () => Built; now: any}> = ({what, build, now}) => {
  const {W, H} = useC();
  const b = () => { const x = build(); const cam = frameCamera(W, H); return {...x, camera: cam, tick: (n: any) => x.tick({...n, W, H})}; };
  return <Model b={{x: 0, y: 0, w: W, h: H}} what={`${what}${W}x${H}`} build={b} now={now} />;
};

/** A glossy sphere, with its words on top. */
const Dot: Pieces['Dot'] = ({at: [x, y], r, from = 0, i = 0, text, hot}) => {
  const {f, u, m, col} = useC(), p = arrive(f, from, m.arrive, m.settle), b = {x: x - r, y: y - r, w: 2 * r, h: 2 * r};
  const build = (): Built => { const s = new THREE.Scene(); studio(s, col(i), false); const o = cast(new THREE.Mesh(new THREE.SphereGeometry(0.72, 48, 32), satin(col(i)))); s.add(o); return {scene: s, camera: lens(1, 1), tick: ({p, t, hot}: {p: number; t: number; hot: boolean}) => { o.scale.setScalar(mix(0.85, 1, Math.min(1, p)) * (hot ? 1 + Math.sin(t / 6) * 0.04 : 1)); o.rotation.y = t / 90; }}; };
  return p > 0 ? <><Model b={room(b, 1.4)} what={`dot${col(i)}`} build={build} now={{p, t: f, hot: !!hot}} style={{opacity: clamp(p * 2)}} />{text && <Layer style={lift(p, u)}><Txt text={text} box={{x: x - r, y: y - r * 0.9, w: 2 * r, h: 1.8 * r}} max={r * 1.2} kind="display" color="#FFFFFF" still style={soft(u)} /></Layer>}</> : null;
};
/** A rounded column that rises from the floor. */
const Bar: Pieces['Bar'] = ({b, go, i = 0, hot}) => {
  const {f, col, c} = useC(), q = {x: b.x - b.w * 0.3, y: b.y - b.w * 0.3, w: b.w * 1.6, h: b.h + b.w * 0.6}, colour = hot ? col(0) : col(i + 1);
  const build = (): Built => {
    const s = new THREE.Scene(); studio(s, colour); const half = q.h / q.w; // the column is 1 wide, the view `half` tall each way
    const geo = new RoundedBoxGeometry(1 / 1.6, 1, 1 / 1.6, 4, 0.08); geo.translate(0, 0.5, 0); const o = cast(new THREE.Mesh(geo, satin(colour))); s.add(o);
    const base = -half + (b.w * 0.3 / q.w) * 2; o.position.y = base; floor(s, base);
    const cam = new THREE.OrthographicCamera(-1, 1, half, -half, 0.1, 50); cam.position.set(0.9, 1.2, 8); cam.lookAt(0, 0, 0);
    return {scene: s, camera: cam, tick: ({go}: {go: number}) => { o.scale.y = Math.max(0.001, go * (b.h / q.w) * 2); }};
  };
  void c;
  return go > 0.005 ? <Model b={q} what={`bar${colour}${Math.round(q.w)}x${Math.round(q.h)}`} build={build} now={{go, t: f}} /> : null;
};
/** A thick pie slice that lifts away from the rest, or a big glossy ball others lie on. */
const Round: Pieces['Round'] = ({at: [x, y], r, from = 0, i = 0, share, clear}) => {
  const {f, m, c, col} = useC(), p = arrive(f, from, m.arrive, m.settle), b = room({x: x - r, y: y - r, w: 2 * r, h: 2 * r}, 1.35);
  const build = (): Built => {
    const s = new THREE.Scene(); studio(s, col(i));
    const g = new THREE.Group(); s.add(g); g.rotation.x = -0.5;
    const disc = (from: number, to: number, colour: string) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.absarc(0, 0, 0.7, from, to, false); sh.lineTo(0, 0); const geo = new THREE.ExtrudeGeometry(sh, {depth: 0.16, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3, curveSegments: 48}); return cast(new THREE.Mesh(geo, satin(colour))); };
    let lift: THREE.Mesh | null = null;
    if (share !== undefined) { const a = Math.PI / 2, k = Math.max(0.001, Math.min(0.999, share)) * Math.PI * 2; lift = disc(a - k, a, col(i)); g.add(lift, disc(a, a - k + Math.PI * 2, mixed(c.info, 35, c.background))); }
    else g.add(cast(new THREE.Mesh(new THREE.SphereGeometry(0.7, 48, 32), clear ? glass(col(i)) : satin(col(i)))));
    return {scene: s, camera: lens(1, 1), tick: ({p, t}: {p: number; t: number}) => { g.scale.setScalar(mix(0.85, 1, Math.min(1, p))); g.rotation.z = Math.sin(t / 80) * m.turn * 0.5; if (lift) lift.position.z = 0.12 * clamp((p - 0.6) / 0.4); }};
  };
  return p > 0 ? <Model b={b} what={`round${share}${clear}${col(i)}`} build={build} now={{p, t: f}} style={{opacity: clamp(p * 2)}} /> : null;
};
/** Any flat shape, pushed out into a solid with a bevel. */
const Block: Pieces['Block'] = ({pts, at = 0, i = 0, dim}) => {
  const {f, m, col, c} = useC(), p = arrive(f, at, m.arrive, m.settle), colour = dim ? mixed(c.info, 30, c.background) : col(i);
  const build = (): Built => {
    const s = new THREE.Scene(); frameLights(s, colour); const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, -y)));
    const w = Math.max(...pts.map((q) => q[0])) - Math.min(...pts.map((q) => q[0])), geo = new THREE.ExtrudeGeometry(sh, {depth: Math.max(8, w * 0.08), bevelEnabled: true, bevelSize: Math.max(2, w * 0.012), bevelThickness: Math.max(2, w * 0.012), bevelSegments: 3});
    const o = new THREE.Mesh(geo, satin(colour)); s.add(o); const cx = pts.reduce((a, q) => a + q[0], 0) / pts.length, cy = -pts.reduce((a, q) => a + q[1], 0) / pts.length;
    return {scene: s, camera: frameCamera(0, 0), tick: ({p}: {p: number}) => { const k = mix(0.85, 1, Math.min(1, p)); o.scale.set(k, k, k); o.position.set(cx * (1 - k), cy * (1 - k) - (1 - Math.min(1, p)) * 30, 0); }};
  };
  return p > 0 ? <FlatScene what={`block${pts.join()}${colour}`} build={build} now={{p}} /> : null;
};
/** A person of a capsule and a sphere, in the palette, posed by mood. */
const Person: Pieces['Person'] = ({b, at = 0, i = 0, mood = 'glad', left}) => {
  const {f, m, c, col} = useC(), p = arrive(f, at, m.arrive, m.settle), s = Math.min(b.h, b.w * 1.5), q = {x: b.x + b.w / 2 - s * 0.45, y: b.y + b.h - s, w: s * 0.9, h: s};
  const build = (): Built => {
    const sc = new THREE.Scene(); studio(sc, col(i)); const g = new THREE.Group(); sc.add(g);
    const body = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.62, 8, 24), satin(col(i)))); body.position.y = 0.62;
    const head = cast(new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 24), satin(mixed('#F2D7C2', 70, c.text)))); head.position.y = 1.34;
    const arm = (side: number) => { const j = new THREE.Group(); j.position.set(side * 0.36, 0.98, 0); const a = cast(new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 6, 12), satin(col(i)))); a.position.y = -0.24; j.add(a); g.add(j); return j; };
    const arms = [arm(-1), arm(1)]; g.add(body, head); floor(sc, 0);
    const cam = new THREE.PerspectiveCamera(24, 0.9, 0.1, 50); cam.position.set(0, 1.05, 4.4); cam.lookAt(0, 0.78, 0);
    return {scene: sc, camera: cam, tick: ({p, t, mood, left}: {p: number; t: number; mood: Mood; left: boolean}) => {
      const k = mix(0.85, 1, Math.min(1, p)); g.scale.setScalar(k); g.rotation.y = left ? -0.35 : 0.35; const w = Math.sin(t / 8);
      if (mood === 'glad') { arms[0].rotation.z = -2.4 + w * 0.08; arms[1].rotation.z = 2.4 - w * 0.08; g.position.y = Math.abs(Math.sin(t / 7)) * 0.04 * m.float; }
      else if (mood === 'worried') { arms[0].rotation.z = -0.5; arms[1].rotation.z = 0.5; arms[0].rotation.x = arms[1].rotation.x = -1.2; head.rotation.z = Math.sin(t / 10) * 0.08; g.position.y = 0; }
      else if (mood === 'thinking') { arms[0].rotation.z = -0.2; arms[1].rotation.set(-2.1, 0, 0.6); head.rotation.set(-0.1, 0.3, 0.1); g.position.y = 0; }
      else { arms[0].rotation.z = -0.3 - Math.max(0, w) * 0.4; arms[1].rotation.z = 0.25; head.rotation.y = Math.sin(t / 14) * 0.15; g.position.y = 0; }
    }};
  };
  return p > 0 ? <Model b={q} what={`person${col(i)}`} build={build} now={{p, t: f, mood, left: !!left}} style={{opacity: clamp(p * 2)}} /> : null;
};
const useTone = () => { const {c} = useC(); return (x: Part) => ({main: c.primary, second: c.info, third: c.alt, light: mixed(c.text, 85, c.background), dark: mixed(c.background, 70, '#000000'), metal: '#B8C0D4', wood: '#A26A44', leaf: '#4FA36A'})[x.tone]; };
/** An object of things.ts pushed out into solids; `apart` pulls its parts away from each other in depth. */
const Thing: Pieces['Thing'] = ({what, b, at = 0, i = 0, apart = 0, dim, turn = 1}) => {
  const {f, m, c} = useC(), tone = useTone(), p = arrive(f, at, m.arrive, m.settle), s = Math.min(b.w, b.h), far = 1.25 + apart * 0.5, q = {x: b.x + b.w / 2 - (s * far) / 2, y: b.y + b.h / 2 - (s * far) / 2, w: s * far, h: s * far}, list = shapes(what);
  const build = (): Built => {
    const sc = new THREE.Scene(); studio(sc, c.info); const g = new THREE.Group(), off = moved(list, 1);
    const parts = list.map((x, n) => { const sh = new THREE.Shape(x.pts.map(([px, py]) => new THREE.Vector2(px - 50, 50 - py))), deep = (x.deep ?? 10) * 1.2, geo = new THREE.ExtrudeGeometry(sh, {depth: deep, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 1.4, bevelSegments: 4, curveSegments: 18}); geo.translate(0, 0, -deep / 2 + n * 0.4); const o = cast(new THREE.Mesh(geo, x.tone === 'metal' ? metal(tone(x)) : satin(tone(x)))); g.add(o); return {o, z: off(x)}; });
    sc.add(g); const cam = lens(50 * far, 1);
    return {scene: sc, camera: cam, tick: ({p, t, a}: {p: number; t: number; a: number}) => { g.scale.setScalar(mix(0.85, 1, Math.min(1, p))); g.position.y = (1 - Math.min(1, p)) * -12 + Math.sin(t / 40 + i) * 1.2 * m.float; g.rotation.set(-0.12, (turn ? Math.sin(t / 60 + i) * (0.2 + m.turn) : 0.35) + a * 0.5, 0); parts.forEach((x) => (x.o.position.z = x.z * a * 3)); }};
  };
  return p > 0 ? <Model b={q} what={`thing${what}${c.primary}${c.info}${c.alt}${far}`} build={build} now={{p, t: f, a: apart * 12}} style={{opacity: dim ? 0.3 : clamp(p * 2), filter: dim ? 'grayscale(1)' : undefined}} /> : null;
};
/** A photo on a slab that tilts a little. */
const Pic: Pieces['Pic'] = ({p, b, at = 0, i = 0, dur}) => {
  const {f, u, m, c} = useC(), q = arrive(f, at, m.arrive, 0), tilt = Math.sin((f - at) / Math.max(30, dur) * Math.PI) * 4 * (m.turn * 5 + 0.4);
  return q > 0 ? <Layer style={{perspective: `${2400 * u}px`, opacity: clamp(q * 2)}}><div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, transform: `translateY(${(1 - Math.min(1, q)) * 30 * u}px) scale(${mix(0.88, 1, Math.min(1, q))}) rotateY(${tilt}deg) rotateX(${2 - tilt * 0.3}deg)`, borderRadius: 22 * u, overflow: 'hidden', boxShadow: `0 ${40 * u}px ${70 * u}px rgba(0,0,0,.45), 0 0 0 ${3 * u}px ${faint('#FFFFFF', 30)}`, background: mixed(c.info, 24, c.background)}}>
    {p.src ? <Media src={p.src} style={{width: '100%', height: '100%', objectFit: 'cover'}} /> : p.thing ? null : <Txt text={p.search ?? ''} box={{x: b.w * 0.1, y: b.h * 0.3, w: b.w * 0.8, h: b.h * 0.4}} max={52 * u} color="#FFFFFF" still />}
    <div style={{position: 'absolute', inset: 0, background: 'linear-gradient(135deg, rgba(255,255,255,.18), transparent 40%)'}} />
  </div>{!p.src && p.thing && <Thing what={p.thing} b={part(b, 0.15, 0.1, 0.7, 0.8)} at={at} i={i} turn={0} />}</Layer> : null;
};
/** The land raised off the floor of the studio. The map keeps its points: (x, y) of the map is at x * k + dx, y * k + dy. */
const Earth: Pieces['Earth'] = ({k, dx, dy, at = 0}) => {
  const {f, u, c, m} = useC(), p = arrive(f, at, m.arrive * 1.5, 0);
  return <Layer style={{opacity: clamp(p * 1.5)}}><Svg><defs><filter id="land3d" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx={0} dy={14 * u} stdDeviation={12 * u} floodColor="#000000" floodOpacity={0.4} /></filter><linearGradient id="landlit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={mixed(c.info, 45, mixed(c.text, 60, c.background))} /><stop offset="1" stopColor={mixed(c.info, 40, c.background)} /></linearGradient></defs><g transform={`translate(${dx} ${dy - (1 - Math.min(1, p)) * 20 * u}) scale(${k})`} filter="url(#land3d)">{[-2000, 0, 2000].map((x) => <g key={x} transform={`translate(${x})`}><path d={LAND} fillRule="evenodd" fill={mixed(c.info, 40, '#000000')} transform={`translate(0 ${(6 * u) / k})`} /><path d={LAND} fillRule="evenodd" fill="url(#landlit)" /></g>)}</g></Svg></Layer>;
};
/** A glowing torus that draws itself around what matters. */
const Ring: Pieces['Ring'] = ({b, at}) => {
  const {f, m, col} = useC(), q = room(b, 1.5), go = clamp((f - at) / (m.arrive + 6)), colour = col(0);
  const build = (): Built => {
    const s = new THREE.Scene(); studio(s, colour, false); const w = b.w / q.w, h = b.h / q.h, ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.035, 16, 120, Math.PI * 2), new THREE.MeshStandardMaterial({color: hex(colour), emissive: hex(colour), emissiveIntensity: 0.8, roughness: 0.3})); ring.scale.set(w * 1.05, h * 1.05, 1); s.add(ring);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20); cam.position.z = 5;
    return {scene: s, camera: cam, tick: ({go, t}: {go: number; t: number}) => { (ring.geometry as THREE.TorusGeometry).dispose(); ring.geometry = new THREE.TorusGeometry(1, 0.035, 16, 120, Math.max(0.01, go) * Math.PI * 2); ring.rotation.z = Math.PI / 2 + Math.sin(t / 50) * 0.05; }};
  };
  return go > 0 ? <Model b={q} what={`ring${colour}${Math.round(b.w)}x${Math.round(b.h)}`} build={build} now={{go, t: f}} /> : null;
};

export const studio3d: Pieces = {World, Head, Words, Big, Card, Tag, Frame, Ink, Link, Dot, Bar, Round, Block, Person, Thing, Pic, Earth, Ring};
