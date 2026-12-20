// PS2. Every graphic is a screen of an early console game: a mission that starts, a pause menu, a garage with stat bars, a
// character select, save slots on a memory card, a loading screen. Our own low-poly models, drawn small and scaled up.
import React, {useMemo} from 'react';
import * as THREE from 'three';
import {easeOut, enter, fmt} from '../../lib/anim';
import {useTimes, type Box} from '../kit';
import {Media} from '../Pictures';
import type {Slot} from '../slots';
import {faint, mixed} from '../style/material';
import {noStop, num, places, withUnit} from '../values';
import {Big, Layer, R, Svg, Three, Txt, clamp, ease, many, mix, part, useFrame, type At, type Kit, type S, type View3} from './base';

// ---------- the models
export const matte = (color: THREE.ColorRepresentation, o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.8, flatShading: true, ...o});
const lit = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({color, toneMapped: false});
export const mesh = (g: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const a = new THREE.Mesh(g, m); a.position.set(x, y, z); a.castShadow = true; a.receiveShadow = true; return a; };
const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const painted = (w: number, h: number, paint: (g: CanvasRenderingContext2D) => void, sharp = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; paint(c.getContext('2d')!); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (sharp) t.magFilter = THREE.NearestFilter; return t; };
/** The side of a car, pushed out to its width. */
const side = (pts: [number, number][], wide: number, m: THREE.Material) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), g = new THREE.ExtrudeGeometry(s, {depth: wide, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 1}); g.translate(0, 0, -wide / 2); g.rotateY(-Math.PI / 2); return mesh(g, m); };
const makeCar = (color: string) => {
  const car = new THREE.Group(), paint = matte(color, {roughness: 0.28, metalness: 0.35}), glass = matte('#1B2740', {roughness: 0.1, metalness: 0.6}), dark = matte('#15131C'), chrome = matte('#D9DCE6', {metalness: 0.9, roughness: 0.25});
  // Nose at -z.
  car.add(side([[-2.35, 0.42], [-2.4, 0.72], [-1.95, 0.9], [-0.9, 0.98], [1.5, 0.98], [2.3, 0.94], [2.36, 0.5], [2.2, 0.36], [-2.2, 0.36]], 1.72, paint), side([[-0.95, 0.96], [-0.3, 1.48], [0.75, 1.5], [1.5, 0.98]], 1.42, glass), side([[-0.32, 1.46], [0.78, 1.48], [0.7, 1.56], [-0.22, 1.55]], 1.36, paint));
  car.add(box(1.7, 0.12, 0.1, chrome, 0, 0.5, -2.42), box(1.7, 0.12, 0.1, chrome, 0, 0.5, 2.42), box(0.1, 0.5, 0.1, dark, -0.6, 1.14, 2.1), box(0.1, 0.5, 0.1, dark, 0.6, 1.14, 2.1), box(1.7, 0.07, 0.42, paint, 0, 1.4, 2.12));
  [-0.62, 0.62].forEach((x) => car.add(box(0.4, 0.16, 0.06, lit('#FFF3C8'), x, 0.72, -2.42), box(0.46, 0.16, 0.06, lit('#FF2B2B'), x, 0.78, 2.44)));
  const wheels = [[-0.88, -1.45], [0.88, -1.45], [-0.88, 1.45], [0.88, 1.45]].map(([x, z]) => { const w = new THREE.Group(); const tyre = mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14), dark), rim = mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.32, 5), chrome); w.add(tyre, rim); w.children.forEach((k) => (k.rotation.z = Math.PI / 2)); w.position.set(x, 0.4, z); car.add(w); return w; });
  return {car, wheels};
};
type Look = {shirt: string; legs: string; skin: string; hair: string; flower?: string; jacket?: boolean};
export const makeMan = ({shirt, legs, skin, hair, flower, jacket}: Look) => {
  const man = new THREE.Group(), cloth = flower ? matte('#FFFFFF', {map: painted(32, 32, (g) => { g.fillStyle = shirt; g.fillRect(0, 0, 32, 32); many(14).forEach((i) => { g.fillStyle = i % 3 ? flower : '#FFF3D0'; const x = Math.floor(R(`fx${i}`) * 30), y = Math.floor(R(`fy${i}`) * 30); g.fillRect(x, y, 3, 3); g.fillRect(x - 1, y + 1, 5, 1); }); })}) : matte(shirt), trousers = matte(legs), flesh = matte(skin), top = matte(hair), shoe = matte('#1C1A22');
  const limb = (a: number, b: number, h: number, m: THREE.Material) => { const g = new THREE.CylinderGeometry(a, b, h, 6); g.translate(0, -h / 2, 0); return mesh(g, m); };
  const torso = mesh(new THREE.CylinderGeometry(0.33, 0.25, 0.72, 8), cloth, 0, 1.36, 0); torso.scale.z = 0.62; man.add(torso, box(0.46, 0.16, 0.3, trousers, 0, 0.98, 0), mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.14, 6), flesh, 0, 1.78, 0));
  if (jacket) man.add(box(0.1, 0.5, 0.03, matte('#F4F1EA'), 0, 1.48, -0.2));
  const head = new THREE.Group(); head.position.set(0, 1.98, 0); const skull = mesh(new THREE.IcosahedronGeometry(0.2, 1), flesh); skull.scale.set(0.86, 1.12, 0.96); const cap = mesh(new THREE.SphereGeometry(0.215, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.52), top, 0, 0.045, 0.02); cap.scale.set(0.95, 1.05, 1.08); head.add(skull, cap, box(0.05, 0.06, 0.06, flesh, 0, -0.01, -0.2), box(0.3, 0.065, 0.03, matte('#16131C', {roughness: 0.2}), 0, 0.045, -0.185)); man.add(head);
  const arm = (x: number) => { const a = new THREE.Group(); a.position.set(x, 1.66, 0); a.add(limb(0.1, 0.085, 0.34, cloth)); const low = new THREE.Group(); low.position.y = -0.33; low.add(limb(0.075, 0.055, 0.32, jacket ? cloth : flesh), mesh(new THREE.IcosahedronGeometry(0.075, 0), flesh, 0, -0.37, 0)); a.add(low); man.add(a); return {a, low}; };
  const leg = (x: number) => { const a = new THREE.Group(); a.position.set(x, 0.95, 0); a.add(limb(0.125, 0.1, 0.46, trousers)); const low = new THREE.Group(); low.position.y = -0.45; low.add(limb(0.1, 0.085, 0.44, trousers), box(0.14, 0.1, 0.3, shoe, 0, -0.46, -0.06)); a.add(low); man.add(a); return {a, low}; };
  return {man, head, arms: [arm(-0.38), arm(0.38)], legs: [leg(-0.13), leg(0.13)]};
};
export type Man = ReturnType<typeof makeMan>;
const walk = (m: Man, s: number) => { const q = s * 7; m.legs.forEach((l, i) => { const k = Math.sin(q + i * Math.PI); l.a.rotation.x = -k * 0.62; l.low.rotation.x = -Math.max(0, -Math.cos(q + i * Math.PI)) * 0.9; }); m.arms.forEach((a, i) => { a.a.rotation.x = Math.sin(q + i * Math.PI) * 0.5; a.a.rotation.z = i ? 0.1 : -0.1; a.low.rotation.x = 0.4; }); m.man.position.y = Math.abs(Math.sin(q)) * 0.04; };
const stand = (m: Man, s: number, pose: number) => { const b = Math.sin(s * 1.9 + pose); m.arms.forEach((a, i) => { const z = i ? 1 : -1; if (pose % 2) { a.a.rotation.set(0.55, 0, z * 0.12); a.low.rotation.set(1.5, 0, -z * 0.75); } else { a.a.rotation.set(0.1 + b * 0.03, 0, z * 0.42); a.low.rotation.set(0.2, 0, -z * 1.25); } }); m.legs.forEach((l, i) => (l.a.rotation.z = (i ? 1 : -1) * 0.07)); m.head.rotation.set(b * 0.04, Math.sin(s * 0.8 + pose * 2) * 0.22, 0); m.man.scale.y = 1 + b * 0.006; };
const palm = () => { const p = new THREE.Group(), bark = matte('#5B4034'), leaf = matte('#2E6B4F', {side: THREE.DoubleSide}); many(5).forEach((i) => p.add(mesh(new THREE.CylinderGeometry(0.13 - i * 0.012, 0.16 - i * 0.012, 1.3, 5), bark, i * i * 0.05, 0.65 + i * 1.25, 0))); many(8).forEach((i) => { const g = new THREE.BufferGeometry(), v = [0, 0, 0, 0.9, 0.36, 0.2, 0.9, 0.36, -0.2, 2.2, -0.5, 0]; g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex([0, 2, 1, 1, 2, 3]); g.computeVertexNormals(); const l = mesh(g, leaf, 0.8, 6.2, 0); l.rotation.y = (i / 8) * Math.PI * 2; p.add(l); }); return p; };

type Ink = {background: string; primary: string; info: string; alt: string};
const hex = (c: string) => (/^#/.test(c) ? c : '#8888AA');
const dusk = (scene: THREE.Scene, c: Ink) => {
  const a = new THREE.Color(hex(c.background)), mid = new THREE.Color(hex(c.alt)), low = new THREE.Color(hex(c.primary));
  scene.background = painted(8, 256, (g) => { const k = g.createLinearGradient(0, 0, 0, 256); k.addColorStop(0, `#${a.clone().lerp(new THREE.Color('#1B1458'), 0.5).getHexString()}`); k.addColorStop(0.36, `#${a.clone().lerp(mid, 0.45).getHexString()}`); k.addColorStop(0.52, `#${mid.clone().lerp(low, 0.35).getHexString()}`); k.addColorStop(0.6, `#${low.getHexString()}`); k.addColorStop(1, `#${a.getHexString()}`); g.fillStyle = k; g.fillRect(0, 0, 8, 256); }, false);
  const fog = mid.clone().lerp(a, 0.55); scene.fog = new THREE.Fog(fog, 22, 105);
  scene.add(new THREE.HemisphereLight(mid.clone().lerp(new THREE.Color('#FFFFFF'), 0.35), '#2A1E3C', 2.1)); const sun = new THREE.DirectionalLight(low.clone().lerp(new THREE.Color('#FFFFFF'), 0.4), 2.6); sun.position.set(-8, 9, 10); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, {left: -14, right: 14, top: 14, bottom: -14, far: 50}); scene.add(sun);
};
export const fronts = (c: Ink) => many(6).map((k) => { const t = painted(48, 96, (g) => { g.fillStyle = ['#3B2F5C', '#54395F', '#2F3A66'][k % 3]; g.fillRect(0, 0, 48, 96); many(5).forEach((x) => many(11).forEach((y) => { const on = R(`g${k}${x}${y}`); g.fillStyle = on > 0.66 ? (on > 0.93 ? hex([c.primary, c.info, c.alt][k % 3]) : '#FFD596') : '#221B3D'; g.fillRect(4 + x * 9, 4 + y * 8.4, 5, 5); })); }); return matte('#FFFFFF', {map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.55}); });
const road = () => painted(64, 128, (g) => { g.fillStyle = '#3A3450'; g.fillRect(0, 0, 64, 128); many(260).forEach((i) => { g.fillStyle = i % 2 ? '#443D5C' : '#322C46'; g.fillRect(Math.floor(R(`rx${i}`) * 64), Math.floor(R(`ry${i}`) * 128), 2, 1); }); g.fillStyle = '#F4C64E'; g.fillRect(30, 8, 3, 62); g.fillStyle = '#D8D3E6'; g.fillRect(3, 0, 2, 128); g.fillRect(59, 0, 2, 128); });

type Now = {s: number; turn: number; go?: number; W: number; H: number; shift?: [number, number]};
const aimed = (cam: THREE.PerspectiveCamera, n: Now) => { cam.aspect = n.W / n.H; cam.setViewOffset(n.W, n.H, n.shift?.[0] ?? 0, n.shift?.[1] ?? 0, n.W, n.H); cam.updateProjectionMatrix(); };

/** The avenue at dusk: with the car seen from behind, or somebody walking. */
const avenue = (c: Ink, who: 'car' | 'man', wide: number): View3 => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(wide > 1 ? 50 : 66, wide, 0.1, 160); dusk(scene, c);
  const walls = fronts(c), street = new THREE.Group(); scene.add(street);
  many(44).forEach((i) => {
    const s = i % 2 ? 1 : -1, z = -Math.floor(i / 2) * 8, h = 5 + R(`h${i}`) ** 1.6 * 22;
    street.add(box(7, h, 7.4, walls[i % 6], s * (12.4 + R(`o${i}`) * 2), h / 2, z));
    if (i % 3 === 0) street.add(box(0.25, 2.6, 1.2, lit(hex([c.primary, c.info, c.alt][i % 3 ? 1 : Math.floor(i / 3) % 3])), s * 8.7, 4.6, z + 2));
    if (i % 4 < 2) { const p = palm(); p.position.set(s * 6.9, 0, z + 4); p.rotation.y = i; p.scale.setScalar(0.8 + R(`p${i}`) * 0.3); street.add(p); }
    if (i % 5 === 0) { const parked = makeCar(['#7A86A8', '#B56A52', '#4F7A6C'][i % 3]).car; parked.position.set(s * 5, 0, z + 1); street.add(parked); }
  });
  const tex = road(); tex.repeat.set(1, 20); const ground = new THREE.Mesh(new THREE.PlaneGeometry(12, 180), matte('#FFFFFF', {map: tex, flatShading: false, roughness: 0.6})); ground.rotation.x = -Math.PI / 2; ground.position.z = -60; ground.receiveShadow = true; scene.add(ground);
  const walkway = new THREE.Mesh(new THREE.PlaneGeometry(70, 180), matte('#4B4262')); walkway.rotation.x = -Math.PI / 2; walkway.position.set(0, -0.03, -60); walkway.receiveShadow = true; scene.add(walkway);
  const {car, wheels} = makeCar(hex(c.primary)), man = makeMan({shirt: hex(c.info), flower: hex(c.alt), legs: '#E9E2D0', skin: '#C98B62', hair: '#2A1A14'});
  scene.add(who === 'car' ? car : man.man);
  return {scene, camera, tick: (n: Now) => {
    const go = n.s * (who === 'car' ? 12 : 1.7); street.position.z = (go % 48) + 6; tex.offset.y = go / 9;
    if (who === 'car') { const d = Math.sin(n.s * 0.8); car.position.x = d * 1.2; car.rotation.y = -Math.cos(n.s * 0.8) * 0.12; wheels.forEach((w) => (w.rotation.x = -go * 2)); const v = [[0.4, 2.5, 7.4, 0], [-5.2, 1.3, 2.6, 1], [4.6, 1.7, -5.4, 2]][n.turn % 3]; camera.position.set(v[0] + d * 0.6, v[1], v[2]); camera.lookAt(d * 0.9, 1.35, v[3] === 2 ? 1 : v[3] ? -2.4 : -8); }
    else { walk(man, n.s); camera.position.set(Math.sin(n.s * 0.25) * 0.5 + 0.7, 2.1, 3.9); camera.lookAt(0.1, 1.5, -5); }
    aimed(camera, n);
  }};
};
/** The car on a turntable, under two tubes of light. */
const garage = (c: Ink, wide: number): View3 => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(wide > 1 ? 34 : 44, wide, 0.1, 80); scene.background = new THREE.Color(hex(c.background)); scene.fog = new THREE.Fog(hex(c.background), 12, 30);
  scene.add(new THREE.HemisphereLight('#AEB8FF', '#2A1E3C', 1.5)); const key = new THREE.SpotLight('#FFFFFF', 260, 30, 0.8, 0.5, 1.6); key.position.set(3, 8, 5); key.castShadow = true; scene.add(key);
  [c.info, c.alt].forEach((k, i) => { const l = new THREE.PointLight(hex(k), 60, 16, 1.5); l.position.set(i ? 5 : -5, 2.6, -2); scene.add(l, box(0.14, 0.14, 7, lit(hex(k)), i ? 4.4 : -4.4, 4.2, -1)); });
  const tiles = painted(64, 64, (g) => { many(16).forEach((i) => { g.fillStyle = (i + Math.floor(i / 4)) % 2 ? '#4C4466' : '#3B3454'; g.fillRect((i % 4) * 16, Math.floor(i / 4) * 16, 16, 16); }); }); tiles.repeat.set(7, 7); const floor = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), matte('#FFFFFF', {map: tiles, roughness: 0.35, flatShading: false})); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const shutter = painted(8, 32, (g) => many(4).forEach((i) => { g.fillStyle = i % 2 ? '#463E63' : '#544B74'; g.fillRect(0, i * 8, 8, 8); })); shutter.repeat.set(1, 6); scene.add(box(40, 9, 0.2, matte('#FFFFFF', {map: shutter}), 0, 4.5, -7));
  const plate = mesh(new THREE.CylinderGeometry(3, 3.1, 0.18, 24), matte('#6A6288', {metalness: 0.5, roughness: 0.4}), 0, 0.09, 0), {car} = makeCar(hex(c.primary)), both = new THREE.Group(); car.position.y = 0.18; both.add(plate, car); scene.add(both);
  return {scene, camera, tick: (n: Now) => { both.rotation.y = 0.8 + n.s * 0.75; camera.position.set(0, 2.5, 11.5); camera.lookAt(0, 0.85, 0); aimed(camera, n); }};
};
const CREW: Look[] = [{shirt: '', flower: 'x', legs: '#E9E2D0', skin: '#C98B62', hair: '#2A1A14'}, {shirt: '#23222E', jacket: true, legs: '#23222E', skin: '#8A5A3C', hair: '#120E10'}, {shirt: '#D8D3E6', legs: '#2F3A66', skin: '#E0A57C', hair: '#B5502B'}];
/** People in front of the sunset. One, close by, for a call; two to choose from. */
const people = (c: Ink, how: 'one' | 'two' | 'aside', wide: number): View3 => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, wide, 0.1, 120); dusk(scene, c);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), matte('#4B4262')); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor); const walls = fronts(c); many(16).forEach((i) => { const h = 4 + R(`s${i}`) * 13; scene.add(box(5, h, 5, walls[i % 6], (i - 7.5) * 5.4, h / 2, -26 - (i % 3) * 4)); }); many(5).forEach((i) => { const p = palm(); p.position.set((i - 2) * 6.4 + 1.5, 0, -9 - (i % 2) * 3); scene.add(p); });
  const crew = (how === 'two' ? [0, 1] : [2]).map((i) => makeMan(i ? CREW[i] : {...CREW[0], shirt: hex(c.info), flower: hex(c.alt)})); crew.forEach((m) => scene.add(m.man));
  return {scene, camera, tick: (n: Now) => {
    crew.forEach((m, i) => { stand(m, n.s, how === 'two' ? i : 1); m.man.rotation.y = how === 'two' ? Math.PI : 0; });
    if (how === 'two') { const gap = wide > 1 ? 0.78 : 0.62; crew.forEach((m, i) => { m.man.position.x = (i ? 1 : -1) * gap; m.man.rotation.y = (i ? -1 : 1) * 0.28; }); camera.position.set(0, 1.35, wide > 1 ? -7.4 : -9.4); camera.lookAt(0, 1.12, 0); }
    else if (how === 'one') { crew[0].arms[1].a.rotation.set(1.1, 0, -0.25); crew[0].arms[1].low.rotation.set(2.1, 0, 0.1); camera.position.set(0.5, 1.86, -2.7); camera.lookAt(0, 1.72, 0); }
    else { camera.position.set(0, 1.4, -6); camera.lookAt(0, 1.06, 0); }
    aimed(camera, n);
  }};
};
/** A thing to pick up, turning in its ring of light. */
const prize = (c: Ink, wide: number): View3 => {
  const v = avenue(c, 'man', wide), ring = mesh(new THREE.TorusGeometry(0.95, 0.05, 6, 24), lit(hex(c.primary)), 0, 0.12, 0); ring.rotation.x = Math.PI / 2; v.scene.children.filter((x) => x instanceof THREE.Group && x.children.length < 14 && x.children.length > 5).forEach((x) => (x.visible = false));
  const item = new THREE.Group(); item.add(box(1, 0.66, 0.42, matte(hex(c.primary), {metalness: 0.3, roughness: 0.4})), box(1.04, 0.1, 0.46, matte('#3A2B12')), box(0.3, 0.08, 0.1, matte('#3A2B12'), 0, 0.42, 0)); const glow = new THREE.PointLight(hex(c.primary), 26, 9, 1.4); glow.position.y = 1.2; v.scene.add(ring, item, glow);
  return {...v, tick: (n: Now) => { v.tick({...n, s: 2}); item.position.y = 1.1 + Math.sin(n.s * 3) * 0.1; item.rotation.y = n.s * 2.4; ring.scale.setScalar(1 + Math.sin(n.s * 4) * 0.06); v.camera.position.set(Math.sin(n.s * 0.3) * 1.2, 1.7, 5.4); v.camera.lookAt(0, 1.05, -1); aimed(v.camera, n); }};
};
const GAP = 9;
/** A street with checkpoints: the car drives from one to the next. */
const course = (c: Ink, n: number, wide: number): View3 => {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, wide, 0.1, 200); dusk(scene, c); scene.fog = null;
  const long = (n + 8) * GAP, tex = road(); tex.repeat.set(1, long / 9); const ground = new THREE.Mesh(new THREE.PlaneGeometry(7, long), matte('#FFFFFF', {map: tex, flatShading: false})); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; const all = new THREE.Group(); all.add(ground); scene.add(all);
  const yard = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), matte('#4B4262')); yard.rotation.x = -Math.PI / 2; yard.position.y = -0.04; yard.receiveShadow = true; scene.add(yard); const walls = fronts(c);
  many(2 * (n + 8)).forEach((i) => { const s = i % 2 ? 1 : -1, h = 1.5 + R(`c${i}`) * 3.4, z = (Math.floor(i / 2) - (n + 7) / 2) * GAP; all.add(box(5.4, h, 6.4, walls[i % 6], s * 9.4, h / 2, z)); if (i % 3) { const p = palm(); p.scale.setScalar(0.42); p.position.set(s * 4.6, 0, z + 4.4); all.add(p); } });
  const marks = many(n).map((i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 2.6, 20, 1, true), new THREE.MeshBasicMaterial({color: hex([c.primary, c.info, c.alt][i % 3]), transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false, toneMapped: false})); m.position.set(0, 1.3, ((n - 1) / 2 - i) * GAP); all.add(m); return m; });
  const {car, wheels} = makeCar(hex(c.primary)); all.add(car);
  return {scene, camera, tick: (now: Now) => { all.rotation.y = wide > 1 ? -Math.PI / 2 : Math.PI; car.position.z = ((n - 1) / 2 - now.go!) * GAP; wheels.forEach((w) => (w.rotation.x = -now.go! * 24)); marks.forEach((m, i) => { const at = clamp(now.go! - i + 1.4); m.scale.set(1 + Math.sin(now.s * 4 + i) * 0.04, at, 1 + Math.sin(now.s * 4 + i) * 0.04); m.visible = at > 0.02; }); eye(camera, n, now); }};
};
const eye = (camera: THREE.PerspectiveCamera, n: number, now: Now) => { camera.fov = 26; const need = now.W > now.H ? (n * GAP * 1.1) / (now.W / now.H) : n * GAP * 1.34, away = need / 2 / Math.tan((13 * Math.PI) / 180); camera.near = 1; camera.far = away * 4; camera.position.set(0, away * 0.76, away * 0.65); camera.lookAt(0, 0, 0); aimed(camera, now); camera.updateMatrixWorld(); };

type Shots = 'drive' | 'walk' | 'garage' | 'one' | 'two' | 'aside' | 'prize' | 'course';
export const Shot: React.FC<{name: Shots; turn?: number; n?: number; go?: number; shift?: [number, number]; still?: boolean; style?: React.CSSProperties}> = ({name, turn = 0, n = 3, go = 0, shift, still, style}) => {
  const {f, W, H, c} = useFrame(), ink = {background: c.background, primary: c.primary, info: c.info, alt: c.alt};
  const build = (wide: number): View3 => (name === 'drive' ? avenue(ink, 'car', wide) : name === 'walk' ? avenue(ink, 'man', wide) : name === 'garage' ? garage(ink, wide) : name === 'prize' ? prize(ink, wide) : name === 'course' ? course(ink, n, wide) : people(ink, name, wide));
  return <Three what={`${name} ${n} ${Object.values(ink).join()}`} build={build} now={{s: still ? 1 : f / 30, turn, go, W, H, shift}} coarse={2.4} exposure={1.2} style={style} />;
};

// ---------- what the game shows on top
export const BLACK = '#05030C';
export const edge = (w = 0.1): React.CSSProperties => ({WebkitTextStroke: `${w}em ${BLACK}`, paintOrder: 'stroke fill', textShadow: `0.06em 0.07em 0 ${BLACK}`, fontStyle: 'italic'});
export const Dark: React.FC<{much?: number}> = ({much = 0.6}) => { const {c} = useFrame(); return <Layer style={{background: mixed(c.background, 70, '#000000'), opacity: much}} />; };
/** Radar, stars and health: the corners of the screen while the game runs. */
const Hud: React.FC<{stars?: number; radar?: boolean}> = ({stars = 3, radar = true}) => {
  const {f, box, u, c, tall} = useFrame(), r = (tall ? 78 : 88) * u, x = box.x + r, y = box.y + box.h - r, s = 30 * u, right = box.x + box.w, a = -0.3 + Math.sin(f / 46) * 0.35, w = 230 * u;
  const star = (cx: number, cy: number, k: number) => many(10).map((i) => { const q = (i / 10) * Math.PI * 2 - Math.PI / 2, d = i % 2 ? k * 0.45 : k; return `${cx + Math.cos(q) * d},${cy + Math.sin(q) * d}`; }).join(' ');
  return (
    <Svg>
      {many(5).map((i) => <polygon key={i} points={star(right - s * (0.8 + (4 - i) * 1.75), box.y + s, s * 0.82)} fill={i >= 5 - stars && !(i === 5 - stars && f % 20 > 12) ? c.primary : faint('#FFFFFF', 22)} stroke={BLACK} strokeWidth={5 * u} strokeLinejoin="round" />)}
      {[[c.alt, 0.72], [c.info, 0.46]].map(([k, v], i) => <g key={i}><rect x={right - w} y={box.y + s * 2.3 + i * 26 * u} width={w} height={18 * u} fill={BLACK} /><rect x={right - w + 4 * u} y={box.y + s * 2.3 + i * 26 * u + 4 * u} width={(w - 8 * u) * (v as number)} height={10 * u} fill={k as string} /></g>)}
      {radar && <g>
        <clipPath id="ve-radar"><circle cx={x} cy={y} r={r - 7 * u} /></clipPath><circle cx={x} cy={y} r={r} fill={BLACK} /><g clipPath="url(#ve-radar)"><rect x={x - r} y={y - r} width={2 * r} height={2 * r} fill={mixed(c.info, 34, c.background)} /><g transform={`rotate(${(a * 180) / Math.PI} ${x} ${y}) translate(0 ${(f * 1.6 * u) % (r * 0.8)})`}>{many(7).map((i) => <g key={i}><rect x={x - 2 * r} y={y + (i - 4) * r * 0.8 - 9 * u} width={4 * r} height={18 * u} fill={faint('#FFFFFF', 62)} /></g>)}<rect x={x - 10 * u} y={y - 4 * r} width={20 * u} height={8 * r} fill={faint('#FFFFFF', 82)} /><rect x={x + r * 0.72} y={y - 4 * r} width={16 * u} height={8 * r} fill={faint('#FFFFFF', 62)} /></g><rect x={x + r * 0.3} y={y - r * 0.6} width={18 * u} height={18 * u} fill={c.primary} stroke={BLACK} strokeWidth={4 * u} opacity={f % 24 < 16 ? 1 : 0.2} /></g>
        <path d={`M${x} ${y - 17 * u}L${x + 13 * u} ${y + 14 * u}L${x} ${y + 6 * u}L${x - 13 * u} ${y + 14 * u}Z`} fill="#FFFFFF" stroke={BLACK} strokeWidth={4 * u} />
      </g>}
    </Svg>
  );
};
/** Where words can go while the corners are in use. */
const clearOf = (b: Box, tall: boolean): Box => (tall ? part(b, 0, 0.14, 1, 0.64) : part(b, 0.14, 0.2, 0.82, 0.8));
export const Head: React.FC<{text?: string; b: Box; color?: string; align?: 'left' | 'center'}> = ({text, b, color, align = 'left'}) => { const {f, c} = useFrame(), p = enter(f, 0, 8, easeOut); return text ? <Layer style={{opacity: p, transform: `translateX(${(1 - p) * -60}px)`}}><Txt text={noStop(text)} box={b} max={b.h * 0.86} kind="title" align={align} color={color ?? c.primary} style={edge()} still /></Layer> : null; };
const Panel: React.FC<{b: Box; at?: number; on?: boolean; children?: React.ReactNode}> = ({b, at = 0, on, children}) => { const {f, u, c} = useFrame(), p = enter(f, at, 7, easeOut); return <Layer style={{opacity: p}}><div style={{position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, boxSizing: 'border-box', background: on ? faint(c.primary, 92) : `linear-gradient(180deg, ${faint(c.info, 40)}, ${faint(BLACK, 72)})`, border: `${4 * u}px solid ${on ? '#FFFFFF' : faint(c.info, 80)}`, clipPath: `polygon(${18 * u}px 0, 100% 0, 100% calc(100% - ${18 * u}px), calc(100% - ${18 * u}px) 100%, 0 100%, 0 ${18 * u}px)`}} />{children}</Layer>; };
const Src: React.FC<{text?: string}> = ({text}) => { const {box, c, u} = useFrame(); return text ? <Txt text={text} box={{...box, y: box.y + box.h - 40 * u, h: 40 * u}} max={30 * u} color={c.muted} still /> : null; };
const val = (v: unknown, unit?: string) => withUnit(fmt(num(v), places(v as number)), unit);

const Title: S<{text: string; accent?: string; kicker?: string; number?: number}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), b = clearOf(box, tall), a = tall ? part(b, 0, 0.5, 1, 0.5) : part(b, 0.2, 0.36, 0.8, 0.64), small = [p.number !== undefined ? `${p.number}.` : '', p.kicker ?? ''].join(' ').trim(), come = enter(f, 10, 12, easeOut), out = clamp((f - dur + 6) / 6);
  return <><Shot name="drive" turn={0} /><Layer style={{background: `linear-gradient(0deg, ${faint(BLACK, 75)}, transparent 60%)`}} /><Hud stars={2} /><Layer style={{opacity: come * (1 - out), transform: `translateX(${(1 - come) * 120 * u}px)`}}>{small && <Txt text={small} box={part(a, 0, 0, 1, 0.2)} max={70 * u} kind="title" color="#FFFFFF" align={tall ? 'center' : 'left'} style={{...edge(), alignSelf: tall ? undefined : 'flex-end'}} still />}<Txt text={noStop(p.text)} box={part(a, 0, small ? 0.22 : 0, 1, small ? 0.78 : 1)} max={(tall ? 190 : 230) * u} kind="title" color={c.primary} align={tall ? 'center' : 'left'} style={{...edge(0.09), textAlign: tall ? 'center' : 'right', alignSelf: tall ? undefined : 'flex-end', lineHeight: 1.05}} still /></Layer></>;
};
/** The big gold line when a mission is done. */
const Statement: S<{text: string; accent?: string | string[]}> = ({p}) => {
  const {f, box, tall, c, u} = useFrame(), hit = enter(f, 8, 8, easeOut);
  return <><Shot name="walk" style={{filter: `saturate(${mix(1, 0.35, hit)}) brightness(${mix(1, 0.62, hit)})`}} /><Layer style={{opacity: hit, transform: `scale(${mix(1.5, 1, hit)})`}}><Txt text={noStop(p.text)} accent={p.accent} box={part(box, 0.02, 0.12, 0.96, tall ? 0.7 : 0.76)} max={(tall ? 150 : 170) * u} kind="title" color={c.primary} style={{...edge(0.09), lineHeight: 1.08}} still /></Layer></>;
};
/** The pause menu. The bar jumps to what is being said. */
const List: S<{title?: string; items: ({text: string; note?: string} & At)[]}> = ({p, dur}) => {
  const {f, box: all, W, tall, c, u} = useFrame(), box = tall ? all : {...all, w: W * 0.6 - all.x}, times = useTimes(p.items, dur, 10), n = p.items.length, top = p.title ? 0.2 : 0, h = (box.h * (1 - top)) / n, now = times.filter((x) => f >= x).length - 1, pos = times.reduce((a, at, i) => a + (i ? ease(f, at - 2, 4) : 0), 0);
  return (
    <>
      <Shot name="aside" shift={tall ? [0, 0] : [-W * 0.3, 0]} /><Layer style={{background: tall ? faint(mixed(c.background, 60, '#000000'), 72) : `linear-gradient(90deg, ${faint(mixed(c.background, 60, '#000000'), 88)} 46%, transparent 78%)`}} />
      <Head text={p.title} b={part(box, 0, 0, 1, 0.16)} align={tall ? 'center' : 'left'} />
      {now >= 0 && <div style={{position: 'absolute', left: box.x, top: box.y + box.h * top + pos * h + h * 0.06, width: box.w, height: h * 0.88, background: `linear-gradient(90deg, ${c.primary} 60%, ${faint(c.primary, 30)})`, clipPath: `polygon(${24 * u}px 0, 100% 0, calc(100% - ${24 * u}px) 100%, 0 100%)`}} />}
      {p.items.map((it, i) => { const y = box.y + box.h * top + i * h, on = i === now, b = {x: box.x + 54 * u, y: y + h * 0.1, w: box.w - 110 * u, h: h * 0.8}; return f >= times[i] ? <React.Fragment key={i}><Txt text={it.text} box={it.note ? part(b, 0, 0, 1, 0.64) : b} max={88 * u} kind="title" align="left" color={on ? BLACK : '#FFFFFF'} still style={on ? {fontStyle: 'italic'} : edge()} />{it.note && <Txt text={it.note} box={part(b, 0, 0.64, 1, 0.36)} max={46 * u} align="left" weight={600} color={on ? BLACK : c.muted} still />}</React.Fragment> : null; })}
    </>
  );
};
const Number_: S<{value: number | string; prefix?: string; suffix?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), go = ease(f, 8, Math.min(46, dur * 0.45)), pop = enter(f, 4, 8, easeOut), text = `${p.prefix ?? ''}${fmt(num(p.value) * go, places(p.value))}${p.suffix ?? ''}`, b = clearOf(box, tall);
  return <><Shot name="prize" shift={[0, tall ? box.h * 0.16 : box.h * 0.2]} /><Layer style={{background: `linear-gradient(0deg, ${faint(BLACK, 80)} 10%, transparent 66%)`}} /><Hud radar={!tall} stars={4} /><Layer style={{opacity: pop, transform: `translateY(${(1 - pop) * 50 * u}px)`}}><Big text={text} box={tall ? part(box, 0, 0.46, 1, 0.26) : part(b, 0, 0.34, 1, 0.38)} kind="display" color={c.primary} style={{...edge(0.07), fontVariantNumeric: 'tabular-nums'}} /></Layer>{p.label && <Layer style={{opacity: enter(f, 16, 8)}}><Txt text={p.label} box={tall ? part(box, 0.02, 0.74, 0.96, 0.18) : part(b, 0, 0.74, 1, p.source ? 0.17 : 0.24)} max={84 * u} kind="title" color="#FFFFFF" style={edge()} still /></Layer>}<Src text={p.source} /></>;
};
/** A speedometer whose needle goes from the old value to the new one. */
const Change: S<{before: number; after: number; unit?: string; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u, t} = useFrame(), a = num(p.before), b = num(p.after), top = Math.max(Math.abs(a), Math.abs(b)) * 1.15 || 1, go = ease(f, Math.min(34, dur * 0.35), 26), first = ease(f, 4, 14), v = mix(a * first, b, go), g = part(box, 0, p.label ? 0.2 : 0.04, 1, p.label ? 0.78 : 0.92), r = Math.min(g.w / 2, g.h * 0.58), x = g.x + g.w / 2, y = g.y + r * 1.08 + (tall ? g.h * 0.12 : 0), ang = (k: number) => Math.PI * (0.86 + 1.28 * k), at = (k: number, d: number): [number, number] => [x + Math.cos(ang(k)) * d, y + Math.sin(ang(k)) * d], arc = (k0: number, k1: number, d: number) => { const s = at(k0, d), e = at(k1, d); return `M${s}A${d} ${d} 0 ${k1 - k0 > 0.78 ? 1 : 0} 1 ${e}`; }, share = (k: number) => clamp(Math.abs(k) / top), tip = at(share(v), r * 0.78);
  return (
    <>
      <Shot name="drive" turn={1} /><Dark much={0.52} /><Head text={p.label} b={part(box, 0, 0, 1, 0.16)} align="center" color="#FFFFFF" />
      <Svg>
        <path d={arc(0, 1, r * 0.95)} stroke={BLACK} strokeWidth={46 * u} fill="none" /><path d={arc(0, 1, r * 0.95)} stroke={faint('#FFFFFF', 26)} strokeWidth={30 * u} fill="none" />{share(v) > 0.005 && <path d={arc(0, share(v), r * 0.95)} stroke={c.primary} strokeWidth={30 * u} fill="none" />}
        {many(21).map((i) => { const k = i / 20, s = at(k, r * 0.86), e = at(k, r * (i % 5 ? 0.81 : 0.75)); return <path key={i} d={`M${s}L${e}`} stroke="#FFFFFF" strokeWidth={(i % 5 ? 5 : 10) * u} />; })}
        <path d={`M${at(share(a), r * 0.88)}L${at(share(a), r * 1.04)}`} stroke={c.alt} strokeWidth={14 * u} opacity={first} />
        <path d={`M${x} ${y}L${tip}`} stroke={BLACK} strokeWidth={30 * u} strokeLinecap="round" /><path d={`M${x} ${y}L${tip}`} stroke={c.alt} strokeWidth={16 * u} strokeLinecap="round" /><circle cx={x} cy={y} r={34 * u} fill="#E9E6F5" stroke={BLACK} strokeWidth={10 * u} />
      </Svg>
      <Big text={withUnit(fmt(v, places(go > 0.5 ? p.after : p.before)), p.unit)} box={{x: x - r * 0.62, y: y + r * 0.1, w: r * 1.24, h: r * 0.42}} max={r * 0.34} kind="display" color={c.primary} style={{...edge(), fontVariantNumeric: 'tabular-nums'}} />
      <Layer style={{opacity: go}}><Txt text={`was ${val(p.before, p.unit)}`} box={{x: x - r * 0.5, y: y + r * 0.5, w: r, h: r * 0.16}} max={54 * u} color="#FFFFFF" weight={700} style={{...edge(), fontFamily: t.fonts.body}} still /></Layer><Src text={p.source} />
    </>
  );
};
/** The stat bars of the garage: blocks that fill up. */
const Bars: S<{title?: string; unit?: string; bars: ({label: string; value: number} & At)[]; source?: string}> = ({p, dur}) => {
  const {f, box, W, H, tall, c, u} = useFrame(), times = useTimes(p.bars, dur, 12), n = p.bars.length, most = Math.max(...p.bars.map((b) => Math.abs(num(b.value))), 1e-9), a = tall ? part(box, 0, 0.42, 1, 0.58) : part(box, 0, 0.2, 0.54, p.source ? 0.74 : 0.8), h = a.h / n, cells = 18, colors = [c.primary, c.info, c.alt];
  return (
    <>
      <Shot name="garage" shift={tall ? [0, H / 2 - (box.y + box.h * 0.29)] : [-W * 0.25, 0]} /><Head text={p.title} b={part(box, 0, 0, tall ? 1 : 0.6, 0.15)} align={tall ? 'center' : 'left'} />
      {p.bars.map((b, i) => {
        const y = a.y + i * h, go = ease(f, times[i], 22) * (Math.abs(num(b.value)) / most), rowH = Math.min(h * 0.4, 62 * u), by = y + h * 0.5, w = (a.w - (cells - 1) * 6 * u) / cells, on = Math.round(go * cells);
        return <Layer key={i} style={{opacity: enter(f, times[i] - 4, 6)}}><Txt text={b.label} box={{x: a.x, y, w: a.w * 0.62, h: h * 0.46}} max={64 * u} kind="title" align="left" color="#FFFFFF" style={edge()} still /><Txt text={withUnit(fmt(num(b.value) * ease(f, times[i], 22), places(b.value)), p.unit)} box={{x: a.x + a.w * 0.62, y, w: a.w * 0.38, h: h * 0.46}} max={68 * u} kind="display" color={colors[i % 3]} style={{...edge(), whiteSpace: 'nowrap', alignSelf: 'flex-end'}} align="left" still /><Svg>{many(cells).map((k) => <path key={k} transform={`translate(${a.x + k * (w + 6 * u)} ${by})`} d={`M${rowH * 0.22} 0H${w}L${w - rowH * 0.22} ${rowH}H0Z`} fill={k < on ? colors[i % 3] : faint('#FFFFFF', 18)} stroke={BLACK} strokeWidth={3 * u} />)}</Svg></Layer>;
      })}
      <Src text={p.source} />
    </>
  );
};
/** The statistics page of the menu. */
const Trend: S<{title?: string; unit?: string; points: {label?: string; value: number}[]; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), v = p.points.map((x) => num(x.value)), lo = Math.min(...v, 0), hi = Math.max(...v), n = v.length, card = part(box, 0, p.title ? 0.2 : 0, 1, (p.title ? 0.8 : 1) - (p.source ? 0.06 : 0)), a = part(card, 0.07, 0.2, 0.86, 0.62), skip = Math.ceil(n / (tall ? 4 : 7)), when = (i: number) => 12 + (i / Math.max(1, n - 1)) * Math.min(56, dur * 0.5), xy = v.map((y, i) => [a.x + (i / Math.max(1, n - 1)) * a.w, a.y + a.h - ((y - lo) / (hi - lo || 1)) * a.h]), step = Math.max(0, ...xy.map((_, i) => (f >= when(i) ? i + clamp((f - when(i)) / Math.max(1, when(1) - when(0))) : 0))), k = Math.min(n - 1, step), i0 = Math.min(n - 2, Math.floor(k)), head = n > 1 ? [mix(xy[i0][0], xy[i0 + 1][0], k - i0), mix(xy[i0][1], xy[i0 + 1][1], k - i0)] : xy[0], line = [...xy.slice(0, i0 + 1), head];
  return (
    <>
      <Shot name="drive" turn={2} /><Dark much={0.62} /><Head text={p.title} b={part(box, 0, 0, 1, 0.15)} align={tall ? 'center' : 'left'} />
      <Panel b={card} at={2}>
        <Svg>{many(13).map((i) => <path key={i} d={`M${a.x + (a.w * i) / 12} ${a.y - 14 * u}V${a.y + a.h}`} stroke={faint(c.info, 34)} strokeWidth={2.5 * u} />)}{many(6).map((i) => <path key={i} d={`M${a.x} ${a.y + (a.h * i) / 5}H${a.x + a.w}`} stroke={faint(c.info, 34)} strokeWidth={2.5 * u} />)}<path d={`M${line.map((q) => q.join(' ')).join('L')}L${head[0]} ${a.y + a.h}L${a.x} ${a.y + a.h}Z`} fill={faint(c.primary, 26)} /><path d={`M${line.map((q) => q.join(' ')).join('L')}`} fill="none" stroke={BLACK} strokeWidth={22 * u} strokeLinejoin="round" /><path d={`M${line.map((q) => q.join(' ')).join('L')}`} fill="none" stroke={c.primary} strokeWidth={12 * u} strokeLinejoin="round" />{xy.map(([x, y], i) => i <= k + 0.01 && <rect key={i} x={x - 13 * u} y={y - 13 * u} width={26 * u} height={26 * u} fill={i === n - 1 ? c.primary : '#FFFFFF'} stroke={BLACK} strokeWidth={6 * u} />)}</Svg>
        {xy.map(([x, y], i) => { const last = i === n - 1, w = 240 * u, some = last || (i % skip === 0 && n - 1 - i >= skip); return i <= k + 0.01 ? <React.Fragment key={i}>{some && p.points[i].label && <Txt text={p.points[i].label!} box={{x: x - w / 2, y: a.y + a.h + 8 * u, w, h: card.y + card.h - a.y - a.h - 18 * u}} max={48 * u} color="#FFFFFF" weight={600} still />}{(last || !i || n < 6) && <Txt text={withUnit(fmt(v[i], places(p.points[i].value)), p.unit)} box={{x: clamp(x - w / 2, card.x + 10 * u, card.x + card.w - w - 10 * u), y: y - 90 * u, w, h: 70 * u}} max={(last ? 68 : 50) * u} kind="display" color={last ? c.primary : '#FFFFFF'} style={edge()} still />}</React.Fragment> : null; })}
      </Panel><Src text={p.source} />
    </>
  );
};
/** The loading screen. */
const Share: S<{value: number; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, H, tall, c, u} = useFrame(), v = clamp(num(p.value), 0, 100), go = ease(f, 8, Math.min(60, dur * 0.55)) * v, bar = {x: box.x, y: box.y + box.h * (p.source ? 0.84 : 0.88), w: box.w, h: 62 * u};
  return (
    <>
      <Layer style={{transform: `scale(${1.04 + (f / dur) * 0.06})`}}><Shot name="two" still shift={[0, tall ? H * 0.04 : 0]} style={{filter: 'contrast(1.5) saturate(1.5)'}} /></Layer><Layer style={{background: `linear-gradient(0deg, ${BLACK} 12%, ${faint(BLACK, 40)} 50%, transparent 78%)`}} />
      <Big text={`${fmt(go, places(p.value))}%`} box={tall ? part(box, 0, 0.5, 1, 0.18) : part(box, 0, 0.54, 0.36, 0.3)} align={tall ? 'center' : 'left'} kind="display" color={c.primary} style={{...edge(), fontVariantNumeric: 'tabular-nums'}} />
      {p.label && <Txt text={p.label} box={tall ? part(box, 0, 0.69, 1, 0.16) : part(box, 0.38, 0.56, 0.62, 0.28)} max={84 * u} kind="title" align={tall ? 'center' : 'left'} color="#FFFFFF" style={edge()} at={8} still />}
      <div style={{position: 'absolute', left: bar.x, top: bar.y, width: bar.w, height: bar.h, boxSizing: 'border-box', background: BLACK, border: `${5 * u}px solid #FFFFFF`, padding: 7 * u}}><div style={{height: '100%', width: `${go}%`, background: `repeating-linear-gradient(100deg, ${c.primary} 0 ${26 * u}px, ${mixed(c.primary, 78, '#000000')} ${26 * u}px ${52 * u}px)`, backgroundPositionX: f * 2 * u}} /></div><Src text={p.source} />
    </>
  );
};
/** What has been collected, slot by slot. */
const Count: S<{total: number; filled: number; label?: string; source?: string}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), total = clamp(Math.round(num(p.total)), 1, 100), filled = clamp(Math.round(num(p.filled)), 0, total), a = part(box, 0, 0.02, 1, 0.68), cols = many(total).map((i) => i + 1).reduce((x, k) => (Math.min(a.w / k, a.h / Math.ceil(total / k)) > Math.min(a.w / x, a.h / Math.ceil(total / x)) ? k : x), 1), s = Math.min(a.w / cols, a.h / Math.ceil(total / cols), 190 * u), rows = Math.ceil(total / cols), each = Math.min(4, (dur * 0.5) / total), got = many(filled).filter((i) => f >= 8 + i * each).length;
  return (
    <>
      <Shot name="walk" /><Dark much={0.7} />
      <Svg>{many(total).map((i) => { const line = Math.floor(i / cols), inRow = Math.min(cols, total - line * cols), x = a.x + (a.w - inRow * s) / 2 + (i % cols) * s + s * 0.06, y = a.y + (a.h - rows * s) / 2 + line * s + s * 0.06, w = s * 0.88, on = i < got, pop = enter(f, 8 + i * each, 7, easeOut), spin = Math.abs(Math.cos(f / 14 + i * 0.5)) * 0.75 + 0.25, m = x + w / 2; return <g key={i}><rect x={x} y={y} width={w} height={w} fill={on ? faint(c.info, 55) : faint(BLACK, 66)} stroke={on ? c.primary : faint('#FFFFFF', 34)} strokeWidth={w * 0.045} />{on && <g transform={`translate(${m} ${y + w / 2}) scale(${spin * pop} ${pop})`}><rect x={-w * 0.3} y={-w * 0.2} width={w * 0.6} height={w * 0.42} fill={c.primary} stroke={BLACK} strokeWidth={w * 0.05} /><rect x={-w * 0.3} y={-w * 0.04} width={w * 0.6} height={w * 0.09} fill={BLACK} /><path d={`M${-w * 0.1} ${-w * 0.21}v${-w * 0.09}h${w * 0.2}v${w * 0.09}`} fill="none" stroke={BLACK} strokeWidth={w * 0.06} /></g>}</g>; })}</Svg>
      <Txt text={`${got} / ${total}`} box={tall || !p.label ? part(box, 0, 0.72, 1, p.label ? 0.13 : 0.26) : part(box, 0, 0.74, 0.3, 0.24)} max={120 * u} kind="display" color={c.primary} style={edge()} still />
      {p.label && <Txt text={p.label} box={tall ? part(box, 0, 0.85, 1, 0.14) : part(box, 0.33, 0.74, 0.67, 0.24)} max={80 * u} kind="title" align={tall ? 'center' : 'left'} color="#FFFFFF" style={edge()} still />}
    </>
  );
};
/** Checkpoints on the street, and the car that drives through them. */
const Stops: React.FC<{title?: string; stops: {text: string; note?: string; at?: number}[]; dur: number}> = ({title, stops, dur}) => {
  const {f, W, H, box, tall, c, u} = useFrame(), times = useTimes(stops, dur, 12), n = stops.length, go = times.reduce((a, at, i) => a + (i ? ease(f, at - 14, 16) : 0), 0), cam = useMemo(() => new THREE.PerspectiveCamera(26), []), shift: [number, number] = [W / 2 - (box.x + box.w * (tall ? 0.2 : 0.5)), H / 2 - (box.y + box.h * (tall ? 0.58 : 0.5))];
  eye(cam, n, {s: 0, turn: 0, W, H, shift});
  const at = (i: number) => { const q = (i - (n - 1) / 2) * GAP, v = new THREE.Vector3(tall ? 0 : q, 1.3, tall ? q : 0).project(cam); return [((v.x + 1) / 2) * W, ((1 - v.y) / 2) * H]; }, colors = [c.primary, c.info, c.alt];
  return (
    <>
      <Shot name="course" n={n} go={go} shift={shift} /><Layer style={{background: `linear-gradient(180deg, ${faint(BLACK, 62)}, transparent 34%)`}} /><Head text={title} b={part(box, 0, 0, 1, 0.13)} align="center" />
      {stops.map((s, i) => { const [x, y] = at(i), h = tall ? Math.min((box.h / n) * 0.62, 210 * u) : Math.min(box.h * 0.27, 230 * u), w = tall ? box.w * 0.62 : (box.w / n) * 0.9, b = tall ? {x: box.x + box.w - w, y: clamp(y - h / 2, box.y + (title ? box.h * 0.14 : 0), box.y + box.h - h), w, h} : {x: clamp(x - w / 2, box.x, box.x + box.w - w), y: i % 2 ? box.y + box.h - h : box.y + box.h * (title ? 0.17 : 0.06), w, h}; return <Panel key={i} b={b} at={times[i]}><Txt text={s.text} box={part(b, 0.06, 0.08, 0.88, s.note ? 0.52 : 0.84)} max={74 * u} kind="title" color={colors[i % 3]} style={edge()} still />{s.note && <Txt text={s.note} box={part(b, 0.06, 0.6, 0.88, 0.32)} max={50 * u} weight={600} color="#FFFFFF" still />}</Panel>; })}
    </>
  );
};
const Flow: S<{title?: string; steps: ({text: string; note?: string} & At)[]}> = ({p, dur}) => <Stops title={p.title} stops={p.steps} dur={dur} />;
/** Save slots on a memory card. */
const Timeline: S<{title?: string; events: ({date: string; text: string} & At)[]}> = ({p, dur}) => {
  const {f, box, tall, c, u} = useFrame(), times = useTimes(p.events, dur, 12), n = p.events.length, a = part(box, 0, p.title ? 0.2 : 0, 1, p.title ? 0.8 : 1), h = Math.min(a.h / n, 260 * u), y0 = a.y + (a.h - h * n) / 2, now = times.filter((x) => f >= x).length - 1, colors = [c.primary, c.info, c.alt];
  return (
    <>
      <Layer style={{background: `radial-gradient(circle at 50% 40%, ${mixed(c.info, 34, c.background)}, ${mixed(c.background, 60, '#000000')})`}} /><Svg>{many(22).map((i) => { const s = (40 + R(`b${i}`) * 90) * u; return <g key={i} transform={`translate(${R(`x${i}`) * 1.1 * box.w + box.x * 0.5} ${((R(`y${i}`) * 1.3 * box.h * 1.4 - f * (0.4 + R(`v${i}`)) * u) % (box.h * 1.5) + box.h * 1.5) % (box.h * 1.5)}) rotate(${f * (R(`r${i}`) - 0.5) * 2 + i * 30})`} opacity={0.16}><rect x={-s / 2} y={-s / 2} width={s} height={s} fill={c.info} /></g>; })}</Svg>
      <Head text={p.title} b={part(box, 0, 0, 1, 0.16)} align={tall ? 'center' : 'left'} />
      {p.events.map((e, i) => { const b = {x: a.x, y: y0 + i * h + h * 0.05, w: a.w, h: h * 0.9}, on = i === now, s = b.h * 0.5, cx = b.x + b.h * 0.5, cy = b.y + b.h / 2, q = Math.cos(f / 16 + i), k = colors[i % 3], ink = on ? BLACK : '#FFFFFF'; return <Panel key={i} b={b} at={times[i]} on={on}><Svg><g stroke={BLACK} strokeWidth={5 * u} strokeLinejoin="round"><path d={`M${cx - s * 0.5} ${cy - s * 0.2}L${cx + q * s * 0.2} ${cy}V${cy + s * 0.56}L${cx - s * 0.5} ${cy + s * 0.34}Z`} fill={mixed(k, 78, '#000000')} /><path d={`M${cx + s * 0.5} ${cy - s * 0.2}L${cx + q * s * 0.2} ${cy}V${cy + s * 0.56}L${cx + s * 0.5} ${cy + s * 0.34}Z`} fill={mixed(k, 56, '#000000')} /><path d={`M${cx - s * 0.5} ${cy - s * 0.2}L${cx - q * s * 0.2} ${cy - s * 0.42}L${cx + s * 0.5} ${cy - s * 0.2}L${cx + q * s * 0.2} ${cy}Z`} fill={mixed(k, 80, '#FFFFFF')} /></g></Svg><Txt text={e.date} box={tall ? {x: b.x + b.h * 0.95, y: b.y + b.h * 0.08, w: b.w - b.h, h: b.h * 0.42} : {x: b.x + b.h * 1.05, y: b.y, w: b.w * 0.2, h: b.h}} max={92 * u} kind="display" align="left" color={on ? BLACK : c.primary} style={on ? {fontStyle: 'italic'} : edge()} still /><Txt text={e.text} box={tall ? {x: b.x + b.h * 0.95, y: b.y + b.h * 0.5, w: b.w - b.h * 1.05, h: b.h * 0.44} : {x: b.x + b.h * 1.05 + b.w * 0.23, y: b.y + b.h * 0.08, w: b.w * 0.74 - b.h * 1.05, h: b.h * 0.84}} max={64 * u} weight={600} align="left" color={ink} still /></Panel>; })}
    </>
  );
};
type Side = {title: string; points: string[]};
/** Choose your character. */
const Versus: S<{title?: string; left: Side; right: Side}> = ({p, dur}) => {
  const {f, W, H, box, tall, c, u} = useFrame(), pick = f > dur * 0.5 ? 1 : 0, top = p.title ? 0.15 : 0, cards = tall ? [part(box, 0, 0.56, 0.485, 0.44), part(box, 0.515, 0.56, 0.485, 0.44)] : [part(box, 0, top + 0.06, 0.29, 0.9 - top), part(box, 0.71, top + 0.06, 0.29, 0.9 - top)];
  return (
    <>
      <Shot name="two" shift={tall ? [0, H / 2 - (box.y + box.h * 0.46)] : [0, -H * 0.02]} /><Layer style={{background: `linear-gradient(180deg, ${faint(BLACK, 60)}, transparent 26%)`}} /><Head text={p.title} b={part(box, 0, 0, 1, 0.13)} align="center" />
      {[p.left, p.right].map((s, k) => { const b = cards[k], n = Math.max(1, s.points.length), h = 0.66 / n, color = k ? c.info : c.primary; return <Panel key={k} b={b} at={4 + k * 5}>{pick === k && f % 16 < 12 && <div style={{position: 'absolute', left: b.x - 8 * u, top: b.y - 8 * u, width: b.w + 16 * u, height: b.h + 16 * u, boxSizing: 'border-box', border: `${7 * u}px solid ${color}`}} />}<Txt text={s.title} box={part(b, 0.05, 0.04, 0.9, 0.22)} max={96 * u} kind="title" color={color} style={edge()} still />{s.points.map((x, i) => f >= 16 + (i * 2 + k) * 7 && <Txt key={i} text={x} box={part(b, 0.07, 0.29 + i * h, 0.86, h * 0.92)} max={58 * u} weight={600} color="#FFFFFF" still />)}</Panel>; })}
      <Big text="VS" box={tall ? part(box, 0.38, 0.3, 0.24, 0.12) : {x: W / 2 - 110 * u, y: box.y + box.h * 0.4, w: 220 * u, h: 190 * u}} kind="display" color={c.alt} style={{...edge(), transform: `scale(${1 + Math.max(0, 1 - f / 8) * 0.8})`}} />
    </>
  );
};
/** A phone call: the face, and what is said as a subtitle. */
const Quote: S<{text: string; who: string; source?: string}> = ({p}) => {
  const {f, H, box, tall, c, u} = useFrame(), a = tall ? part(box, 0, 0.48, 1, 0.52) : part(box, 0.04, 0.5, 0.92, 0.5), shown = Math.ceil(clamp((f - 6) / Math.min(60, p.text.length * 0.8)) * p.text.length);
  return <><Shot name="one" shift={[0, H * (tall ? 0.03 : 0.04)]} /><Layer style={{background: `linear-gradient(0deg, ${BLACK} 8%, ${faint(BLACK, 72)} 46%, transparent 66%)`}} /><Svg>{many(4).map((i) => <rect key={i} x={box.x + i * 26 * u} y={box.y + (62 - i * 15) * u} width={18 * u} height={(20 + i * 15) * u} fill={i <= Math.floor(f / 10) % 5 ? c.primary : faint('#FFFFFF', 30)} stroke={BLACK} strokeWidth={4 * u} />)}</Svg><Txt text={[p.who, p.source].filter(Boolean).join(', ')} box={part(a, 0, 0, 1, 0.2)} max={70 * u} kind="title" color={c.primary} style={edge()} still /><Fixed text={p.text} shown={shown} box={part(a, 0, 0.24, 1, 0.74)} max={84 * u} /></>;
};
/** Subtitle words that appear without moving the ones already there. */
const Fixed: React.FC<{text: string; shown: number; box: Box; max: number}> = ({text, shown, box: b, max}) => { return <Txt text={text} box={b} max={max} weight={700} color="#FFFFFF" style={{...edge(), fontStyle: 'normal', WebkitMaskImage: shown >= text.length ? undefined : `linear-gradient(180deg, #000 ${(shown / text.length) * 100}%, transparent ${(shown / text.length) * 100 + 22}%)`}} still />; };
/** A cutscene: black bars, the picture in console colours, and the caption as its subtitle. */
const Image: S<Slot> = ({p, dur}) => {
  const {f, box, H, tall, c, u} = useFrame(), bar = tall ? H * 0.14 : H * 0.1;
  return <><Layer style={{background: BLACK}} /><Layer style={{top: bar, bottom: bar, overflow: 'hidden'}}>{p.src ? <><svg width={0} height={0}><filter id="ve-console" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={1.2} /><feComponentTransfer><feFuncR type="discrete" tableValues="0 .1 .2 .3 .4 .5 .6 .7 .8 .9 1" /><feFuncG type="discrete" tableValues="0 .1 .2 .3 .4 .5 .6 .7 .8 .9 1" /><feFuncB type="discrete" tableValues="0 .12 .24 .36 .48 .6 .72 .84 1" /></feComponentTransfer></filter></svg><Media src={p.src} style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'url(#ve-console) saturate(1.35) contrast(1.12)', transform: `scale(${1.02 + (f / dur) * 0.1})`}} /></> : <Shot name="drive" turn={2} />}</Layer>{!p.src && <Txt text={p.search ?? ''} box={part(box, 0.1, 0.36, 0.8, 0.24)} max={60 * u} weight={700} color="#FFFFFF" style={edge()} still />}{p.caption && <Txt text={p.caption} box={{x: box.x, y: Math.min(H - bar - 130 * u, box.y + box.h - 110 * u), w: box.w, h: 110 * u}} max={74 * u} weight={700} color={c.primary} style={edge()} still />}</>;
};

export const game: Kit = {
  full: true,
  scenes: {title: Title, statement: Statement, list: List, number: Number_, change: Change, bars: Bars, trend: Trend, share: Share, count: Count, flow: Flow, timeline: Timeline, versus: Versus, quote: Quote, image: Image},
  sample: {still: 60, scenes: [
    {start: 0, end: 2.8, type: 'title', props: {text: 'Midnight delivery', kicker: 'New job'}},
    {start: 2.8, end: 6.2, type: 'bars', props: {title: 'The getaway car', bars: [{label: 'Speed', value: 88}, {label: 'Grip', value: 54}, {label: 'Style', value: 97}]}},
    {start: 6.2, end: 9.6, type: 'versus', props: {title: 'Pick a driver', left: {title: 'Rico', points: ['knows every street']}, right: {title: 'Dee', points: ['never gets lost']}}},
    {start: 9.6, end: 12.4, type: 'statement', props: {text: 'Delivery made'}},
  ]},
};
